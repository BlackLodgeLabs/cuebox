import type { SimilarFilm } from "@/types/api";

/** Close to this lists unwatched watchlist films only, and only on a watchlist page. */
export function closeToThisFilms(
  films: SimilarFilm[] | undefined,
  onWatchlist: boolean,
): SimilarFilm[] {
  if (!onWatchlist || !films) return [];
  return films.filter((film) => film.status === "active");
}

/**
 * The row copy is the film's TMDB overview (`FilmMetadata.synopsis`).
 * A missing or blank overview falls back to the generated semantic line.
 */
export function closeToThisSynopsis(film: {
  synopsis?: string | null;
  semantic_line?: string | null;
}): string | null {
  const official = film.synopsis?.trim();
  if (official) return official;
  const generated = film.semantic_line?.trim();
  return generated || null;
}
