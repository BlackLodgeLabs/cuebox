"""TMDB API v3 client."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import httpx

from app.providers.http_retry import request_with_retry

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500"
TMDB_BACKDROP_BASE = "https://image.tmdb.org/t/p/w780"
TMDB_SEARCH_PAGE_SIZE = 20

# Writing credits, most significant first. Screenplay and Writer are the primary
# script credits; Story and Novel are source material. Anything else in the
# Writing department still counts, after the named jobs.
_WRITING_JOB_RANK = {
    "screenplay": 0,
    "writer": 1,
    "teleplay": 2,
    "story": 3,
    "original story": 3,
    "screen story": 3,
    "screenstory": 3,
    "novel": 4,
    "book": 4,
    "author": 4,
    "comic book": 5,
    "graphic novel": 5,
    "theatre play": 5,
    "theater play": 5,
    "adaptation": 6,
    "characters": 7,
}
_OTHER_WRITING_RANK = 8
MAX_WRITERS = 8
MAX_CAST = 5
MAX_STUDIOS = 3


@dataclass(frozen=True)
class TmdbSearchResult:
    tmdb_id: int
    title: str
    original_title: str
    year: int | None
    overview: str | None
    poster_path: str | None


@dataclass(frozen=True)
class TmdbSearchPage:
    results: list[TmdbSearchResult]
    page: int
    total_pages: int
    total_results: int


@dataclass(frozen=True)
class TmdbWatchProviderEntry:
    provider_id: int
    provider_name: str
    logo_path: str | None
    display_priority: int


@dataclass(frozen=True)
class TmdbWatchProvidersResult:
    link: str | None
    flatrate: list[TmdbWatchProviderEntry]
    rent: list[TmdbWatchProviderEntry]
    buy: list[TmdbWatchProviderEntry]
    ads: list[TmdbWatchProviderEntry]


@dataclass(frozen=True)
class TmdbVideo:
    key: str
    name: str
    site: str
    video_type: str
    official: bool
    published_at: str | None


def select_youtube_trailer(videos: list[TmdbVideo]) -> TmdbVideo | None:
    """Best YouTube video: official Trailer, then Teaser, newest first within a rank.

    Official teasers beat unofficial teasers. An unofficial trailer is only
    used when no Trailer or Teaser of higher rank exists. Clips and non-YouTube
    videos are ignored.
    """
    candidates = [
        video
        for video in videos
        if video.site == "YouTube" and video.key and video.video_type in {"Trailer", "Teaser"}
    ]
    if not candidates:
        return None
    newest_first = sorted(candidates, key=lambda video: video.published_at or "", reverse=True)

    def _rank(video: TmdbVideo) -> int:
        if video.video_type == "Trailer" and video.official:
            return 0
        if video.video_type == "Teaser" and video.official:
            return 1
        if video.video_type == "Teaser":
            return 2
        return 3

    return min(newest_first, key=_rank)


@dataclass(frozen=True)
class TmdbCastMember:
    name: str
    character: str | None


@dataclass(frozen=True)
class TmdbMovieDetails:
    tmdb_id: int
    imdb_id: str | None
    title: str
    original_title: str
    year: int | None
    runtime: int | None
    overview: str | None
    genres: list[str]
    original_language: str | None
    country: str | None
    vote_average: float | None
    vote_count: int | None
    poster_path: str | None
    backdrop_path: str | None
    director: str | None
    writers: list[str]
    cast: list[TmdbCastMember]
    studios: list[str]


def _job_key(value: Any) -> str:
    if not isinstance(value, str):
        return ""
    return " ".join(value.split()).casefold()


def writing_rank(job: Any, department: Any) -> int | None:
    """Significance of a crew credit. None when it is not a writing credit."""
    job_key = _job_key(job)
    if job_key in _WRITING_JOB_RANK:
        return _WRITING_JOB_RANK[job_key]
    if _job_key(department) == "writing":
        return _OTHER_WRITING_RANK
    return None


def parse_director(crew: Any) -> str | None:
    if not isinstance(crew, list):
        return None
    for member in crew:
        if not isinstance(member, dict):
            continue
        if member.get("job") != "Director":
            continue
        name = member.get("name")
        if isinstance(name, str) and name.strip():
            return name.strip()
    return None


def parse_writers(crew: Any, *, limit: int = MAX_WRITERS) -> list[str]:
    """De-duplicated writing credits, most significant job first.

    A person credited as both Screenplay and Story is listed once, at the
    more significant job. People who share a rank keep TMDB crew order.
    """
    if not isinstance(crew, list):
        return []
    best: dict[str, tuple[int, int, str]] = {}
    for index, member in enumerate(crew):
        if not isinstance(member, dict):
            continue
        raw_name = member.get("name")
        if not isinstance(raw_name, str) or not raw_name.strip():
            continue
        rank = writing_rank(member.get("job"), member.get("department"))
        if rank is None:
            continue
        name = raw_name.strip()
        person_id = member.get("id")
        key = f"id:{person_id}" if isinstance(person_id, int) else f"name:{name.casefold()}"
        current = best.get(key)
        if current is None or rank < current[0]:
            best[key] = (rank, index, name)
    ordered = sorted(best.values(), key=lambda item: (item[0], item[1]))
    return [item[2] for item in ordered[:limit]]


def parse_cast(cast: Any, *, limit: int = MAX_CAST) -> list[TmdbCastMember]:
    """Top billed cast. TMDB `order` is the billing order; missing order sorts last."""
    if not isinstance(cast, list):
        return []
    ranked: list[tuple[int, int, TmdbCastMember]] = []
    for index, member in enumerate(cast):
        if not isinstance(member, dict):
            continue
        raw_name = member.get("name")
        if not isinstance(raw_name, str) or not raw_name.strip():
            continue
        order = member.get("order")
        billing = order if isinstance(order, int) else 10_000 + index
        raw_character = member.get("character")
        character = (
            raw_character.strip()
            if isinstance(raw_character, str) and raw_character.strip()
            else None
        )
        ranked.append(
            (billing, index, TmdbCastMember(name=raw_name.strip(), character=character))
        )
    ranked.sort(key=lambda item: (item[0], item[1]))
    return [item[2] for item in ranked[:limit]]


def parse_studios(companies: Any, *, limit: int = MAX_STUDIOS) -> list[str]:
    """Production companies in TMDB list order, de-duplicated, capped."""
    if not isinstance(companies, list):
        return []
    seen: set[str] = set()
    names: list[str] = []
    for company in companies:
        if not isinstance(company, dict):
            continue
        raw_name = company.get("name")
        if not isinstance(raw_name, str) or not raw_name.strip():
            continue
        name = raw_name.strip()
        key = name.casefold()
        if key in seen:
            continue
        seen.add(key)
        names.append(name)
        if len(names) >= limit:
            break
    return names


def credit_column_values(details: TmdbMovieDetails) -> dict[str, Any]:
    """JSON shapes stored on film_metadata. Empty lists mean 'fetched, none found'."""
    return {
        "writers": list(details.writers),
        "cast": [
            {"name": member.name, "character": member.character} for member in details.cast
        ],
        "studios": list(details.studios),
    }


class TmdbClient:
    def __init__(self, client: httpx.AsyncClient, api_key: str) -> None:
        self._client = client
        self._api_key = api_key

    async def search_movie(
        self,
        title: str,
        *,
        year: int | None = None,
        page: int = 1,
    ) -> TmdbSearchPage:
        params: dict[str, Any] = {
            "api_key": self._api_key,
            "query": title,
            "page": page,
        }
        if year is not None:
            params["year"] = year
        response = await request_with_retry(
            self._client,
            "GET",
            f"{TMDB_BASE_URL}/search/movie",
            params=params,
        )
        response.raise_for_status()
        payload = response.json()
        results = payload.get("results", [])
        parsed: list[TmdbSearchResult] = []
        for item in results:
            release = item.get("release_date") or ""
            year_prefix = release[:4]
            parsed_year = int(year_prefix) if len(year_prefix) == 4 and year_prefix.isdigit() else None
            parsed.append(
                TmdbSearchResult(
                    tmdb_id=item["id"],
                    title=item.get("title") or "",
                    original_title=item.get("original_title") or "",
                    year=parsed_year,
                    overview=item.get("overview"),
                    poster_path=item.get("poster_path"),
                )
            )
        return TmdbSearchPage(
            results=parsed,
            page=payload.get("page", page),
            total_pages=payload.get("total_pages", 1),
            total_results=payload.get("total_results", len(parsed)),
        )

    async def get_movie_details(self, tmdb_id: int) -> TmdbMovieDetails:
        response = await request_with_retry(
            self._client,
            "GET",
            f"{TMDB_BASE_URL}/movie/{tmdb_id}",
            params={"api_key": self._api_key, "append_to_response": "credits"},
        )
        response.raise_for_status()
        data = response.json()
        credits = data.get("credits") if isinstance(data.get("credits"), dict) else {}
        crew = credits.get("crew")
        genres = [g["name"] for g in data.get("genres", []) if g.get("name")]
        release = data.get("release_date") or ""
        year_prefix = release[:4]
        year = int(year_prefix) if len(year_prefix) == 4 and year_prefix.isdigit() else None
        countries = data.get("production_countries") or []
        country = countries[0].get("iso_3166_1") if countries else None
        return TmdbMovieDetails(
            tmdb_id=data["id"],
            imdb_id=data.get("imdb_id"),
            title=data.get("title") or "",
            original_title=data.get("original_title") or "",
            year=year,
            # TMDB returns 0 when runtime is unknown; normalize to None to satisfy DB constraint
            runtime=(data.get("runtime") or None),
            overview=data.get("overview"),
            genres=genres,
            original_language=(data.get("original_language") or "")[:2] or None,
            country=country,
            vote_average=data.get("vote_average"),
            vote_count=data.get("vote_count"),
            poster_path=data.get("poster_path"),
            backdrop_path=data.get("backdrop_path"),
            director=parse_director(crew),
            writers=parse_writers(crew),
            cast=parse_cast(credits.get("cast")),
            studios=parse_studios(data.get("production_companies")),
        )

    async def get_movie_videos(self, tmdb_id: int) -> list[TmdbVideo]:
        response = await request_with_retry(
            self._client,
            "GET",
            f"{TMDB_BASE_URL}/movie/{tmdb_id}/videos",
            params={"api_key": self._api_key},
        )
        response.raise_for_status()
        parsed: list[TmdbVideo] = []
        for item in response.json().get("results", []):
            if not isinstance(item, dict):
                continue
            key = item.get("key")
            if not key:
                continue
            published_at = item.get("published_at")
            parsed.append(
                TmdbVideo(
                    key=str(key),
                    name=str(item.get("name") or ""),
                    site=str(item.get("site") or ""),
                    video_type=str(item.get("type") or ""),
                    official=bool(item.get("official")),
                    published_at=str(published_at) if published_at else None,
                )
            )
        return parsed

    async def get_movie_keywords(self, tmdb_id: int) -> list[str]:
        response = await request_with_retry(
            self._client,
            "GET",
            f"{TMDB_BASE_URL}/movie/{tmdb_id}/keywords",
            params={"api_key": self._api_key},
        )
        response.raise_for_status()
        keywords = response.json().get("keywords", [])
        return [k["name"] for k in keywords if k.get("name")]

    async def get_movie_credits(self, tmdb_id: int) -> str | None:
        response = await request_with_retry(
            self._client,
            "GET",
            f"{TMDB_BASE_URL}/movie/{tmdb_id}/credits",
            params={"api_key": self._api_key},
        )
        response.raise_for_status()
        return parse_director(response.json().get("crew"))

    async def get_movie_watch_providers(
        self,
        tmdb_id: int,
        *,
        country_code: str = "GB",
    ) -> TmdbWatchProvidersResult:
        response = await request_with_retry(
            self._client,
            "GET",
            f"{TMDB_BASE_URL}/movie/{tmdb_id}/watch/providers",
            params={"api_key": self._api_key},
        )
        response.raise_for_status()
        payload = response.json()
        country = payload.get("results", {}).get(country_code) or {}

        def _parse_entries(key: str) -> list[TmdbWatchProviderEntry]:
            entries = country.get(key) or []
            parsed: list[TmdbWatchProviderEntry] = []
            for item in entries:
                if not isinstance(item, dict):
                    continue
                provider_id = item.get("provider_id")
                provider_name = item.get("provider_name")
                if provider_id is None or not provider_name:
                    continue
                parsed.append(
                    TmdbWatchProviderEntry(
                        provider_id=int(provider_id),
                        provider_name=str(provider_name),
                        logo_path=item.get("logo_path"),
                        display_priority=int(item.get("display_priority") or 0),
                    )
                )
            return parsed

        return TmdbWatchProvidersResult(
            link=country.get("link"),
            flatrate=_parse_entries("flatrate"),
            rent=_parse_entries("rent"),
            buy=_parse_entries("buy"),
            ads=_parse_entries("ads"),
        )

    async def list_movie_watch_providers(
        self,
        *,
        country_code: str = "GB",
    ) -> list[TmdbWatchProviderEntry]:
        """Selectable providers for a country. This is the catalog, not per-film availability."""
        response = await request_with_retry(
            self._client,
            "GET",
            f"{TMDB_BASE_URL}/watch/providers/movie",
            params={"api_key": self._api_key, "watch_region": country_code},
        )
        response.raise_for_status()
        parsed: list[TmdbWatchProviderEntry] = []
        for item in response.json().get("results", []):
            if not isinstance(item, dict):
                continue
            provider_id = item.get("provider_id")
            provider_name = item.get("provider_name")
            if provider_id is None or not provider_name:
                continue
            parsed.append(
                TmdbWatchProviderEntry(
                    provider_id=int(provider_id),
                    provider_name=str(provider_name),
                    logo_path=item.get("logo_path"),
                    display_priority=int(item.get("display_priority") or 0),
                )
            )
        return parsed

    @staticmethod
    def youtube_url(key: str) -> str:
        return f"https://www.youtube.com/watch?v={key}"

    @staticmethod
    def poster_url(path: str | None) -> str | None:
        return f"{TMDB_IMAGE_BASE}{path}" if path else None

    @staticmethod
    def backdrop_url(path: str | None) -> str | None:
        return f"{TMDB_BACKDROP_BASE}{path}" if path else None

    @staticmethod
    def provider_logo_url(path: str | None, size: str = "w92") -> str | None:
        if not path:
            return None
        return f"https://image.tmdb.org/t/p/{size}{path}"
