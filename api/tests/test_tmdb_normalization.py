"""Unit tests for TMDB response normalization at the provider→DB boundary."""

from __future__ import annotations

import httpx
import pytest

from app.providers.tmdb import TmdbClient, parse_cast, parse_studios, parse_writers


def _movie_response(
    *,
    runtime: int | None = 136,
    release_date: str = "1999-03-31",
    vote_average: float | None = 8.7,
) -> dict:
    return {
        "id": 603,
        "imdb_id": "tt0133093",
        "title": "The Matrix",
        "original_title": "The Matrix",
        "release_date": release_date,
        "runtime": runtime,
        "overview": "A computer hacker learns about the true nature of reality.",
        "genres": [{"id": 1, "name": "Action"}],
        "original_language": "en",
        "production_countries": [{"iso_3166_1": "US", "name": "United States"}],
        "vote_average": vote_average,
        "poster_path": "/poster.jpg",
        "backdrop_path": "/backdrop.jpg",
    }


def _search_response(release_date: str, *, page: int = 1, total_pages: int = 1) -> dict:
    return {
        "page": page,
        "total_pages": total_pages,
        "total_results": 1,
        "results": [
            {
                "id": 603,
                "title": "The Matrix",
                "original_title": "The Matrix",
                "release_date": release_date,
                "overview": "A computer hacker learns about the true nature of reality.",
            }
        ],
    }


def _make_client(handler) -> TmdbClient:
    return TmdbClient(httpx.AsyncClient(transport=httpx.MockTransport(handler)), api_key="test-key")


@pytest.mark.asyncio
async def test_runtime_zero_maps_to_none():
    def handler(request: httpx.Request) -> httpx.Response:
        if "/credits" in str(request.url):
            return httpx.Response(200, json={"crew": []})
        return httpx.Response(200, json=_movie_response(runtime=0))

    client = _make_client(handler)
    try:
        details = await client.get_movie_details(603)
        assert details.runtime is None
    finally:
        await client._client.aclose()


@pytest.mark.asyncio
async def test_vote_average_zero_is_preserved():
    def handler(request: httpx.Request) -> httpx.Response:
        if "/credits" in str(request.url):
            return httpx.Response(200, json={"crew": []})
        return httpx.Response(200, json=_movie_response(vote_average=0.0))

    client = _make_client(handler)
    try:
        details = await client.get_movie_details(603)
        assert details.vote_average == 0.0
    finally:
        await client._client.aclose()


@pytest.mark.parametrize(
    ("release_date", "expected_year"),
    [
        ("TBD", None),
        ("199", None),
        ("", None),
        ("1999-03-31", 1999),
    ],
)
@pytest.mark.asyncio
async def test_release_date_year_parsing(release_date, expected_year):
    def handler(request: httpx.Request) -> httpx.Response:
        if "/search/" in str(request.url):
            return httpx.Response(200, json=_search_response(release_date))
        if "/credits" in str(request.url):
            return httpx.Response(200, json={"crew": []})
        return httpx.Response(200, json=_movie_response(release_date=release_date))

    client = _make_client(handler)
    try:
        search_page = await client.search_movie("The Matrix")
        assert search_page.results[0].year == expected_year

        details = await client.get_movie_details(603)
        assert details.year == expected_year
    finally:
        await client._client.aclose()


_CREDITS_CREW = [
    {"id": 1, "name": "Jane Austen", "job": "Novel", "department": "Writing"},
    {"id": 2, "name": "Bob Story", "job": "Story", "department": "Writing"},
    {"id": 1, "name": "Jane Austen", "job": "Screenplay", "department": "Writing"},
    {"id": 3, "name": "Ada Writer", "job": "Writer", "department": "Writing"},
    {"id": 9, "name": "Pat Producer", "job": "Producer", "department": "Production"},
    {"name": "Riley", "job": "Story", "department": "Writing"},
    {"name": "Riley", "job": "SCREENPLAY", "department": "Writing"},
    {"id": 4, "name": "Cam Consultant", "job": "Script Consultant", "department": "Writing"},
    {"id": 5, "name": "Director Person", "job": "Director", "department": "Directing"},
]

_CREDITS_CAST = [
    {"name": "Sixth", "character": "F", "order": 5},
    {"name": "First", "character": "A", "order": 0},
    {"name": " ", "character": "Nope", "order": 0},
    {"name": "Third", "character": "", "order": 2},
    {"name": "Second", "character": "B", "order": 1},
    {"name": "Fifth", "order": 4},
    {"name": "Fourth", "character": "D", "order": 3},
    {"name": "Unbilled", "character": "Z"},
]

_CREDITS_COMPANIES = [
    {"name": "Alpha"},
    {"name": "  "},
    {"name": "Beta"},
    {"name": "alpha"},
    {"id": 3, "name": "Gamma"},
    {"name": "Delta"},
]


def test_writers_are_deduped_and_ordered_by_significance():
    assert parse_writers(_CREDITS_CREW) == [
        "Jane Austen",
        "Riley",
        "Ada Writer",
        "Bob Story",
        "Cam Consultant",
    ]


def test_cast_is_top_five_billed_with_optional_character():
    cast = parse_cast(_CREDITS_CAST)
    assert [(member.name, member.character) for member in cast] == [
        ("First", "A"),
        ("Second", "B"),
        ("Third", None),
        ("Fourth", "D"),
        ("Fifth", None),
    ]


def test_studios_keep_tmdb_order_deduped_and_capped_at_three():
    assert parse_studios(_CREDITS_COMPANIES) == ["Alpha", "Beta", "Gamma"]


@pytest.mark.asyncio
async def test_movie_details_reads_credits_and_companies_in_one_request():
    seen: list[tuple[str, str | None]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.url.path, request.url.params.get("append_to_response")))
        body = _movie_response()
        body["credits"] = {"crew": _CREDITS_CREW, "cast": _CREDITS_CAST}
        body["production_companies"] = _CREDITS_COMPANIES
        return httpx.Response(200, json=body)

    client = _make_client(handler)
    try:
        details = await client.get_movie_details(603)
    finally:
        await client._client.aclose()

    assert seen == [("/3/movie/603", "credits")]
    assert details.director == "Director Person"
    assert details.writers[0] == "Jane Austen"
    assert [member.name for member in details.cast] == [
        "First",
        "Second",
        "Third",
        "Fourth",
        "Fifth",
    ]
    assert details.studios == ["Alpha", "Beta", "Gamma"]
