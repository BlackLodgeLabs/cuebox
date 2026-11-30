"""Usable catalogue scores: zeros, missing values, and thin vote counts."""

from app.services.rating_quality import MIN_TMDB_VOTES, usable_percent_score, usable_tmdb_rating


def test_zero_and_missing_tmdb_ratings_are_unusable():
    assert usable_tmdb_rating(None) is None
    assert usable_tmdb_rating(0) is None
    assert usable_tmdb_rating(0.0) is None


def test_tmdb_rating_with_too_few_votes_is_unusable():
    assert usable_tmdb_rating(10.0, vote_count=1) is None
    assert usable_tmdb_rating(8.4, vote_count=MIN_TMDB_VOTES - 1) is None
    assert usable_tmdb_rating(8.4, vote_count=MIN_TMDB_VOTES) == 8.4


def test_tmdb_rating_without_a_stored_vote_count_stays():
    assert usable_tmdb_rating(7.9) == 7.9
    assert usable_tmdb_rating(10.0) == 10.0


def test_rotten_tomatoes_zero_is_hidden_and_a_real_percent_stays():
    assert usable_percent_score(None) is None
    assert usable_percent_score(0) is None
    assert usable_percent_score(95) == 95
    assert usable_percent_score(100) == 100
