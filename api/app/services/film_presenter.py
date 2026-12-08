"""Map ORM models to API response schemas."""

from __future__ import annotations

from datetime import date, datetime

from app.database.enums import FilmStatus
from app.database.models import Film, FilmMetadata, FilmSemanticProfile, FilmWatch
from app.schemas.film_schemas import (
    FilmCastMember,
    FilmDetail,
    FilmMetadataBlock,
    FilmSummary,
    FilmWatchSummary,
    ReviewRequiredItem,
    SemanticProfileBlock,
    SimilarFilm,
)
from app.schemas.watch_review_schemas import FilmWatchBlock, WatchReviewRequiredItem
from app.services.rating_quality import usable_percent_score, usable_tmdb_rating


def watch_to_block(watch: FilmWatch) -> FilmWatchBlock:
    return FilmWatchBlock(
        id=watch.id,
        score=float(watch.score) if watch.score is not None else None,
        watched_at=watch.watched_at,
        notes=watch.notes,
        source=watch.source.value if hasattr(watch.source, "value") else str(watch.source),
        is_pending=watch.is_pending,
        created_at=watch.created_at,
        updated_at=watch.updated_at,
    )


def watch_to_summary(watch: FilmWatch) -> FilmWatchSummary:
    return FilmWatchSummary(
        id=watch.id,
        score=float(watch.score) if watch.score is not None else None,
        watched_at=watch.watched_at,
        notes=watch.notes,
        source=watch.source.value if hasattr(watch.source, "value") else str(watch.source),
        is_pending=watch.is_pending,
        created_at=watch.created_at,
        updated_at=watch.updated_at,
    )


def film_to_summary(
    film: Film,
    *,
    removed_at: datetime | None = None,
    latest_watched_at: date | None = None,
    pending_watch: FilmWatch | None = None,
    latest_score: float | None = None,
) -> FilmSummary:
    metadata: FilmMetadata | None = film.metadata_
    profile: FilmSemanticProfile | None = film.semantic_profile
    summary_removed_at = None
    watched_statuses = (FilmStatus.WATCHED, FilmStatus.ARCHIVED, FilmStatus.PENDING_WATCH_REVIEW)
    if film.status in watched_statuses and removed_at is not None:
        summary_removed_at = removed_at
    return FilmSummary(
        id=film.id,
        title=film.title,
        year=film.year,
        letterboxd_uri=film.letterboxd_uri,
        status=film.status.value,
        enrichment_status=film.enrichment_status.value,
        tmdb_id=metadata.tmdb_id if metadata else None,
        poster_url=metadata.poster_url if metadata else None,
        director=metadata.director if metadata else None,
        runtime=metadata.runtime if metadata else None,
        genres=list(metadata.genres) if metadata else [],
        backdrop_url=metadata.backdrop_url if metadata else None,
        synopsis=metadata.synopsis if metadata else None,
        tones=list(profile.tones) if profile is not None and profile.tones else [],
        emotional_outcomes=(
            list(profile.emotional_outcomes)
            if profile is not None and profile.emotional_outcomes
            else []
        ),
        latest_score=latest_score,
        created_at=film.created_at,
        updated_at=film.updated_at,
        removed_at=summary_removed_at,
        latest_watched_at=latest_watched_at,
        watch_review_incomplete=film.status == FilmStatus.PENDING_WATCH_REVIEW,
        pending_watch=watch_to_summary(pending_watch) if pending_watch is not None else None,
    )


def film_to_similar(film: Film) -> SimilarFilm:
    profile = film.semantic_profile
    summary = film_to_summary(film)
    return SimilarFilm(
        **summary.model_dump(),
        semantic_line=profile.semantic_summary if profile is not None else None,
    )


def _string_list(raw: object) -> list[str]:
    if not isinstance(raw, list):
        return []
    names: list[str] = []
    for item in raw:
        if isinstance(item, str) and item.strip():
            names.append(item.strip())
    return names


def _cast_members(raw: object) -> list[FilmCastMember]:
    if not isinstance(raw, list):
        return []
    members: list[FilmCastMember] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        name = item.get("name")
        if not isinstance(name, str) or not name.strip():
            continue
        character = item.get("character")
        members.append(
            FilmCastMember(
                name=name.strip(),
                character=character.strip()
                if isinstance(character, str) and character.strip()
                else None,
            )
        )
    return members


def metadata_to_block(metadata: FilmMetadata) -> FilmMetadataBlock:
    return FilmMetadataBlock(
        tmdb_id=metadata.tmdb_id,
        imdb_id=metadata.imdb_id,
        original_title=metadata.original_title,
        runtime=metadata.runtime,
        synopsis=metadata.synopsis,
        genres=list(metadata.genres),
        keywords=list(metadata.keywords),
        original_language=metadata.original_language,
        country=metadata.country,
        director=metadata.director,
        writers=_string_list(metadata.writers),
        cast=_cast_members(metadata.cast),
        studios=_string_list(metadata.studios),
        tmdb_rating=usable_tmdb_rating(metadata.tmdb_rating),
        rotten_tomatoes_score=usable_percent_score(metadata.rotten_tomatoes_score),
        letterboxd_rating=float(metadata.letterboxd_rating)
        if metadata.letterboxd_rating is not None
        else None,
        poster_url=metadata.poster_url,
        backdrop_url=metadata.backdrop_url,
        match_confidence=float(metadata.match_confidence)
        if metadata.match_confidence is not None
        else None,
        metadata_source=metadata.metadata_source,
    )


def semantic_to_block(profile: FilmSemanticProfile) -> SemanticProfileBlock:
    return SemanticProfileBlock(
        subgenres=list(profile.subgenres),
        themes=list(profile.themes),
        tones=list(profile.tones),
        visual_descriptors=list(profile.visual_descriptors),
        emotional_outcomes=list(profile.emotional_outcomes),
        viewing_contexts=list(profile.viewing_contexts),
        complexity=float(profile.complexity) if profile.complexity is not None else None,
        pacing=float(profile.pacing) if profile.pacing is not None else None,
        energy=float(profile.energy) if profile.energy is not None else None,
        obscurity=float(profile.obscurity) if profile.obscurity is not None else None,
        semantic_summary=profile.semantic_summary,
        semantic_version=profile.semantic_version,
        generated_by_model=profile.generated_by_model,
        generated_at=profile.generated_at,
    )


def film_to_detail(film: Film, *, watches: list[FilmWatch] | None = None) -> FilmDetail:
    metadata_block = None
    if film.metadata_ is not None:
        metadata_block = metadata_to_block(film.metadata_)

    semantic_block = None
    if film.semantic_profile is not None:
        semantic_block = semantic_to_block(film.semantic_profile)

    watch_list = watches if watches is not None else getattr(film, "watches", None) or []

    return FilmDetail(
        id=film.id,
        title=film.title,
        year=film.year,
        letterboxd_uri=film.letterboxd_uri,
        status=film.status.value,
        enrichment_status=film.enrichment_status.value,
        metadata=metadata_block,
        semantic_profile=semantic_block,
        watches=[watch_to_summary(w) for w in watch_list],
        created_at=film.created_at,
        updated_at=film.updated_at,
    )


def review_to_item(film: Film, review) -> ReviewRequiredItem:
    review_type = review.review_type
    if hasattr(review_type, "value"):
        review_type = review_type.value
    return ReviewRequiredItem(
        film_id=film.id,
        title=film.title,
        year=film.year,
        letterboxd_uri=film.letterboxd_uri,
        review_id=review.id,
        review_type=review_type,
        candidate_tmdb_id=review.candidate_tmdb_id,
        confidence_score=float(review.confidence_score),
        candidate_payload=review.candidate_payload or {},
        created_at=review.created_at,
    )


def watch_review_to_item(film: Film, watch: FilmWatch) -> WatchReviewRequiredItem:
    metadata: FilmMetadata | None = film.metadata_
    return WatchReviewRequiredItem(
        film_id=film.id,
        title=film.title,
        year=film.year,
        letterboxd_uri=film.letterboxd_uri,
        poster_url=metadata.poster_url if metadata else None,
        pending_watch=watch_to_block(watch),
        created_at=watch.created_at,
    )
