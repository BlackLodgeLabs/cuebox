import type { FilmSortField, SortDirection, WatchlistTab } from "@/types/api";

export interface WatchlistSort {
  sort: FilmSortField;
  sortDir: SortDirection;
  label: string;
  hint: string;
  /** Pills that offer this row. Omitted means every pill. */
  tabs?: readonly WatchlistTab[];
}

const DATE_WATCHED: WatchlistSort = {
  sort: "watched_at",
  sortDir: "desc",
  label: "Date watched",
  hint: "Newest first",
  tabs: ["watched"],
};

const DATE_ADDED: WatchlistSort = {
  sort: "created_at",
  sortDir: "desc",
  label: "Date added",
  hint: "Newest first",
};

/** Locked sort rows. Each row has one direction; the sheet does not offer a second. */
export const WATCHLIST_SORTS: readonly WatchlistSort[] = [
  DATE_WATCHED,
  DATE_ADDED,
  { sort: "title", sortDir: "asc", label: "Title", hint: "A to Z" },
  { sort: "year", sortDir: "desc", label: "Year", hint: "Newest first" },
  { sort: "runtime", sortDir: "asc", label: "Runtime", hint: "Shortest first" },
  { sort: "rating", sortDir: "desc", label: "Rating", hint: "Highest first" },
];

export function watchlistSortsFor(tab: WatchlistTab): readonly WatchlistSort[] {
  return WATCHLIST_SORTS.filter((item) => item.tabs == null || item.tabs.includes(tab));
}

/** Watched defaults to date watched, newest first. The other pills stay on date added. */
export function defaultWatchlistSort(tab: WatchlistTab): WatchlistSort {
  return tab === "watched" ? DATE_WATCHED : DATE_ADDED;
}

export function resolveWatchlistSort(
  sort: string | null,
  sortDir: string | null,
  tab: WatchlistTab,
): WatchlistSort {
  return (
    watchlistSortsFor(tab).find((item) => item.sort === sort && item.sortDir === sortDir) ??
    defaultWatchlistSort(tab)
  );
}

export function watchlistSortIsDefault(sort: WatchlistSort, tab: WatchlistTab): boolean {
  const fallback = defaultWatchlistSort(tab);
  return sort.sort === fallback.sort && sort.sortDir === fallback.sortDir;
}

/**
 * Sort to show after a pill change. The previous pill's default becomes the
 * next pill's default, and a row the next pill does not offer (Date watched)
 * does too. An explicit shared row is kept.
 */
export function watchlistSortForTab(
  current: WatchlistSort,
  from: WatchlistTab,
  to: WatchlistTab,
): WatchlistSort {
  if (watchlistSortIsDefault(current, from)) return defaultWatchlistSort(to);
  return (
    watchlistSortsFor(to).find(
      (item) => item.sort === current.sort && item.sortDir === current.sortDir,
    ) ?? defaultWatchlistSort(to)
  );
}

/** Default rows stay out of the query string. The list request still sends them. */
export function watchlistSortToParams(
  sort: WatchlistSort,
  tab: WatchlistTab,
): { sort: string | null; sort_dir: string | null } {
  if (watchlistSortIsDefault(sort, tab)) return { sort: null, sort_dir: null };
  return { sort: sort.sort, sort_dir: sort.sortDir };
}
