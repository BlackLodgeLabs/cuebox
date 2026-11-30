"""Provider failures that are safe to return and to log.

httpx includes the full request URL on ``HTTPError``. TMDB puts ``api_key``
in that URL, so the exception text must never reach a response or a log line.
"""

from __future__ import annotations

import logging

import httpx

from app.core.exceptions import AppError
from app.schemas.errors import ErrorCode

logger = logging.getLogger(__name__)

GENERIC_PROVIDER_MESSAGE = "The film provider could not complete this request."


def scrub_provider_text(message: str) -> str:
    """Drop a message that carries an upstream URL or a query-string key."""
    lowered = message.lower()
    if "api_key=" in lowered or "://" in message or "themoviedb" in lowered:
        return GENERIC_PROVIDER_MESSAGE
    return message


def provider_http_error(exc: httpx.HTTPError, *, status_code: int = 502) -> AppError:
    http_status = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else None
    logger.warning("Upstream film provider request failed (http_status=%s)", http_status)
    return AppError(
        code=ErrorCode.PROVIDER_ERROR,
        message=GENERIC_PROVIDER_MESSAGE,
        status_code=status_code,
    )
