"""Film data-access helpers."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone
from typing import Literal

from sqlalchemy import (
    Date,
    and_,
    case,
    cast,
    false,
    func,
    lateral,
    literal,
    nulls_last,
    or_,
    select,
    true,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Session, selectinload

from app.database.enums import EnrichmentStatus, FilmAddSource, FilmStatus, WatchSource
from app.services.watched_csv_parser import DEFAULT_WATCHED_AT
from app.database.models import (
    Film,
    FilmMetadata,
    FilmStreamingAvailability,
    FilmWatch,
    WatchlistEntry,
)

FilmSortField = Literal[
    "title",
    "year",
    "created_at",
    "enrichment_status",
    "watched_at",
    "runtime",
    "rating",
]
SortDirection = Literal["asc", "desc"]
_ColumnSortField = Literal["title", "year", "created_at", "enrichment_status"]

_SORT_COLUMNS: dict[_ColumnSortField, object] = {
    "title": Film.title,
    "year": Film.year,
    "created_at": Film.created_at,
    "enrichment_status": Film.enrichment_status,
}


def get_by_id(db: Session, film_id: uuid.UUID) -> Film | None:
    return db.get(Film, film_id)


def get_by_id_with_relations(db: Session, film_id: uuid.UUID) -> Film | None:
    stmt = (
        select(Film)
        .where(Film.id == film_id)
        .options(
            selectinload(Film.metadata_),
            selectinload(Film.semantic_profile),
        )
    )
    return db.scalars(stmt).first()


def get_by_letterboxd_uri(db: Session, letterboxd_uri: str) -> Film | None:
    stmt = select(Film).where(Film.letterboxd_uri == letterboxd_uri)
    return db.scalars(stmt).first()


def find_by_title_year(db: Session, title: str, year: int | None) -> Film | None:
    """Exact case-insensitive title (+ optional year) match; returns only if unique."""
    stmt = select(Film).where(func.lower(Film.title) == title.strip().lower())
    if year is not None:
        stmt = stmt.where(Film.year == year)
    matches = list(db.scalars(stmt).all())
    if len(matches) == 1:
        return matches[0]
    return None


def find_for_rss_watched(
    db: Session,
    letterboxd_uri: str,
    *,
    title: str | None,
    year: int | None,
) -> tuple[Film | None, str]:
    """Resolve a watched RSS event to a film row despite URI format differences."""
    from app.services.letterboxd_uri import canonical_film_uri, extract_film_slug

    film = get_by_letterboxd_uri(db, letterboxd_uri)
    if film is not None:
        return film, "exact"

    if title:
        stmt = (
            select(Film)
            .join(
                WatchlistEntry,
                (WatchlistEntry.film_id == Film.id) & WatchlistEntry.active.is_(True),
            )
            .where(func.lower(Film.title) == title.strip().lower())
        )
        if year is not None:
            stmt = stmt.where(Film.year == year)
        matches = list(db.scalars(stmt).all())
        if len(matches) == 1:
            return matches[0], "title_year"

    canonical = canonical_film_uri(letterboxd_uri)
    if canonical != letterboxd_uri:
        film = get_by_letterboxd_uri(db, canonical)
        if film is not None:
            return film, "canonical"

    slug = extract_film_slug(letterboxd_uri)
    if slug is not None:
        stmt = select(Film).where(
            Film.letterboxd_uri.ilike(f"%/film/{slug}")
            | Film.letterboxd_uri.ilike(f"%/film/{slug}/%")
        )
        matches = list(db.scalars(stmt).all())
        if len(matches) == 1:
            return matches[0], "slug"

    return None, "none"


def create(
    db: Session,
    *,
    title: str,
    letterboxd_uri: str,
    year: int | None,
    import_job_id: uuid.UUID,
) -> Film:
    film = Film(
        title=title,
        year=year,
        letterboxd_uri=letterboxd_uri,
        import_job_id=import_job_id,
    )
    db.add(film)
    db.flush()
    return film


def create_manual(
    db: Session,
    *,
    title: str,
    letterboxd_uri: str,
    year: int | None,
    enrichment_status: EnrichmentStatus = EnrichmentStatus.PENDING,
    add_source: FilmAddSource = FilmAddSource.MANUAL,
) -> Film:
    film = Film(
        title=title,
        year=year,
        letterboxd_uri=letterboxd_uri,
        import_job_id=None,
        add_source=add_source,
        enrichment_status=enrichment_status,
    )
    db.add(film)
    db.flush()
    return film


def update_letterboxd_uri(db: Session, film: Film, letterboxd_uri: str) -> Film:
    film.letterboxd_uri = letterboxd_uri
    db.flush()
    return film


def reset_failed_for_retry(
    db: Session,
    film: Film,
    *,
    import_job_id: uuid.UUID,
    title: str,
    year: int | None,
) -> Film:
    film.enrichment_status = EnrichmentStatus.PENDING
    film.import_job_id = import_job_id
    film.title = title
    film.year = year
    db.flush()
    return film


def update_enrichment_status(
    db: Session,
    film: Film,
    status: EnrichmentStatus,
) -> Film:
    film.enrichment_status = status
    db.flush()
    return film


def list_by_enrichment_status(
    db: Session,
    status: EnrichmentStatus,
    *,
    limit: int | None = None,
) -> list[Film]:
    stmt = select(Film).where(Film.enrichment_status == status).order_by(Film.created_at)
    if limit is not None:
        stmt = stmt.limit(limit)
    return list(db.scalars(stmt).all())


def list_films(
    db: Session,
    *,
    status: FilmStatus | None = None,
    statuses: list[FilmStatus] | None = None,
    enrichment_status: EnrichmentStatus | None = None,
    on_watchlist: bool = False,
    search: str | None = None,
    year: int | None = None,
    year_from: int | None = None,
    year_to: int | None = None,
    created_from: date | None = None,
    created_to: date | None = None,
    genres: list[str] | None = None,
    runtime_max: int | None = None,
    on_my_services: bool = False,
    service_provider_ids: list[int] | None = None,
    service_country: str | None = None,
    sort: FilmSortField = "created_at",
    sort_dir: SortDirection = "desc",
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Film], int]:
    stmt = select(Film).options(
        selectinload(Film.metadata_),
        selectinload(Film.semantic_profile),
    )
    count_stmt = select(func.count()).select_from(Film)

    if on_watchlist:
        watchlist_join = (
            WatchlistEntry,
            (WatchlistEntry.film_id == Film.id) & WatchlistEntry.active.is_(True),
        )
        stmt = stmt.join(*watchlist_join)
        count_stmt = count_stmt.join(*watchlist_join)

    if statuses is not None:
        stmt = stmt.where(Film.status.in_(statuses))
        count_stmt = count_stmt.where(Film.status.in_(statuses))
    elif status is not None:
        if status == FilmStatus.WATCHED:
            stmt = stmt.where(Film.status.in_([FilmStatus.WATCHED, FilmStatus.PENDING_WATCH_REVIEW]))
            count_stmt = count_stmt.where(
                Film.status.in_([FilmStatus.WATCHED, FilmStatus.PENDING_WATCH_REVIEW])
            )
        else:
            stmt = stmt.where(Film.status == status)
            count_stmt = count_stmt.where(Film.status == status)
    if enrichment_status is not None:
        stmt = stmt.where(Film.enrichment_status == enrichment_status)
        count_stmt = count_stmt.where(Film.enrichment_status == enrichment_status)
    if search:
        pattern = f"%{search.lower()}%"
        stmt = stmt.where(func.lower(Film.title).like(pattern))
        count_stmt = count_stmt.where(func.lower(Film.title).like(pattern))
    if year is not None:
        stmt = stmt.where(Film.year == year)
        count_stmt = count_stmt.where(Film.year == year)
    if year_from is not None:
        stmt = stmt.where(Film.year >= year_from)
        count_stmt = count_stmt.where(Film.year >= year_from)
    if year_to is not None:
        stmt = stmt.where(Film.year <= year_to)
        count_stmt = count_stmt.where(Film.year <= year_to)
    if created_from is not None:
        start = datetime.combine(created_from, datetime.min.time(), tzinfo=timezone.utc)
        stmt = stmt.where(Film.created_at >= start)
        count_stmt = count_stmt.where(Film.created_at >= start)
    if created_to is not None:
        end = datetime.combine(created_to, datetime.max.time(), tzinfo=timezone.utc)
        stmt = stmt.where(Film.created_at <= end)
        count_stmt = count_stmt.where(Film.created_at <= end)

    # Runtime and rating read film_metadata. Genre and runtime filters do too.
    # A missing metadata row stays in an unfiltered sort (nulls last) and drops
    # out of an active genre or runtime filter.
    if sort in ("runtime", "rating") or genres or runtime_max is not None:
        metadata_join = (FilmMetadata, FilmMetadata.film_id == Film.id)
        stmt = stmt.outerjoin(*metadata_join)
        count_stmt = count_stmt.outerjoin(*metadata_join)
    if genres:
        genre_clause = _metadata_has_any_genre(genres)
        stmt = stmt.where(genre_clause)
        count_stmt = count_stmt.where(genre_clause)
    if runtime_max is not None:
        runtime_clause = and_(
            FilmMetadata.runtime.is_not(None),
            FilmMetadata.runtime <= runtime_max,
        )
        stmt = stmt.where(runtime_clause)
        count_stmt = count_stmt.where(runtime_clause)
    if on_my_services:
        # Cache only. An empty selection matches nothing. A film with no row,
        # or no overlap with the chosen flatrate ids, is excluded.
        selected = service_provider_ids or []
        if not selected:
            stmt = stmt.where(false())
            count_stmt = count_stmt.where(false())
        else:
            availability_join = (
                FilmStreamingAvailability,
                FilmStreamingAvailability.film_id == Film.id,
            )
            stmt = stmt.join(*availability_join)
            count_stmt = count_stmt.join(*availability_join)
            overlap = FilmStreamingAvailability.flatrate_provider_ids.overlap(selected)
            country_clause = FilmStreamingAvailability.country_code == (service_country or "")
            stmt = stmt.where(overlap, country_clause)
            count_stmt = count_stmt.where(overlap, country_clause)

    order = _order_by(sort, sort_dir)

    total = db.scalar(count_stmt) or 0
    films = list(db.scalars(stmt.order_by(*order).limit(limit).offset(offset)).all())
    return films, total


def _metadata_has_any_genre(names: list[str]):
    """Case-insensitive any-of match against the JSON genre array."""
    lowered = [name.lower() for name in names]
    genre_rows = lateral(
        func.jsonb_array_elements_text(FilmMetadata.genres).table_valued("value")
    ).alias("watchlist_genre")
    return (
        select(literal(1))
        .select_from(genre_rows)
        .where(func.lower(genre_rows.c.value).in_(lowered))
        .correlate(FilmMetadata)
        .exists()
    )


def list_watchlist_genres(db: Session) -> list[str]:
    """Distinct genre labels on films with an active watchlist entry."""
    stmt = (
        select(FilmMetadata.genres)
        .join(Film, Film.id == FilmMetadata.film_id)
        .join(
            WatchlistEntry,
            (WatchlistEntry.film_id == Film.id) & WatchlistEntry.active.is_(True),
        )
    )
    chosen: dict[str, str] = {}
    for raw_genres in db.scalars(stmt):
        for genre in raw_genres or []:
            if not isinstance(genre, str):
                continue
            label = genre.strip()
            if not label:
                continue
            key = label.casefold()
            current = chosen.get(key)
            if current is None or label < current:
                chosen[key] = label
    return [chosen[key] for key in sorted(chosen)]


def _order_by(sort: FilmSortField, sort_dir: SortDirection) -> tuple[object, ...]:
    if sort == "watched_at":
        # Date watched, newest or oldest. Dateless films stay last either way.
        direction = (
            _newest_watched_day().asc() if sort_dir == "asc" else _newest_watched_day().desc()
        )
        return (nulls_last(direction), Film.title.asc(), Film.id.asc())
    if sort == "runtime":
        direction = (
            FilmMetadata.runtime.asc() if sort_dir == "asc" else FilmMetadata.runtime.desc()
        )
        return (nulls_last(direction), Film.title.asc(), Film.id.asc())
    if sort == "rating":
        # TMDB on every view, including Watched. Own stars are not a sort key.
        # A stored 0 is "no votes", so it sorts with the missing scores.
        usable = case(
            (
                and_(
                    FilmMetadata.tmdb_rating.is_not(None),
                    FilmMetadata.tmdb_rating > 0,
                ),
                FilmMetadata.tmdb_rating,
            ),
            else_=None,
        )
        direction = usable.asc() if sort_dir == "asc" else usable.desc()
        return (nulls_last(direction), Film.title.asc(), Film.id.asc())
    sort_column = _SORT_COLUMNS[sort]
    direction = sort_column.asc() if sort_dir == "asc" else sort_column.desc()
    return (direction, Film.id.asc())


def _is_unknown_watched_date():
    """Days that do not count as a date watched.

    Letterboxd import stores an unknown day as 1984-09-28. A null watched_at
    is the same dateless case (a manual watch saved without a date).
    """
    return or_(
        FilmWatch.watched_at.is_(None),
        and_(
            FilmWatch.source == WatchSource.LETTERBOXD_IMPORT,
            FilmWatch.watched_at == DEFAULT_WATCHED_AT,
        ),
    )


def _newest_watched_day():
    """Newest real watch day, including pending drafts and staged extra days.

    An unknown watched date on ``watched_at`` is skipped, as is a null date.
    Later staged days on
    that same row still count. A staged value that is itself the unknown
    watched date is skipped, and a film whose only days are unknown sorts as
    a dateless film.
    """
    watched_max = (
        select(func.max(FilmWatch.watched_at))
        .where(FilmWatch.film_id == Film.id)
        .where(~_is_unknown_watched_date())
        .correlate(Film)
        .scalar_subquery()
    )
    safe_staged = case(
        (
            func.jsonb_typeof(FilmWatch.staged_watched_dates) == "array",
            FilmWatch.staged_watched_dates,
        ),
        else_=cast(literal("[]"), JSONB),
    )
    staged_days = lateral(
        func.jsonb_array_elements_text(safe_staged).table_valued("value")
    ).alias("staged_day")
    staged_text = staged_days.c.value
    # Letterboxd import stores the earliest day on watched_at, so the unknown
    # watched date is that column and the real later days are staged values.
    unknown_staged_value = and_(
        FilmWatch.source == WatchSource.LETTERBOXD_IMPORT,
        staged_text == DEFAULT_WATCHED_AT.isoformat(),
    )
    # CASE does not evaluate the cast unless the value is an ISO day, so a
    # malformed staged string cannot fail the list query.
    staged_day = case(
        (
            and_(
                staged_text.op("~")(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"),
                ~unknown_staged_value,
            ),
            cast(staged_text, Date),
        ),
        else_=None,
    )
    staged_max = (
        select(func.max(staged_day))
        .select_from(FilmWatch)
        .join(staged_days, true())
        .where(FilmWatch.film_id == Film.id)
        .correlate(Film)
        .scalar_subquery()
    )
    return case(
        (watched_max.is_(None), staged_max),
        (staged_max.is_(None), watched_max),
        else_=func.greatest(watched_max, staged_max),
    )


def list_films_for_job(db: Session, job_id: uuid.UUID) -> list[Film]:
    stmt = select(Film).where(Film.import_job_id == job_id).order_by(Film.created_at)
    return list(db.scalars(stmt).all())


_TERMINAL_PROCESSED_STATUSES = {
    EnrichmentStatus.READY,
    EnrichmentStatus.FAILED,
}


def count_by_import_job_status(db: Session, job_id: uuid.UUID) -> dict[str, int]:
    films = list_films_for_job(db, job_id)
    failed = sum(1 for f in films if f.enrichment_status == EnrichmentStatus.FAILED)
    processed = sum(1 for f in films if f.enrichment_status in _TERMINAL_PROCESSED_STATUSES)
    return {
        "total": len(films),
        "processed": processed,
        "failed": failed,
    }


def list_failed_for_job(db: Session, job_id: uuid.UUID) -> list[Film]:
    stmt = select(Film).where(
        Film.import_job_id == job_id,
        Film.enrichment_status == EnrichmentStatus.FAILED,
    )
    return list(db.scalars(stmt).all())


def archive_film(db: Session, film: Film) -> Film:
    film.status = FilmStatus.ARCHIVED
    db.flush()
    return film


def mark_pending_watch_review(db: Session, film: Film) -> Film:
    film.status = FilmStatus.PENDING_WATCH_REVIEW
    db.flush()
    return film


def mark_watched(db: Session, film: Film) -> Film:
    film.status = FilmStatus.WATCHED
    db.flush()
    return film


def restore_active(db: Session, film: Film) -> Film:
    film.status = FilmStatus.ACTIVE
    db.flush()
    return film


def list_recommendation_candidates(
    db: Session,
    *,
    runtime_max: int | None = None,
    exclude_non_english: bool = False,
) -> list[Film]:
    """Active, ready films eligible for recommendation Stage 1 filtering."""
    stmt = (
        select(Film)
        .join(FilmMetadata, FilmMetadata.film_id == Film.id)
        .where(
            Film.status == FilmStatus.ACTIVE,
            Film.enrichment_status == EnrichmentStatus.READY,
        )
        .options(
            selectinload(Film.metadata_),
            selectinload(Film.semantic_profile),
            selectinload(Film.exposure),
        )
    )
    if runtime_max is not None:
        stmt = stmt.where(
            (FilmMetadata.runtime.is_(None)) | (FilmMetadata.runtime <= runtime_max)
        )
    if exclude_non_english:
        stmt = stmt.where(
            (FilmMetadata.original_language.is_(None))
            | (FilmMetadata.original_language == "en")
        )
    return list(db.scalars(stmt).all())


def get_many_by_ids_with_relations(db: Session, film_ids: list[uuid.UUID]) -> list[Film]:
    if not film_ids:
        return []
    stmt = (
        select(Film)
        .where(Film.id.in_(film_ids))
        .options(
            selectinload(Film.metadata_),
            selectinload(Film.semantic_profile),
        )
    )
    return list(db.scalars(stmt).all())
