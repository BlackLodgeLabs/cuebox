"""Daily Now Playing hero.

A film is Now Playing when it is unwatched on the watchlist and the flatrate
cache says it streams on one of the user's services in the configured country.
The same UK calendar date always selects the same film. The pool is ordered
by title, then id.

When nothing on the watchlist is on a service, the hero falls back to the
unwatched watchlist. Hiding it would leave Home without a film. The client
keeps the older "Today's feature" copy for that fallback so the screen stays
honest. Surprise me uses the Now Playing pool, and the same unwatched
watchlist when that pool is empty.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Literal
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.database.enums import FilmStatus
from app.database.models import Film
from app.repositories import film_repository, streaming_repository
from app.services.streaming_availability_service import configured_country

UK_TIME_ZONE = ZoneInfo("Europe/London")
HomeFeatureSource = Literal["services", "watchlist", "empty"]

_PAGE = 100


def uk_calendar_date(now: datetime) -> str:
    moment = now if now.tzinfo is not None else now.replace(tzinfo=UTC)
    return moment.astimezone(UK_TIME_ZONE).date().isoformat()


def date_seed(uk_date: str) -> int:
    """Unsigned 32-bit seed. Matches the previous client hash for a YYYY-MM-DD."""
    value = 0
    for char in uk_date:
        value = (value * 33 + ord(char)) & 0xFFFFFFFF
    return value


def pick_index(total: int, uk_date: str) -> int:
    if total <= 0:
        return 0
    return date_seed(uk_date) % total


def choose_home_feature(
    service_count: int,
    watchlist_count: int,
    uk_date: str,
) -> tuple[HomeFeatureSource, int | None]:
    """Index into the Now Playing pool, or into the unwatched watchlist."""
    if service_count > 0:
        return "services", pick_index(service_count, uk_date)
    if watchlist_count > 0:
        return "watchlist", pick_index(watchlist_count, uk_date)
    return "empty", None


def load_home_feature(
    db: Session,
    *,
    now: datetime | None = None,
) -> tuple[str, HomeFeatureSource, Film | None, list[Film]]:
    uk_date = uk_calendar_date(now or datetime.now(UTC))
    country = configured_country()
    provider_ids = streaming_repository.list_provider_ids(db, country)
    watchlist = _active_unwatched(db)
    now_playing = (
        _on_my_services(db, provider_ids=provider_ids, country=country)
        if provider_ids
        else []
    )
    source, index = choose_home_feature(len(now_playing), len(watchlist), uk_date)
    if source == "services" and index is not None:
        return uk_date, source, now_playing[index], now_playing
    if source == "watchlist" and index is not None:
        return uk_date, source, watchlist[index], []
    return uk_date, "empty", None, []


def _active_unwatched(db: Session) -> list[Film]:
    return _collect(db, status=FilmStatus.ACTIVE, on_watchlist=True)


def _on_my_services(
    db: Session,
    *,
    provider_ids: list[int],
    country: str,
) -> list[Film]:
    return _collect(
        db,
        status=FilmStatus.ACTIVE,
        on_watchlist=True,
        on_my_services=True,
        service_provider_ids=provider_ids,
        service_country=country,
    )


def _collect(db: Session, **filters: object) -> list[Film]:
    collected: list[Film] = []
    offset = 0
    while True:
        batch, total = film_repository.list_films(
            db,
            sort="title",
            sort_dir="asc",
            limit=_PAGE,
            offset=offset,
            **filters,
        )
        collected.extend(batch)
        offset += len(batch)
        if not batch or offset >= total:
            break
    seen: set[object] = set()
    unique: list[Film] = []
    for film in collected:
        if film.id in seen:
            continue
        seen.add(film.id)
        unique.append(film)
    return unique
