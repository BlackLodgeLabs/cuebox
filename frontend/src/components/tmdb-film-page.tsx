"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/error-state";
import { Icon } from "@/components/icon";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/sonner";
import { useAddToWatchlist, useTmdbFilm } from "@/hooks/use-films";
import { CommunityScoreChip } from "@/components/community-score";
import { communityScores } from "@/lib/community-scores";
import { filmDetailLine, filmMetaLine } from "@/lib/programme-format";
import type { TmdbFilm } from "@/types/api";

function catalogueMeta(film: TmdbFilm): string {
  return filmMetaLine([filmDetailLine(film), film.director]);
}

function onWatchlist(film: TmdbFilm): film is TmdbFilm & { film_id: string } {
  return Boolean(film.film_id) && film.status != null && film.status !== "archived";
}

export function TmdbFilmPage({ tmdbId }: { tmdbId: string }) {
  const id = Number(tmdbId);
  const valid = Number.isInteger(id) && id > 0;
  if (!valid) {
    return <ErrorState message="That film link is not valid." />;
  }
  return <TmdbFilmPageContent tmdbId={id} />;
}

function TmdbFilmPageContent({ tmdbId }: { tmdbId: number }) {
  const router = useRouter();
  const filmQuery = useTmdbFilm(tmdbId);
  const addToWatchlist = useAddToWatchlist();
  const [moreOpen, setMoreOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const claimed = useRef(false);
  const film = filmQuery.data;

  useEffect(() => {
    if (film && onWatchlist(film)) {
      router.replace(`/watchlist/${film.film_id}`);
    }
  }, [film, router]);

  if (filmQuery.isLoading) {
    return (
      <p role="status" className="px-4 py-16 text-center font-ui text-cb-muted">
        Loading film
      </p>
    );
  }

  if (filmQuery.isError || !film) {
    return (
      <ErrorState
        message="Could not load this film."
        onRetry={() => void filmQuery.refetch()}
      />
    );
  }

  if (onWatchlist(film)) {
    return (
      <p role="status" className="px-4 py-16 text-center font-ui text-cb-muted">
        Opening your film
      </p>
    );
  }

  const score = communityScores({
    tmdb_rating: film.tmdb_rating,
    rotten_tomatoes_score: null,
  })[0];
  const meta = catalogueMeta(film);

  async function add() {
    if (claimed.current || added || addToWatchlist.isPending) return;
    claimed.current = true;
    try {
      const response = await addToWatchlist.mutateAsync({ tmdb_id: tmdbId });
      setAdded(true);
      toast({
        title: response.already_on_watchlist
          ? "Already on your watchlist"
          : "Added to watchlist",
        description: film?.title,
      });
    } catch {
      claimed.current = false;
      // useAddToWatchlist reports the failure.
    }
  }

  return (
    <article className="relative min-h-screen bg-cb-bg pb-[calc(74px+env(safe-area-inset-bottom,0px))]">
      <div className="relative h-[42vh] min-h-[240px] bg-cb-surface">
        {film.backdrop_url ? (
          <img
            src={film.backdrop_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-cb-bg via-cb-bg/25 to-black/25" />
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="absolute left-4 top-[max(16px,var(--safe-top,env(safe-area-inset-top,0px)))] flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-cb-text"
        >
          <Icon name="arrow_back" size={22} />
        </button>
      </div>

      <div className="relative -mt-cb-6 px-cb-3">
        <h1 className="text-h1 text-cb-text">{film.title}</h1>
        {meta ? (
          <p className="mt-cb-2 font-mono text-cb-caption text-cb-muted">{meta}</p>
        ) : null}
        {score ? (
          <div className="mt-cb-3">
            <CommunityScoreChip score={score} />
          </div>
        ) : null}

        <p className="mt-cb-5 font-mono text-cb-meta uppercase text-cb-muted">
          Story
        </p>
        <h2 className="text-h2 text-cb-text">Synopsis</h2>
        <p className="mt-cb-2 max-w-prose font-ui text-cb-body text-cb-text">
          {film.overview?.trim() ? film.overview : "No synopsis yet."}
        </p>
      </div>

      <div
        data-testid="catalogue-action-bar"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-cb-divider bg-cb-bg pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="mx-auto flex h-[74px] max-w-7xl items-center p-2">
          {film.trailer_url ? (
            <a
              href={film.trailer_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 px-1"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cb-text/10 text-cb-text">
                <Icon name="play_arrow" size={22} />
              </span>
              <span className="font-ui text-cb-tab text-cb-text">Trailer</span>
            </a>
          ) : (
            <span className="flex-1" />
          )}
          <button
            type="button"
            onClick={() => void add()}
            disabled={added || addToWatchlist.isPending}
            className="flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 px-1 disabled:opacity-50"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cb-accent text-cb-ink shadow-glow motion-reduce:shadow-none">
              <Icon name="add" size={22} />
            </span>
            <span className="font-ui text-cb-tab text-cb-accent">Add to watchlist</span>
          </button>
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 px-1"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cb-text/10 text-cb-text">
              <Icon name="more_horiz" size={22} />
            </span>
            <span className="font-ui text-cb-tab text-cb-text">More</span>
          </button>
        </div>
      </div>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <a
            href={`https://www.themoviedb.org/movie/${film.tmdb_id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-ui text-cb-body text-cb-teal"
          >
            View on TMDB
          </a>
        </SheetContent>
      </Sheet>
    </article>
  );
}
