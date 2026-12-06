"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrivalRise } from "@/components/home-arrival";
import { SectionHeader } from "@/components/section-header";
import { SurpriseReel } from "@/components/surprise-reel";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/error-state";
import { useFilmWatchProviders } from "@/hooks/use-watch-providers";
import { useHomeActiveFilms, useHomeFeature } from "@/hooks/use-films";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { filmDetailLine, firstServiceName } from "@/lib/programme-format";
import { fillHomeRows, type HomeRowFilm } from "@/lib/home-rows";
import type { ShuffleFrame } from "@/lib/recommendation-shuffle";
import { pickSurprise, surprisePool } from "@/lib/surprise-spin";
import { ukCalendarDate } from "@/lib/today-feature";
import type { FilmSummary, HomeFeature } from "@/types/api";

const RAIL_LIMIT = 12;

const EYEBROW: Record<Exclude<HomeFeature["source"], "empty">, string> = {
  services: "Now Playing · from your watchlist and services",
  watchlist: "Today's feature · from your watchlist",
};

function toRowFilm(film: FilmSummary): HomeRowFilm {
  return {
    id: film.id,
    title: film.title,
    posterUrl: film.poster_url,
    genres: film.genres ?? [],
    tones: film.tones ?? [],
    emotionalOutcomes: film.emotional_outcomes ?? [],
    runtime: film.runtime,
  };
}

function toFrame(film: FilmSummary): ShuffleFrame {
  return { filmId: film.id, backdropUrl: film.backdrop_url };
}

export function HomeScreen() {
  const catalogue = useHomeActiveFilms();
  const feature = useHomeFeature();

  if (catalogue.isLoading || feature.isLoading) {
    return (
      <div data-testid="home-loading" className="min-h-[70svh] animate-pulse bg-cb-surface" />
    );
  }

  if (catalogue.isError || feature.isError) {
    return (
      <ErrorState
        message="Could not reach the API. Make sure the backend is running."
        onRetry={() => {
          void catalogue.refetch();
          void feature.refetch();
        }}
      />
    );
  }

  const unwatched = catalogue.data?.films ?? [];
  const total = catalogue.data?.total ?? 0;
  const hero = feature.data?.film ?? null;
  if (!hero && total === 0) {
    return <EmptyHome />;
  }

  return (
    <FilledHome
      films={unwatched.map(toRowFilm)}
      hero={hero}
      source={feature.data?.source ?? "empty"}
      pool={surprisePool(feature.data?.now_playing ?? [], unwatched)}
    />
  );
}

function EmptyHome() {
  return (
    <ArrivalRise index={0} className="px-4 py-16">
      <div className="mx-auto max-w-sm space-y-4 text-center">
        <h1 className="font-display text-cb-page">Nothing on your watchlist yet</h1>
        <p className="font-ui text-cb-body text-cb-muted">
          Import a Letterboxd watchlist and a film will be waiting here each day.
        </p>
        <Button asChild className="w-full">
          <Link href="/import">Import watchlist</Link>
        </Button>
      </div>
    </ArrivalRise>
  );
}

function FilledHome({
  films,
  hero,
  source,
  pool,
}: {
  films: HomeRowFilm[];
  hero: FilmSummary | null;
  source: HomeFeature["source"];
  pool: FilmSummary[];
}) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const ukDate = ukCalendarDate(new Date());
  const rows = fillHomeRows(films, ukDate);
  const [spin, setSpin] = useState<FilmSummary | null>(null);

  function surprise() {
    const pick = pickSurprise(pool);
    if (!pick) return;
    if (reduced) {
      router.push(`/watchlist/${pick.id}`);
      return;
    }
    setSpin(pick);
  }

  return (
    <div data-testid="home-screen">
      <FeatureHero film={hero} source={source} poolEmpty={pool.length === 0} onSurprise={surprise} />

      {rows.length > 0 ? (
        <div className="space-y-8 px-4 pb-8 pt-8">
          {rows.map((row, index) => (
            <ArrivalRise key={row.id} index={index + 1}>
              <div className="cb-rule" />
              <section aria-label={row.title} className="space-y-3">
                <SectionHeader
                  title={row.title}
                  action={
                    <Link
                      href={row.seeAllHref}
                      className="font-ui text-cb-caption text-cb-teal"
                    >
                      See all
                    </Link>
                  }
                />
                <ul
                  tabIndex={0}
                  aria-label={`${row.title} films`}
                  className="cb-scroll-x -mx-4 flex gap-3 px-4 pb-1"
                >
                  {row.films.slice(0, RAIL_LIMIT).map((item) => (
                    <li key={item.id} className="w-[104px] shrink-0">
                      <Link href={`/watchlist/${item.id}`} className="block">
                        <div className="relative aspect-[2/3] overflow-hidden rounded-cb-sm bg-cb-surface">
                          {item.posterUrl ? (
                            <img
                              src={item.posterUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <p className="mt-2 line-clamp-2 font-ui text-cb-caption text-cb-text">
                          {item.title}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </ArrivalRise>
          ))}
        </div>
      ) : null}

      {spin ? (
        <SurpriseReel
          frames={pool.map(toFrame)}
          winnerId={spin.id}
          viewportWidthPx={typeof window === "undefined" ? 390 : window.innerWidth}
          onDone={() => {
            const id = spin.id;
            setSpin(null);
            router.push(`/watchlist/${id}`);
          }}
        />
      ) : null}
    </div>
  );
}

function FeatureHero({
  film,
  source,
  poolEmpty,
  onSurprise,
}: {
  film: FilmSummary | null;
  source: HomeFeature["source"];
  poolEmpty: boolean;
  onSurprise: () => void;
}) {
  const providers = useFilmWatchProviders(film?.id ?? "", {
    enabled: Boolean(film?.id),
  });
  const service = firstServiceName(providers.data?.categories ?? []);
  const meta = film
    ? filmDetailLine(
        {
          year: film.year,
          genres: film.genres ?? [],
          runtime: film.runtime,
        },
        service,
      )
    : "";
  const eyebrow = source === "services" || source === "watchlist" ? EYEBROW[source] : null;

  return (
    <section className="relative -mt-[52px] min-h-[70svh]">
      {film ? (
        <Link
          href={`/watchlist/${film.id}`}
          aria-label={film.title}
          data-testid="home-feature-link"
          className="absolute inset-0 z-[1] rounded-none outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-cb-text"
        >
          <span className="sr-only">{film.title}</span>
        </Link>
      ) : null}
      <div
        className="pointer-events-none absolute inset-0 bg-cb-surface bg-cover bg-center"
        style={film?.backdrop_url ? { backgroundImage: `url(${film.backdrop_url})` } : undefined}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-cb-bg via-cb-bg/75 to-cb-bg/20" />
      <div className="pointer-events-none relative z-10 flex min-h-[70svh] w-full max-w-lg flex-col justify-end px-4 pb-4 pt-[68px]">
        {!film ? (
          <div className="h-40 animate-pulse rounded-cb bg-cb-surface/40" />
        ) : (
          <>
            <ArrivalRise slot="title" className="space-y-2">
              {eyebrow ? <p className="font-ui text-cb-caption text-cb-text">{eyebrow}</p> : null}
              <h1 id="home-feature-title" className="font-display text-cb-display text-cb-text">
                {film.title}
              </h1>
              {meta ? (
                <p className="font-mono text-cb-meta normal-case tracking-normal text-cb-text">
                  {meta}
                </p>
              ) : null}
              {film.synopsis ? (
                <p className="line-clamp-2 max-w-prose font-ui text-cb-body text-cb-text">
                  {film.synopsis}
                </p>
              ) : null}
            </ArrivalRise>
            <ArrivalRise className="pointer-events-auto relative z-10 mt-5">
              <div className="grid grid-cols-2 items-stretch gap-3">
                <Button
                  asChild
                  variant="cta"
                  className="h-auto min-h-14 w-full whitespace-normal px-3 py-3 text-center leading-tight"
                >
                  <Link href="/recommend">Get a pick for tonight</Link>
                </Button>
                <Button
                  type="button"
                  variant="teal"
                  className="h-auto min-h-14 w-full whitespace-normal px-3 py-3 text-center leading-tight"
                  onClick={onSurprise}
                  disabled={poolEmpty}
                >
                  Surprise me
                </Button>
              </div>
            </ArrivalRise>
          </>
        )}
      </div>
    </section>
  );
}
