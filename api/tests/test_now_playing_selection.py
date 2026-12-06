"""Now Playing picks one stable film per UK day, then falls back."""

from datetime import UTC, datetime

from app.services.now_playing import (
    choose_home_feature,
    date_seed,
    uk_calendar_date,
)


def test_uk_date_uses_london_across_the_bst_boundary():
    winter = datetime(2026, 12, 6, 0, 30, tzinfo=UTC)
    assert uk_calendar_date(winter) == "2026-12-06"
    # 23:30 UTC on 1 July is 00:30 BST on 2 July.
    summer = datetime(2026, 7, 1, 23, 30, tzinfo=UTC)
    assert uk_calendar_date(summer) == "2026-07-02"


def test_date_seed_is_stable_unsigned_32_bit():
    assert date_seed("2026-12-06") == date_seed("2026-12-06")
    assert 0 <= date_seed("2026-12-06") < 2**32


def test_services_pool_wins_and_stays_put_for_the_day():
    first_source, first_index = choose_home_feature(4, 12, "2026-12-06")
    again_source, again_index = choose_home_feature(4, 12, "2026-12-06")
    assert first_source == "services"
    assert first_index == again_index
    assert first_index is not None
    assert 0 <= first_index < 4


def test_empty_services_pool_falls_back_to_the_unwatched_watchlist():
    source, index = choose_home_feature(0, 5, "2026-12-06")
    assert source == "watchlist"
    assert index is not None
    assert 0 <= index < 5
    assert choose_home_feature(0, 5, "2026-12-06") == (source, index)


def test_nothing_on_the_watchlist_is_empty():
    assert choose_home_feature(0, 0, "2026-12-06") == ("empty", None)


def test_the_daily_slot_can_move_when_the_date_changes():
    _, first = choose_home_feature(5, 0, "2026-12-06")
    moved = False
    for day in range(7, 40):
        _, other = choose_home_feature(5, 0, f"2026-12-{day:02d}")
        if other != first:
            moved = True
            break
    assert moved
