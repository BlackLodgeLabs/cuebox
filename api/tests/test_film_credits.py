"""Writers, cast, and studios: enrichment storage and the credits backfill."""

from __future__ import annotations

import logging
import uuid
from decimal import Decimal

import httpx
import pytest

from app.providers.tmdb import TmdbClient
from app.repositories import film_metadata_repository, film_repository, import_job_repository
from app.services.credits_fill import backfill_credits, list_credit_candidates
from app.services.film_presenter import metadata_to_block
from app.services.metadata_service import MetadataService
from app.database.models import FilmMetadata
from tests.conftest import requires_db

API_KEY = "super-secret-tmdb-key"


def test_metadata_block_exposes_credits_and_drops_blank_cast():
    metadata = FilmMetadata(
        film_id=uuid.uuid4(),
        genres=["Drama"],
        keywords=[],
        director="Ada",
        writers=["Ada", "  ", "Grace"],
        cast=[
            {"name": "Keanu Reeves", "character": "Neo"},
            {"name": "  ", "character": "Skip"},
            {"name": "Gloria Foster", "character": "  "},
        ],
        studios=["Warner Bros."],
    )

    block = metadata_to_block(metadata)

    assert block.director == "Ada"
    assert block.writers == ["Ada", "Grace"]
    assert [(member.name, member.character) for member in block.cast] == [
        ("Keanu Reeves", "Neo"),
        ("Gloria Foster", None),
    ]
    assert block.studios == ["Warner Bros."]


def test_metadata_block_unfetched_credits_are_empty_lists():
    metadata = FilmMetadata(film_id=uuid.uuid4(), genres=[], keywords=[])

    block = metadata_to_block(metadata)

    assert block.writers == []
    assert block.cast == []
    assert block.studios == []


def _details_payload(tmdb_id: int) -> dict:
    return {
        "id": tmdb_id,
        "imdb_id": f"tt{tmdb_id:07d}",
        "title": "The Matrix",
        "original_title": "The Matrix",
        "release_date": "1999-03-31",
        "runtime": 136,
        "overview": "A computer hacker learns about the true nature of reality.",
        "genres": [{"id": 1, "name": "Action"}],
        "original_language": "en",
        "production_countries": [{"iso_3166_1": "US"}],
        "vote_average": 8.7,
        "vote_count": 20000,
        "poster_path": "/poster.jpg",
        "backdrop_path": "/backdrop.jpg",
        "production_companies": [
            {"name": "Village Roadshow Pictures"},
            {"name": "Warner Bros. Pictures"},
            {"name": "Village Roadshow Pictures"},
            {"name": "Fourth Studio"},
        ],
        "credits": {
            "cast": [
                {"name": "Keanu Reeves", "character": "Neo", "order": 0},
                {"name": "Laurence Fishburne", "character": "Morpheus", "order": 1},
                {"name": "Carrie-Anne Moss", "character": "Trinity", "order": 2},
                {"name": "Hugo Weaving", "character": "Agent Smith", "order": 3},
                {"name": "Gloria Foster", "character": "The Oracle", "order": 4},
                {"name": "Joe Pantoliano", "character": "Cypher", "order": 5},
            ],
            "crew": [
                {"id": 1, "name": "Lana Wachowski", "job": "Director", "department": "Directing"},
                {"id": 2, "name": "Lilly Wachowski", "job": "Screenplay", "department": "Writing"},
                {"id": 2, "name": "Lilly Wachowski", "job": "Story", "department": "Writing"},
            ],
        },
    }


def _client(handler) -> TmdbClient:
    return TmdbClient(
        httpx.AsyncClient(transport=httpx.MockTransport(handler)),
        api_key=API_KEY,
    )


class _NoOmdb:
    def get_omdb_client(self):
        return None


def _seed(
    db,
    *,
    title: str,
    tmdb_id: int | None,
    writers=None,
    cast=None,
    studios=None,
    include_credits: bool = False,
):
    job = import_job_repository.create(db, total_films=1)
    film = film_repository.create(
        db,
        title=title,
        letterboxd_uri=f"https://letterboxd.com/film/{uuid.uuid4().hex}/",
        year=1999,
        import_job_id=job.id,
    )
    fields: dict = {
        "director": "Keep Me",
        "original_title": "Original Keep",
        "tmdb_rating": Decimal("7.5"),
        "rotten_tomatoes_score": 91,
        "letterboxd_rating": Decimal("3.50"),
        "match_confidence": Decimal("0.4200"),
        "metadata_source": "tmdb",
    }
    if tmdb_id is not None:
        fields["tmdb_id"] = tmdb_id
    if include_credits:
        fields["writers"] = writers
        fields["cast"] = cast
        fields["studios"] = studios
    film_metadata_repository.upsert(db, film.id, **fields)
    db.commit()
    return film


@pytest.mark.asyncio
async def test_enrichment_persists_parsed_credits_without_a_second_request(db_session):
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.url.path)
        assert "api_key" not in request.url.path
        return httpx.Response(200, json=_details_payload(603))

    client = _client(handler)
    try:
        details = await client.get_movie_details(603)
    finally:
        await client._client.aclose()

    assert seen == ["/3/movie/603"]
    film = _seed(db_session, title="The Matrix", tmdb_id=None)
    service = MetadataService(_NoOmdb())  # type: ignore[arg-type]
    await service._persist_metadata(
        db_session,
        film,
        details,
        ["hacker"],
        client,
        metadata_source="tmdb",
        match_confidence=0.91,
    )
    db_session.commit()
    db_session.expire_all()

    stored = film_metadata_repository.get_by_film_id(db_session, film.id)
    assert stored is not None
    assert stored.writers == ["Lilly Wachowski"]
    assert stored.cast[0] == {"name": "Keanu Reeves", "character": "Neo"}
    assert len(stored.cast) == 5
    assert stored.studios == [
        "Village Roadshow Pictures",
        "Warner Bros. Pictures",
        "Fourth Studio",
    ]
    assert stored.director == "Lana Wachowski"
    assert all(member["name"] != "Joe Pantoliano" for member in stored.cast)


@pytest.mark.asyncio
async def test_backfill_is_idempotent_and_skips_unmatched_and_edited_rows(db_session, caplog):
    missing = _seed(db_session, title="Needs Credits", tmdb_id=603)
    _seed(db_session, title="No TMDB", tmdb_id=None)
    edited = _seed(
        db_session,
        title="User Edited",
        tmdb_id=700,
        include_credits=True,
        writers=["Edited Writer"],
        cast=[{"name": "Edited Cast", "character": "Lead"}],
        studios=["Edited Studio"],
    )
    _seed(
        db_session,
        title="Already Empty",
        tmdb_id=701,
        include_credits=True,
        writers=[],
        cast=[],
        studios=[],
    )
    paths: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        paths.append(request.url.path)
        return httpx.Response(200, json=_details_payload(603))

    client = _client(handler)
    caplog.set_level(logging.DEBUG)
    try:
        first = await backfill_credits(client, interval_seconds=0)
        second = await backfill_credits(client, interval_seconds=0)
    finally:
        await client._client.aclose()

    assert first.candidates == 1
    assert first.filled == 1
    assert first.failed == 0
    assert second.candidates == 0
    assert second.filled == 0
    assert paths == ["/3/movie/603"]
    assert API_KEY not in caplog.text
    assert "api_key=" not in caplog.text
    assert "themoviedb" not in caplog.text

    db_session.expire_all()
    stored = film_metadata_repository.get_by_film_id(db_session, missing.id)
    assert stored is not None
    assert stored.writers == ["Lilly Wachowski"]
    assert stored.studios[0] == "Village Roadshow Pictures"
    assert stored.director == "Keep Me"
    assert stored.original_title == "Original Keep"
    assert stored.tmdb_rating == Decimal("7.5")
    assert stored.rotten_tomatoes_score == 91
    assert stored.letterboxd_rating == Decimal("3.50")
    assert stored.match_confidence == Decimal("0.4200")
    assert stored.metadata_source == "tmdb"
    assert stored.tmdb_id == 603

    untouched = film_metadata_repository.get_by_film_id(db_session, edited.id)
    assert untouched is not None
    assert untouched.writers == ["Edited Writer"]
    assert untouched.cast == [{"name": "Edited Cast", "character": "Lead"}]
    assert untouched.studios == ["Edited Studio"]
    assert untouched.director == "Keep Me"
    assert untouched.tmdb_rating == Decimal("7.5")


@pytest.mark.asyncio
async def test_backfill_fills_only_null_columns_and_rate_limits(db_session):
    partial = _seed(
        db_session,
        title="Partial Edit",
        tmdb_id=610,
        include_credits=True,
        writers=["Edited Writer"],
        cast=None,
        studios=None,
    )
    other = _seed(db_session, title="Other Missing", tmdb_id=611)
    events: list[object] = []

    def handler(request: httpx.Request) -> httpx.Response:
        events.append("request")
        tmdb_id = int(request.url.path.rstrip("/").split("/")[-1])
        return httpx.Response(200, json=_details_payload(tmdb_id))

    async def sleeper(seconds: float) -> None:
        events.append(("sleep", seconds))

    client = _client(handler)
    try:
        stats = await backfill_credits(client, interval_seconds=0.4, sleeper=sleeper)
    finally:
        await client._client.aclose()

    assert stats.filled == 2
    assert events == ["request", ("sleep", 0.4), "request"]

    db_session.expire_all()
    stored = film_metadata_repository.get_by_film_id(db_session, partial.id)
    assert stored is not None
    assert stored.writers == ["Edited Writer"]
    assert stored.cast[0]["name"] == "Keanu Reeves"
    assert stored.studios == [
        "Village Roadshow Pictures",
        "Warner Bros. Pictures",
        "Fourth Studio",
    ]
    assert stored.director == "Keep Me"
    assert stored.tmdb_rating == Decimal("7.5")
    assert stored.match_confidence == Decimal("0.4200")
    other_row = film_metadata_repository.get_by_film_id(db_session, other.id)
    assert other_row is not None
    assert other_row.writers == ["Lilly Wachowski"]


@pytest.mark.asyncio
async def test_backfill_continues_after_a_provider_failure_without_leaking_the_key(
    db_session, caplog
):
    failed = _seed(db_session, title="Missing Upstream", tmdb_id=404404)
    ok = _seed(db_session, title="Still Filled", tmdb_id=612)

    def handler(request: httpx.Request) -> httpx.Response:
        tmdb_id = int(request.url.path.rstrip("/").split("/")[-1])
        if tmdb_id == 404404:
            return httpx.Response(404, json={"status_code": 34})
        return httpx.Response(200, json=_details_payload(tmdb_id))

    client = _client(handler)
    caplog.set_level(logging.DEBUG)
    try:
        stats = await backfill_credits(client, interval_seconds=0)
    finally:
        await client._client.aclose()

    assert stats.candidates == 2
    assert stats.filled == 1
    assert stats.failed == 1
    assert API_KEY not in caplog.text
    assert "api_key=" not in caplog.text
    assert "themoviedb" not in caplog.text
    assert "http_status=404" in caplog.text

    db_session.expire_all()
    failed_row = film_metadata_repository.get_by_film_id(db_session, failed.id)
    assert failed_row is not None
    assert failed_row.writers is None
    assert failed_row.director == "Keep Me"
    assert failed_row.tmdb_rating == Decimal("7.5")
    ok_row = film_metadata_repository.get_by_film_id(db_session, ok.id)
    assert ok_row is not None
    assert ok_row.writers == ["Lilly Wachowski"]
    assert list_credit_candidates(db_session) == [(failed.id, 404404, "Missing Upstream")]


requires_db(test_enrichment_persists_parsed_credits_without_a_second_request)
requires_db(test_backfill_is_idempotent_and_skips_unmatched_and_edited_rows)
requires_db(test_backfill_fills_only_null_columns_and_rate_limits)
requires_db(test_backfill_continues_after_a_provider_failure_without_leaking_the_key)
