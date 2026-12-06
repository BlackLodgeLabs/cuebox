"""Fill writers, cast, and studios without touching ratings or the match.

NULL on those columns means "not fetched". A list, including [], means the
value is already set (a previous fetch or a user edit) and must be left alone.
"""

from __future__ import annotations

import logging
import threading
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

import httpx
from sqlalchemy import cast, literal, or_, select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.database.models import Film, FilmMetadata
from app.database.session import SessionLocal
from app.providers.tmdb import TmdbClient, TmdbMovieDetails, credit_column_values
from app.repositories import film_metadata_repository
from app.services.provider_service import ProviderService

logger = logging.getLogger(__name__)


def _quiet_provider_logs() -> None:
    """httpx logs the request URL at INFO, and TMDB puts the API key in that URL."""
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)


def _unfetched(column):
    """SQL NULL or a JSON null both mean the column has not been stored."""
    json_null = cast(literal("null"), JSONB)
    return or_(column.is_(None), column == json_null)

# TMDB's published budget is about 40 requests per 10 seconds. 0.4s is ~2.5/s.
REQUEST_INTERVAL_SECONDS = 0.4

_inflight: set[uuid.UUID] = set()
_inflight_lock = threading.Lock()


@dataclass
class BackfillStats:
    candidates: int = 0
    filled: int = 0
    unchanged: int = 0
    failed: int = 0


def credits_missing(metadata: FilmMetadata) -> bool:
    """True when a matched film still has at least one unfetched credit column."""
    if metadata.tmdb_id is None:
        return False
    return metadata.writers is None or metadata.cast is None or metadata.studios is None


def apply_missing_credits(metadata: FilmMetadata, details: TmdbMovieDetails) -> bool:
    """Write only columns that are still NULL. Returns whether anything changed."""
    values = credit_column_values(details)
    changed = False
    if metadata.writers is None:
        metadata.writers = values["writers"]
        changed = True
    if metadata.cast is None:
        metadata.cast = values["cast"]
        changed = True
    if metadata.studios is None:
        metadata.studios = values["studios"]
        changed = True
    return changed


def list_credit_candidates(db: Session) -> list[tuple[uuid.UUID, int, str]]:
    """Films with a tmdb_id and at least one NULL credit column, oldest id first."""
    stmt = (
        select(FilmMetadata.film_id, FilmMetadata.tmdb_id, Film.title)
        .join(Film, Film.id == FilmMetadata.film_id)
        .where(
            FilmMetadata.tmdb_id.is_not(None),
            or_(
                _unfetched(FilmMetadata.writers),
                _unfetched(FilmMetadata.cast),
                _unfetched(FilmMetadata.studios),
            ),
        )
        .order_by(FilmMetadata.film_id)
    )
    rows: list[tuple[uuid.UUID, int, str]] = []
    for film_id, tmdb_id, title in db.execute(stmt):
        if tmdb_id is None:
            continue
        rows.append((film_id, int(tmdb_id), title))
    return rows


def _log_provider_failure(film_id: uuid.UUID, exc: Exception, *, action: str) -> None:
    """Log a provider failure without the request URL.

    httpx includes ``api_key`` in ``HTTPError`` text. That string must not be logged.
    """
    status = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else None
    logger.warning("%s failed for film %s (http_status=%s)", action, film_id, status)


async def backfill_credits(
    tmdb: TmdbClient,
    *,
    interval_seconds: float = REQUEST_INTERVAL_SECONDS,
    sleeper: Callable[[float], Awaitable[None]] | None = None,
) -> BackfillStats:
    """Fill missing credit columns. Safe to run again; skips films with no tmdb_id."""
    _quiet_provider_logs()
    pause = sleeper
    if pause is None:
        import asyncio

        pause = asyncio.sleep

    db = SessionLocal()
    try:
        candidates = list_credit_candidates(db)
    finally:
        db.close()

    stats = BackfillStats(candidates=len(candidates))
    logger.info("Credits backfill: %s film(s) to fill", stats.candidates)
    requests_made = 0
    total = len(candidates)
    for index, (film_id, tmdb_id, title) in enumerate(candidates, start=1):
        label = " ".join(title.split())
        db = SessionLocal()
        try:
            metadata = film_metadata_repository.get_by_film_id(db, film_id)
            if metadata is None or not credits_missing(metadata):
                stats.unchanged += 1
                logger.info("Credits backfill: %s/%s %s already filled", index, total, label)
                continue
            if requests_made and interval_seconds > 0:
                await pause(interval_seconds)
            requests_made += 1
            try:
                details = await tmdb.get_movie_details(metadata.tmdb_id or tmdb_id)
            except httpx.HTTPError as exc:
                _log_provider_failure(film_id, exc, action="Credits backfill")
                stats.failed += 1
                db.rollback()
                continue
            db.refresh(metadata)
            if metadata.tmdb_id != tmdb_id or not credits_missing(metadata):
                stats.unchanged += 1
                logger.info("Credits backfill: %s/%s %s already filled", index, total, label)
                continue
            if apply_missing_credits(metadata, details):
                db.commit()
                stats.filled += 1
                logger.info(
                    "Credits backfill: %s/%s %s (tmdb %s) filled",
                    index,
                    total,
                    label,
                    tmdb_id,
                )
            else:
                stats.unchanged += 1
        except Exception:
            logger.warning("Credits backfill failed for film %s", film_id)
            stats.failed += 1
            db.rollback()
        finally:
            db.close()

    logger.info(
        "Credits backfill done: filled=%s unchanged=%s failed=%s",
        stats.filled,
        stats.unchanged,
        stats.failed,
    )
    return stats


def _try_acquire(film_id: uuid.UUID) -> bool:
    with _inflight_lock:
        if film_id in _inflight:
            return False
        _inflight.add(film_id)
        return True


def _release(film_id: uuid.UUID) -> None:
    with _inflight_lock:
        _inflight.discard(film_id)


async def fill_missing_credits(film_id: uuid.UUID, provider_service: ProviderService) -> None:
    """Background fill for one film. Failures stay off the film-detail response."""
    if not _try_acquire(film_id):
        return
    try:
        await _fill_one(film_id, provider_service)
    finally:
        _release(film_id)


async def _fill_one(film_id: uuid.UUID, provider_service: ProviderService) -> None:
    _quiet_provider_logs()
    db = SessionLocal()
    try:
        metadata = film_metadata_repository.get_by_film_id(db, film_id)
        if metadata is None or not credits_missing(metadata):
            return
        tmdb_id = metadata.tmdb_id
        if tmdb_id is None:
            return
        try:
            tmdb = provider_service.get_tmdb_client()
        except AppError:
            logger.warning(
                "Credits fill skipped for film %s; metadata provider is unavailable",
                film_id,
            )
            return
        try:
            details = await tmdb.get_movie_details(tmdb_id)
        except httpx.HTTPError as exc:
            _log_provider_failure(film_id, exc, action="Credits fill")
            return
        except Exception:
            logger.warning("Credits fill failed for film %s", film_id)
            return
        db.refresh(metadata)
        if metadata.tmdb_id != tmdb_id or not credits_missing(metadata):
            return
        if apply_missing_credits(metadata, details):
            db.commit()
    except Exception:
        logger.warning("Credits fill failed for film %s", film_id)
        db.rollback()
    finally:
        db.close()
