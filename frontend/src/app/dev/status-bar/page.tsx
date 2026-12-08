"use client";

import { notFound } from "next/navigation";
import { StatusBarTestBar } from "@/components/status-bar-test-bar";
import { FilmDetailView } from "@/components/film-detail-view";
import { ErrorState } from "@/components/error-state";
import { FilmDetailSkeleton } from "@/components/loading-state";
import { useFilm, useFilms } from "@/hooks/use-films";
import { STATUS_BAR_TEST } from "@/lib/dev-flags";

export default function StatusBarTestPage() {
  if (!STATUS_BAR_TEST) notFound();
  return <StatusBarTestFilm />;
}

function StatusBarTestFilm() {
  const watchlist = useFilms({ status: "active", limit: 1 });
  const watchlistEmpty = watchlist.isSuccess && watchlist.data.data.length === 0;
  const library = useFilms({ limit: 1 }, { enabled: watchlistEmpty });
  const filmId = watchlist.data?.data[0]?.id ?? (watchlistEmpty ? library.data?.data[0]?.id : undefined);
  const film = useFilm(filmId ?? "");

  const loading =
    watchlist.isLoading ||
    (watchlistEmpty && library.isLoading) ||
    (Boolean(filmId) && film.isLoading);

  if (loading) {
    return <FilmDetailSkeleton />;
  }

  if (watchlist.isError || library.isError || film.isError) {
    return (
      <ErrorState
        message="Could not load a film for the status bar test."
        onRetry={() => {
          void watchlist.refetch();
          void library.refetch();
          void film.refetch();
        }}
      />
    );
  }

  if (!film.data) {
    return <ErrorState message="No films in the library yet." />;
  }

  return <FilmDetailView film={film.data} actionBar={<StatusBarTestBar />} />;
}
