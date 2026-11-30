"""TMDB trailer lookup and the lighter not-on-watchlist film page."""

from __future__ import annotations

import uuid

import httpx
from sqlalchemy.orm import Session

from app.core.exceptions import AppError, not_found
from app.providers.tmdb import TmdbClient, TmdbVideo, select_youtube_trailer
from app.repositories import film_metadata_repository, film_repository
from app.schemas.errors import ErrorCode
from app.schemas.film_schemas import FilmTrailerResponse, TmdbFilmResponse
from app.services.provider_errors import provider_http_error, scrub_provider_text
from app.services.provider_service import ProviderService
from app.services.rating_quality import usable_tmdb_rating


class TmdbFilmService:
    def __init__(self, provider_service: ProviderService) -> None:
        self._providers = provider_service

    def _tmdb_client(self) -> TmdbClient:
        try:
            return self._providers.get_tmdb_client()
        except AppError as exc:
            if exc.code == ErrorCode.PROVIDER_ERROR:
                raise AppError(
                    code=ErrorCode.PROVIDER_ERROR,
                    message=scrub_provider_text(exc.message),
                    status_code=503,
                ) from None
            raise

    async def _best_youtube_video(self, client: TmdbClient, tmdb_id: int) -> TmdbVideo | None:
        try:
            videos = await client.get_movie_videos(tmdb_id)
        except httpx.HTTPError as exc:
            raise provider_http_error(exc) from None
        return select_youtube_trailer(videos)

    async def get_trailer(self, db: Session, film_id: uuid.UUID) -> FilmTrailerResponse:
        film = film_repository.get_by_id(db, film_id)
        if film is None:
            raise not_found("Film")

        metadata = film_metadata_repository.get_by_film_id(db, film_id)
        if metadata is None or metadata.tmdb_id is None:
            return FilmTrailerResponse(url=None, name=None, site=None)

        chosen = await self._best_youtube_video(self._tmdb_client(), metadata.tmdb_id)
        if chosen is None:
            return FilmTrailerResponse(url=None, name=None, site=None)
        return FilmTrailerResponse(
            url=TmdbClient.youtube_url(chosen.key),
            name=chosen.name,
            site=chosen.site,
        )

    async def get_tmdb_film(self, db: Session, tmdb_id: int) -> TmdbFilmResponse:
        client = self._tmdb_client()
        try:
            details = await client.get_movie_details(tmdb_id)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 404:
                raise not_found("Film") from exc
            raise provider_http_error(exc) from None
        except httpx.HTTPError as exc:
            raise provider_http_error(exc) from None

        chosen = await self._best_youtube_video(client, tmdb_id)
        film_id = None
        status = None
        metadata = film_metadata_repository.get_by_tmdb_id(db, tmdb_id)
        if metadata is not None:
            film = film_repository.get_by_id(db, metadata.film_id)
            if film is not None:
                film_id = film.id
                status = film.status.value

        return TmdbFilmResponse(
            tmdb_id=details.tmdb_id,
            title=details.title,
            year=details.year,
            overview=details.overview,
            backdrop_url=TmdbClient.backdrop_url(details.backdrop_path),
            poster_url=TmdbClient.poster_url(details.poster_path),
            genres=list(details.genres),
            runtime=details.runtime,
            director=details.director,
            tmdb_rating=usable_tmdb_rating(details.vote_average, details.vote_count),
            trailer_url=TmdbClient.youtube_url(chosen.key) if chosen is not None else None,
            film_id=film_id,
            status=status,
        )
