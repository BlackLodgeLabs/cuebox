import { describe, expect, it } from "vitest";
import {
  defaultWatchlistSort,
  resolveWatchlistSort,
  watchlistSortForTab,
  watchlistSortIsDefault,
  watchlistSortToParams,
  watchlistSortsFor,
} from "@/lib/watchlist-sort";

describe("watchlist sorts", () => {
  it("offers Date watched only on the Watched pill, newest first", () => {
    const watched = watchlistSortsFor("watched");
    const dateWatched = watched.find((item) => item.sort === "watched_at");

    expect(dateWatched).toMatchObject({
      sort: "watched_at",
      sortDir: "desc",
      label: "Date watched",
      hint: "Newest first",
    });
    expect(watched.map((item) => item.label)).toEqual([
      "Date watched",
      "Date added",
      "Title",
      "Year",
      "Runtime",
      "Rating",
    ]);
    expect(watchlistSortsFor("active").map((item) => item.sort)).not.toContain("watched_at");
    expect(watchlistSortsFor("archived").map((item) => item.sort)).not.toContain("watched_at");
  });

  it("defaults Watched to date watched and the other pills to date added", () => {
    expect(defaultWatchlistSort("watched")).toMatchObject({
      sort: "watched_at",
      sortDir: "desc",
    });
    expect(defaultWatchlistSort("active")).toMatchObject({
      sort: "created_at",
      sortDir: "desc",
    });
    expect(defaultWatchlistSort("archived")).toMatchObject({
      sort: "created_at",
      sortDir: "desc",
    });
    expect(watchlistSortIsDefault(defaultWatchlistSort("watched"), "watched")).toBe(true);
    expect(watchlistSortIsDefault(defaultWatchlistSort("watched"), "active")).toBe(false);
    expect(watchlistSortIsDefault(defaultWatchlistSort("active"), "watched")).toBe(false);
  });

  it("resolves a missing or watched-only sort to the pill default", () => {
    expect(resolveWatchlistSort(null, null, "watched").sort).toBe("watched_at");
    expect(resolveWatchlistSort(null, null, "active").sort).toBe("created_at");
    expect(resolveWatchlistSort("watched_at", "desc", "active").sort).toBe("created_at");
    expect(resolveWatchlistSort("watched_at", "asc", "watched").sort).toBe("watched_at");
    expect(resolveWatchlistSort("title", "asc", "archived")).toMatchObject({
      sort: "title",
      sortDir: "asc",
    });
  });

  it("drops a watched-only sort when leaving Watched and keeps an explicit shared sort", () => {
    const dateWatched = defaultWatchlistSort("watched");
    const title = watchlistSortsFor("active").find((item) => item.sort === "title");
    expect(title).toBeDefined();

    expect(watchlistSortForTab(dateWatched, "watched", "active").sort).toBe("created_at");
    expect(watchlistSortForTab(dateWatched, "watched", "archived").sort).toBe("created_at");
    expect(watchlistSortForTab(defaultWatchlistSort("active"), "active", "watched").sort).toBe(
      "watched_at",
    );
    expect(watchlistSortForTab(title!, "watched", "archived")).toMatchObject({
      sort: "title",
      sortDir: "asc",
    });
  });

  it("omits a pill default from the query string", () => {
    expect(watchlistSortToParams(defaultWatchlistSort("watched"), "watched")).toEqual({
      sort: null,
      sort_dir: null,
    });
    expect(watchlistSortToParams(defaultWatchlistSort("active"), "active")).toEqual({
      sort: null,
      sort_dir: null,
    });
    expect(
      watchlistSortToParams(defaultWatchlistSort("active"), "watched"),
    ).toEqual({ sort: "created_at", sort_dir: "desc" });
  });
});
