"""Film detail schedules a background credit fill and still returns immediately."""

from __future__ import annotations

import logging
import uuid
from decimal import Decimal

from app.providers.tmdb import TmdbClient
from app.repositories import film_metadata_repository, film_repository, import_job_repository
from tests.conftest import requires_db
from tests.mock_providers import MATRIX_TMDB_ID

pytestmark = requires_db


def _seed(db, *, title: str, tmdb_id: int | None, writers=None, include_writers: bool = False):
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
    if include_writers:
        fields["writers"] = writers
    film_metadata_repository.upsert(db, film.id, **fields)
    db.commit()
    return film


def _count_detail_fetches(monkeypatch) -> list[int]:
    calls: list[int] = []
    original = TmdbClient.get_movie_details

    async def wrapped(self, tmdb_id: int):
        calls.append(tmdb_id)
        return await original(self, tmdb_id)

    monkeypatch.setattr(TmdbClient, "get_movie_details", wrapped)
    return calls


def test_film_detail_returns_before_the_credit_fill_lands(integration_client, db_session, monkeypatch):
    film = _seed(db_session, title="The Matrix", tmdb_id=MATRIX_TMDB_ID)
    calls = _count_detail_fetches(monkeypatch)

    first = integration_client.get(f"/api/v1/films/{film.id}")

    assert first.status_code == 200
    body = first.json()["metadata"]
    assert body["writers"] == []
    assert body["cast"] == []
    assert body["studios"] == []
    assert body["director"] == "Keep Me"
    assert body["tmdb_rating"] == 7.5
    assert body["rotten_tomatoes_score"] == 91
    assert body["letterboxd_rating"] == 3.5
    assert body["match_confidence"] == 0.42
    assert body["metadata_source"] == "tmdb"
    assert "api_key=" not in first.text
    assert calls == [MATRIX_TMDB_ID]

    second = integration_client.get(f"/api/v1/films/{film.id}")

    assert calls == [MATRIX_TMDB_ID]
    filled = second.json()["metadata"]
    assert filled["writers"] == ["Lilly Wachowski"]
    assert filled["cast"][0] == {"name": "Keanu Reeves", "character": "Neo"}
    assert [member["name"] for member in filled["cast"]] == [
        "Keanu Reeves",
        "Laurence Fishburne",
        "Carrie-Anne Moss",
        "Hugo Weaving",
        "Gloria Foster",
    ]
    assert filled["studios"] == [
        "Village Roadshow Pictures",
        "Warner Bros. Pictures",
        "New Line Cinema",
    ]
    assert filled["director"] == "Keep Me"
    assert filled["tmdb_rating"] == 7.5
    assert filled["rotten_tomatoes_score"] == 91
    assert filled["match_confidence"] == 0.42
    assert filled["metadata_source"] == "tmdb"
    assert filled["original_title"] == "Original Keep"


def test_lazy_fill_does_not_overwrite_user_edited_writers(
    integration_client, db_session, monkeypatch
):
    film = _seed(
        db_session,
        title="Edited",
        tmdb_id=MATRIX_TMDB_ID,
        include_writers=True,
        writers=["Edited Writer"],
    )
    calls = _count_detail_fetches(monkeypatch)

    first = integration_client.get(f"/api/v1/films/{film.id}")
    assert first.json()["metadata"]["writers"] == ["Edited Writer"]
    assert first.json()["metadata"]["cast"] == []

    second = integration_client.get(f"/api/v1/films/{film.id}")
    filled = second.json()["metadata"]
    assert filled["writers"] == ["Edited Writer"]
    assert filled["cast"][0]["name"] == "Keanu Reeves"
    assert filled["studios"]
    assert filled["director"] == "Keep Me"
    assert filled["tmdb_rating"] == 7.5
    assert calls == [MATRIX_TMDB_ID]


def test_lazy_fill_skips_films_without_a_tmdb_id(integration_client, db_session, monkeypatch):
    film = _seed(db_session, title="Unmatched", tmdb_id=None)
    calls = _count_detail_fetches(monkeypatch)

    response = integration_client.get(f"/api/v1/films/{film.id}")

    assert response.status_code == 200
    assert response.json()["metadata"]["writers"] == []
    assert calls == []


def test_lazy_fill_failure_is_silent_and_redacts_the_api_key(
    integration_client, db_session, monkeypatch, caplog
):
    film = _seed(db_session, title="Gone", tmdb_id=424242)
    calls = _count_detail_fetches(monkeypatch)
    caplog.set_level(logging.DEBUG)

    response = integration_client.get(f"/api/v1/films/{film.id}")

    assert response.status_code == 200
    assert response.json()["metadata"]["writers"] == []
    assert response.json()["metadata"]["director"] == "Keep Me"
    assert response.json()["metadata"]["tmdb_rating"] == 7.5
    leaked = response.text + caplog.text
    assert "api_key=" not in leaked
    assert "test-tmdb-key" not in leaked
    assert "themoviedb" not in leaked
    assert calls == [424242]

    again = integration_client.get(f"/api/v1/films/{film.id}")
    assert again.status_code == 200
    assert again.json()["metadata"]["writers"] == []
    assert "api_key=" not in again.text
