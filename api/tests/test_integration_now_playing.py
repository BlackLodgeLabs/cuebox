"""GET /home/feature: unwatched watchlist films that stream on My services."""

from __future__ import annotations

import uuid

from sqlalchemy.orm import Session

from app.database.enums import EnrichmentStatus, FilmStatus
from app.repositories import (
    film_metadata_repository,
    film_repository,
    import_job_repository,
    streaming_repository,
    watchlist_repository,
)
from app.services.now_playing import choose_home_feature
from tests.conftest import requires_db

pytestmark = requires_db


def _seed(
    db: Session,
    *,
    title: str,
    on_watchlist: bool = True,
    status: FilmStatus = FilmStatus.ACTIVE,
) -> str:
    suffix = uuid.uuid4().hex[:8]
    job = import_job_repository.create(db, total_films=1)
    film = film_repository.create(
        db,
        title=title,
        letterboxd_uri=f"https://letterboxd.com/film/{suffix}/",
        year=1999,
        import_job_id=job.id,
    )
    film.status = status
    film.enrichment_status = EnrichmentStatus.READY
    film_metadata_repository.upsert(
        db,
        film.id,
        tmdb_id=10000 + (uuid.uuid4().int % 10000),
        runtime=100,
        genres=["Drama"],
        metadata_source="tmdb",
    )
    if on_watchlist:
        watchlist_repository.create_active_entry(
            db,
            film_id=film.id,
            letterboxd_uri=film.letterboxd_uri,
        )
    db.commit()
    return str(film.id)


def _flatrate(db: Session, film_id: str, provider_ids: list[int], country: str = "GB") -> None:
    streaming_repository.upsert_flatrate(
        db,
        uuid.UUID(film_id),
        country_code=country,
        provider_ids=provider_ids,
    )
    db.commit()


def test_now_playing_is_unwatched_flatrate_on_my_services_and_stable(integration_client, db_session):
    alpha = _seed(db_session, title="Alpha")
    beta = _seed(db_session, title="Beta")
    gamma = _seed(db_session, title="Gamma")
    watched = _seed(db_session, title="Watched On Netflix", status=FilmStatus.WATCHED, on_watchlist=False)
    off_list = _seed(db_session, title="Not On Watchlist", on_watchlist=False)
    disney = _seed(db_session, title="Disney Only")
    other_country = _seed(db_session, title="US Netflix")

    _flatrate(db_session, alpha, [8])
    _flatrate(db_session, gamma, [8, 337])
    _flatrate(db_session, watched, [8])
    _flatrate(db_session, off_list, [8])
    _flatrate(db_session, disney, [337])
    _flatrate(db_session, other_country, [8], country="US")
    assert beta

    saved = integration_client.put("/api/v1/settings/services", json={"provider_ids": [8]})
    assert saved.status_code == 200

    first = integration_client.get("/api/v1/home/feature")
    assert first.status_code == 200, first.text
    body = first.json()
    assert body["source"] == "services"
    titles = [row["title"] for row in body["now_playing"]]
    assert titles == ["Alpha", "Gamma"]
    source, index = choose_home_feature(len(titles), 5, body["uk_date"])
    assert source == "services"
    assert body["film"]["title"] == titles[index]

    again = integration_client.get("/api/v1/home/feature")
    assert again.json()["film"]["id"] == body["film"]["id"]
    assert again.json()["uk_date"] == body["uk_date"]


def test_empty_services_pool_falls_back_to_unwatched_watchlist(integration_client, db_session):
    _seed(db_session, title="Alpha")
    _seed(db_session, title="Beta")
    _seed(db_session, title="Watched Film", status=FilmStatus.WATCHED, on_watchlist=False)
    integration_client.put("/api/v1/settings/services", json={"provider_ids": [8]})

    response = integration_client.get("/api/v1/home/feature")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["source"] == "watchlist"
    assert body["now_playing"] == []
    watchlist = ["Alpha", "Beta"]
    _, index = choose_home_feature(0, len(watchlist), body["uk_date"])
    assert body["film"]["title"] == watchlist[index]


def test_empty_watchlist_hides_the_feature(integration_client):
    response = integration_client.get("/api/v1/home/feature")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["source"] == "empty"
    assert body["film"] is None
    assert body["now_playing"] == []
