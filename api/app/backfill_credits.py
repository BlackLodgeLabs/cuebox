"""Backfill writers, cast, and studios for films enriched before those columns existed.

Safe to re-run. Skips films with no ``tmdb_id``. Writes only NULL credit columns,
so a user edit, a previous fetch (including an empty list), ratings, and the
match are left alone. Waits 0.4s between TMDB requests.

    docker compose -p cuebox-dev exec api python -m app.backfill_credits
"""

from __future__ import annotations

import asyncio
import logging

import httpx

from app.core.config import get_settings
from app.database.session import init_engine
from app.providers.tmdb import TmdbClient
from app.services.credits_fill import backfill_credits

logger = logging.getLogger(__name__)

_HTTP_TIMEOUT = httpx.Timeout(connect=5.0, read=30.0, write=30.0, pool=5.0)


async def _run(api_key: str) -> None:
    async with httpx.AsyncClient(timeout=_HTTP_TIMEOUT) as client:
        await backfill_credits(TmdbClient(client, api_key))


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    settings = get_settings()
    if not settings.tmdb_api_key:
        logger.error("TMDB_API_KEY is not set. No films were changed.")
        raise SystemExit(1)
    init_engine(settings.database_url)
    asyncio.run(_run(settings.tmdb_api_key))


if __name__ == "__main__":
    main()
