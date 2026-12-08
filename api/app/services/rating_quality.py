"""Decide which catalogue scores are safe to show and to sort on.

TMDB stores ``0`` when a title has no votes. A handful of votes can also
produce a perfect ``10.0``, which is what an unreleased or wrong match looks
like. Those scores are treated as missing: they sort last and the chip is
hidden. ``vote_count`` is optional because existing rows do not store it.
"""

from __future__ import annotations

from decimal import Decimal

# Below this, a TMDB average is noise. Only applied when the count is known.
MIN_TMDB_VOTES = 20


def usable_tmdb_rating(
    rating: float | Decimal | None,
    vote_count: int | None = None,
) -> float | None:
    if rating is None:
        return None
    value = float(rating)
    if value != value or value <= 0 or value > 10:  # NaN or out of range
        return None
    if vote_count is not None and vote_count < MIN_TMDB_VOTES:
        return None
    return value


def usable_percent_score(score: int | None) -> int | None:
    """Rotten Tomatoes percent. ``0`` is an empty score, not a real tomato."""
    if score is None or score <= 0 or score > 100:
        return None
    return score
