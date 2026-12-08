"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EditFilmMatchDialog } from "@/components/edit-film-match-dialog";
import { FilmPoster } from "@/components/film-poster";
import { Icon } from "@/components/icon";
import { TasteTickChart } from "@/components/taste-tick-chart";
import { WatchReviewDialog, watchToDialogProps } from "@/components/watch-review-dialog";
import { WhereToWatchSection } from "@/components/where-to-watch-section";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFilmTrailer, useSimilarFilms } from "@/hooks/use-films";
import { CommunityScoreChip } from "@/components/community-score";
import { closeToThisFilms, closeToThisSynopsis } from "@/lib/close-to-this";
import { communityScores } from "@/lib/community-scores";
import { resolveFilmBack } from "@/lib/film-back";
import { filmMetaLine, runtimeLabel } from "@/lib/programme-format";
import { useInAppBackTarget } from "@/lib/use-in-app-back";
import { youtubeNocookieEmbed } from "@/lib/youtube";
import { cn } from "@/lib/utils";
import type {
  FilmDetail,
  FilmMetadataBlock,
  FilmStatus,
  FilmWatch,
  WatchlistTab,
} from "@/types/api";

interface FilmDetailViewProps {
  film: FilmDetail;
  autoOpenEditMatch?: boolean;
  watchlistTab?: WatchlistTab;
  onStatusTransition?: (status: FilmStatus) => void;
  onRemove?: () => void;
  isStatusPending?: boolean;
  /** False on the lighter not-on-watchlist page, which has no Close to this. */
  onWatchlist?: boolean;
  /**
   * Replaces the action buttons inside the shipped 74px bar.
   * Only the status-bar test page sets this. Remove with STATUS_BAR_TEST.
   */
  actionBar?: ReactNode;
}

const LETTERBOXD_UNKNOWN_DATE = "1984-09-28";
const SYNOPSIS_PREVIEW = 180;
const METADATA_WRITER_LIMIT = 8;
const METADATA_CAST_LIMIT = 5;
const METADATA_STUDIO_LIMIT = 3;

function trimmed(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

function metadataFacts(metadata: FilmMetadataBlock): { label: string; value: string }[] {
  const writers = (metadata.writers ?? [])
    .map((name) => name.trim())
    .filter(Boolean)
    .slice(0, METADATA_WRITER_LIMIT);
  const castNames = (metadata.cast ?? [])
    .map((member) => member.name.trim())
    .filter(Boolean)
    .slice(0, METADATA_CAST_LIMIT);
  const studios = (metadata.studios ?? [])
    .map((name) => name.trim())
    .filter(Boolean)
    .slice(0, METADATA_STUDIO_LIMIT);
  const facts: { label: string; value: string }[] = [];
  const director = trimmed(metadata.director);
  if (director) facts.push({ label: "Director", value: director });
  if (writers.length === 1) facts.push({ label: "Writer", value: writers[0] });
  if (writers.length > 1) facts.push({ label: "Writers", value: writers.join(", ") });
  if (castNames.length) facts.push({ label: "Main cast", value: castNames.join(", ") });
  if (studios.length) facts.push({ label: "Studio", value: studios.join(", ") });
  const originalTitle = trimmed(metadata.original_title);
  if (originalTitle) facts.push({ label: "Original title", value: originalTitle });
  const language = trimmed(metadata.original_language);
  if (language) facts.push({ label: "Language", value: language.toUpperCase() });
  const country = trimmed(metadata.country);
  if (country) facts.push({ label: "Country", value: country });
  return facts;
}

function statusKicker(status: FilmStatus): string {
  if (status === "watched" || status === "pending_watch_review") return "Watched";
  if (status === "archived") return "Archived";
  return "On your watchlist";
}

function heroMeta(film: FilmDetail): string {
  const metadata = film.metadata;
  return filmMetaLine([
    film.year ? String(film.year) : null,
    metadata?.genres.find((genre) => genre.trim())?.trim() ?? null,
    runtimeLabel(metadata?.runtime),
    metadata?.director,
  ]);
}

function formatWatchDate(watch: FilmWatch): string {
  if (
    !watch.watched_at ||
    (watch.source === "letterboxd_import" && watch.watched_at === LETTERBOXD_UNKNOWN_DATE)
  ) {
    return "Date unknown";
  }
  const [year, month, day] = watch.watched_at.split("-").map(Number);
  if (!year || !month || !day) return "Date unknown";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function DetailSection({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="px-4 pt-5">
      <p className="font-mono text-cb-meta uppercase text-cb-muted">{kicker}</p>
      <h2 className="mt-1 font-display text-cb-section leading-none">{title}</h2>
      <span aria-hidden className="mt-1.5 block h-0.5 w-7 bg-cb-text" />
      <div className="mt-3">{children}</div>
    </section>
  );
}

function AmberStars({ score }: { score: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${score} out of 5`}>
      {Array.from({ length: 5 }, (_, index) => {
        const filled = score >= index + 1;
        const half = !filled && score >= index + 0.5;
        return (
          <span key={index} className="relative inline-flex text-cb-divider">
            <Icon name="star" size={16} />
            {(filled || half) && (
              <span className={cn("absolute inset-0 overflow-hidden text-cb-accent", half && "w-1/2")}>
                <Icon name="star" filled size={16} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

function Synopsis({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const clipped = text.length > SYNOPSIS_PREVIEW;
  const head = clipped ? text.slice(0, SYNOPSIS_PREVIEW).replace(/\s+\S*$/, "") : text;
  const tail = clipped ? text.slice(head.length).trimStart() : "";

  return (
    <div>
      <p className="font-ui text-cb-body leading-[22px] text-cb-text">
        {head}
        {clipped && !open ? "…" : ""}
      </p>
      {clipped && (
        <Reveal open={open}>
          <p className="font-ui text-cb-body leading-[22px] text-cb-text">{tail}</p>
        </Reveal>
      )}
      {clipped && !open && (
        <button
          type="button"
          className="mt-2 font-ui text-cb-ui font-medium text-cb-text"
          onClick={() => setOpen(true)}
        >
          More
        </button>
      )}
    </div>
  );
}

export function FilmDetailView({
  film,
  autoOpenEditMatch = false,
  onStatusTransition,
  onRemove,
  isStatusPending = false,
  onWatchlist = true,
  actionBar,
}: FilmDetailViewProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [watchSheetOpen, setWatchSheetOpen] = useState(false);
  const [tab, setTab] = useState("overview");
  const [compact, setCompact] = useState(false);
  const titleSentinelRef = useRef<HTMLDivElement>(null);
  const [review, setReview] = useState<
    { mode: "create" } | { mode: "edit"; watch: FilmWatch } | null
  >(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const previousPath = useInAppBackTarget(pathname);
  const back = resolveFilmBack({
    previousPath,
    fromParam: searchParams.get("from"),
  });

  const watches = film.watches ?? [];
  const loggedWatches = watches.filter((watch) => !watch.is_pending);
  const metadata = film.metadata;
  const facts = metadata ? metadataFacts(metadata) : [];
  const semantic = film.semantic_profile;
  const isEnriching = film.enrichment_status === "enriching";
  const trailer = useFilmTrailer(film.id);
  const trailerEmbed =
    trailer.isLoading || trailer.isError ? null : youtubeNocookieEmbed(trailer.data?.url);
  const similar = useSimilarFilms(film.id, { enabled: onWatchlist });
  const neighbours = closeToThisFilms(similar.data, onWatchlist);
  const scores = communityScores(metadata);
  const hasWatch = loggedWatches.length > 0 || film.status === "watched";
  const watchedLabel = hasWatch ? "Watched" : "Watched?";

  useEffect(() => {
    if (autoOpenEditMatch) setEditOpen(true);
  }, [autoOpenEditMatch, film.id]);

  useEffect(() => {
    const node = titleSentinelRef.current;
    const header = document.querySelector("[data-testid='film-sticky-header']");
    if (!node || !header || typeof IntersectionObserver === "undefined") return;

    let observer: IntersectionObserver | null = null;
    const observe = () => {
      observer?.disconnect();
      const measured = header.getBoundingClientRect().height;
      const top = measured > 0 ? Math.round(measured) : 48;
      observer = new IntersectionObserver(
        ([entry]) => {
          setCompact(entry ? !entry.isIntersecting : false);
        },
        { rootMargin: `-${top}px 0px 0px 0px`, threshold: 0 },
      );
      observer.observe(node);
    };
    observe();
    const resize =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(observe);
    resize?.observe(header);
    return () => {
      observer?.disconnect();
      resize?.disconnect();
    };
  }, []);

  const enrichmentPending = !metadata && !semantic;
  const blankWatch =
    loggedWatches.length > 0 &&
    loggedWatches.every(
      (watch) => formatWatchDate(watch) === "Date unknown" && watch.score == null,
    );

  function openLoggedWatch() {
    if (watchedLabel === "Watched?" || blankWatch) {
      logAnotherWatch();
      return;
    }
    setTab("you");
  }

  function logAnotherWatch() {
    setReview({ mode: "create" });
  }

  const metaLine = heroMeta(film);
  const tasteScores = semantic
    ? {
        pacing: semantic.pacing,
        complexity: semantic.complexity,
        energy: semantic.energy,
        obscurity: semantic.obscurity,
      }
    : null;
  const showTaste =
    tasteScores != null &&
    (tasteScores.pacing != null ||
      tasteScores.complexity != null ||
      tasteScores.energy != null ||
      tasteScores.obscurity != null);

  return (
    <div className="pb-4">
      <div
        data-testid="film-sticky-header"
        className={cn(
          "sticky top-0 z-30 pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+var(--status-test-offset,0px))]",
          compact ? "border-b border-cb-divider bg-cb-bg" : "bg-transparent",
        )}
      >
        <div className="flex h-12 items-center gap-1 px-1">
          {back.mode === "history" ? (
            <button
              type="button"
              aria-label={`Back to ${back.label}`}
              onClick={() => router.back()}
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center text-cb-text",
                !compact && "rounded-cb bg-black/45",
              )}
            >
              <Icon name="arrow_back" size={22} />
            </button>
          ) : (
            <Link
              href={back.href}
              aria-label={`Back to ${back.label}`}
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center text-cb-text",
                !compact && "rounded-cb bg-black/45",
              )}
            >
              <Icon name="arrow_back" size={22} />
            </Link>
          )}
          <p
            aria-hidden={compact ? undefined : true}
            className={cn(
              "min-w-0 flex-1 truncate pr-3 font-display text-cb-card leading-none",
              compact ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            {film.title}
          </p>
        </div>
      </div>

      <div className="relative -mt-[calc(48px+var(--safe-top,env(safe-area-inset-top,0px))+var(--status-test-offset,0px))] h-[448px] overflow-hidden bg-cb-surface">
        {metadata?.backdrop_url && (
          <Image
            src={metadata.backdrop_url}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_38%]"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(11,11,11,0.35) 0%, rgba(11,11,11,0.12) 32%, rgba(11,11,11,0.88) 78%, #0B0B0B 100%)",
          }}
        />
        <div className="absolute inset-x-4 bottom-4">
          <div ref={titleSentinelRef} className="h-px w-full" aria-hidden />
          <p
            className={cn(
              "font-mono text-cb-meta uppercase tracking-[0.06em]",
              statusKicker(film.status) === "Watched" ? "text-cb-teal" : "text-cb-muted",
            )}
          >
            {statusKicker(film.status)}
          </p>
          <h1
            aria-hidden={compact ? true : undefined}
            className="mt-1.5 font-display text-cb-display leading-none tracking-[-0.02em]"
          >
            {film.title}
          </h1>
          {metaLine && (
            <p className="mt-2 font-mono text-[12px] leading-4 text-cb-muted">{metaLine}</p>
          )}
          {isEnriching && (
            <p className="mt-2 font-ui text-cb-caption text-cb-muted">Updating metadata…</p>
          )}
        </div>
      </div>

      {scores.length > 0 ? (
        <div className="flex items-center gap-4 px-4 py-2.5" data-testid="community-scores">
          {scores.map((score) => (
            <CommunityScoreChip key={score.source} score={score} />
          ))}
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList
          className={cn(
            "sticky top-[calc(48px+var(--safe-top,env(safe-area-inset-top,0px))+var(--status-test-offset,0px))] z-20 flex h-11 w-full items-stretch justify-start gap-0 rounded-none border-b border-cb-divider bg-cb-bg p-0",
          )}
        >
          {["Overview", "Watch", "You"].map((name) => (
            <TabsTrigger
              key={name}
              value={name.toLowerCase()}
              className="relative h-11 flex-1 rounded-none border-0 bg-transparent px-3 font-ui text-cb-ui text-cb-muted shadow-none data-[state=active]:border-0 data-[state=active]:bg-transparent data-[state=active]:text-cb-teal data-[state=active]:shadow-none after:absolute after:inset-x-3 after:bottom-[-1px] after:h-0.5 after:rounded-sm after:bg-transparent data-[state=active]:after:bg-cb-teal"
            >
              {name}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-0 focus-visible:ring-0">
          {metadata?.synopsis && (
            <DetailSection kicker="Story" title="Synopsis">
              <Synopsis text={metadata.synopsis} />
            </DetailSection>
          )}
          {trailerEmbed ? (
            <div className="px-4 pt-5">
              <div className="aspect-video overflow-hidden rounded-cb bg-cb-surface">
                <iframe
                  src={trailerEmbed}
                  title={`${film.title} trailer`}
                  loading="lazy"
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
            </div>
          ) : null}
          {facts.length > 0 && (
            <div data-testid="overview-metadata">
              <DetailSection kicker="Details" title="Metadata">
                <dl className="space-y-3">
                  {facts.map((fact) => (
                    <div key={fact.label}>
                      <dt className="font-mono text-cb-meta uppercase text-cb-muted">{fact.label}</dt>
                      <dd className="line-clamp-3 break-words font-ui text-cb-body">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </DetailSection>
            </div>
          )}
          {showTaste && tasteScores && (
            <DetailSection kicker="Taste profile" title="How it feels">
              {semantic?.semantic_summary && (
                <p className="mb-4 font-ui text-cb-body text-cb-muted">{semantic.semantic_summary}</p>
              )}
              <TasteTickChart scores={tasteScores} />
            </DetailSection>
          )}
          {enrichmentPending && (
            <p className="px-4 pt-5 font-ui text-cb-body text-cb-muted">
              Enrichment data is not available yet for this film.
            </p>
          )}
        </TabsContent>

        <TabsContent value="watch" className="mt-0 focus-visible:ring-0">
          <div className="px-4 pt-5">
            <WhereToWatchSection
              filmId={film.id}
              hasTmdbId={metadata?.tmdb_id != null}
              onEditMatch={() => setEditOpen(true)}
              showTitle={false}
            />
          </div>
        </TabsContent>

        <TabsContent value="you" className="mt-0 focus-visible:ring-0">
          <DetailSection kicker="Your review" title="Watch history">
            <div className="space-y-3">
              {film.status === "pending_watch_review" && (
                <div className="rounded-cb-lg border border-cb-divider p-4">
                  <p className="font-ui text-cb-body text-cb-muted">
                    This film is waiting for a watch diary entry.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    className="mt-3 min-h-11"
                    onClick={() => setReview({ mode: "create" })}
                  >
                    Complete review
                  </Button>
                </div>
              )}
              {loggedWatches.map((watch) => {
                const when = formatWatchDate(watch);
                return (
                  <article
                    key={watch.id}
                    className="rounded-cb-lg border border-cb-divider bg-cb-surface p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-ui text-cb-ui">{when}</p>
                      <button
                        type="button"
                        aria-label={`Edit watch, ${when}`}
                        className="flex h-11 w-11 items-center justify-center text-cb-muted"
                        onClick={() => setReview({ mode: "edit", watch })}
                      >
                        <Icon name="edit" size={18} />
                      </button>
                    </div>
                    {watch.score == null ? (
                      <p className="mt-2 font-ui text-cb-caption text-cb-muted">Unrated</p>
                    ) : (
                      <div className="mt-2">
                        <AmberStars score={watch.score} />
                      </div>
                    )}
                    {watch.notes && (
                      <p className="mt-2 font-ui text-cb-body text-cb-text">{watch.notes}</p>
                    )}
                  </article>
                );
              })}
              <button
                type="button"
                className="font-ui text-cb-ui font-medium text-cb-text"
                onClick={logAnotherWatch}
              >
                Log another watch
              </button>
            </div>
          </DetailSection>

          {neighbours.length > 0 && (
            <DetailSection kicker="If you liked this" title="Close to this on your watchlist">
              <ul className="space-y-4">
                {neighbours.map((neighbour) => {
                  const synopsis = closeToThisSynopsis(neighbour);
                  return (
                    <li key={neighbour.id}>
                      <Link
                        href={`/watchlist/${neighbour.id}`}
                        className="flex items-start gap-3 rounded-cb outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-cb-bg"
                      >
                        <span
                          data-testid="close-to-poster"
                          className="relative block h-24 w-16 shrink-0 overflow-hidden rounded-cb-sm"
                        >
                          <FilmPoster src={neighbour.poster_url} alt="" size="fill" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-cb-card leading-none">
                            {neighbour.title}
                          </span>
                          <span className="mt-1 block font-mono text-[12px] text-cb-muted">
                            {filmMetaLine([
                              neighbour.year ? String(neighbour.year) : null,
                              runtimeLabel(neighbour.runtime),
                            ])}
                          </span>
                          {synopsis ? (
                            <span className="mt-1 block font-ui text-cb-caption leading-[18px] text-cb-muted">
                              {synopsis}
                            </span>
                          ) : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </DetailSection>
          )}
        </TabsContent>
      </Tabs>

      <div
        data-testid="film-action-bar"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-cb-divider bg-cb-bg pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="mx-auto flex h-[74px] max-w-7xl items-center p-2">
          {actionBar ?? (
            <>
              <BarButton label="Watch" tone="primary" pressable onClick={() => setWatchSheetOpen(true)}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cb-accent text-cb-ink shadow-glow motion-reduce:shadow-none">
                  <Icon name="tv" size={22} />
                </span>
              </BarButton>
              <BarButton
                label={watchedLabel}
                tone={watchedLabel === "Watched" ? "active" : "idle"}
                onClick={openLoggedWatch}
              >
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                    watchedLabel === "Watched"
                      ? "bg-cb-teal text-cb-ink"
                      : "border-2 border-cb-teal bg-transparent text-cb-teal",
                  )}
                >
                  <Icon name="visibility" size={22} />
                </span>
              </BarButton>
              {metadata?.imdb_id ? (
                <a
                  href={`https://www.imdb.com/title/${metadata.imdb_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 px-1"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6C700]">
                    <img
                      src="/logos/imdb-glyph-black.svg"
                      alt="IMDb"
                      width={26}
                      height={11}
                      className="h-auto w-[26px]"
                    />
                  </span>
                  <span aria-hidden="true" className="font-ui text-cb-tab text-cb-text">
                    IMDb
                  </span>
                </a>
              ) : null}
              <BarButton label="More" tone="idle" onClick={() => setMoreOpen(true)}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cb-text/10 text-cb-text">
                  <Icon name="more_vert" size={22} />
                </span>
              </BarButton>
            </>
          )}
        </div>
      </div>

      <Sheet open={watchSheetOpen} onOpenChange={setWatchSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Where to watch</SheetTitle>
          </SheetHeader>
          <WhereToWatchSection
            filmId={film.id}
            hasTmdbId={metadata?.tmdb_id != null}
            onEditMatch={() => {
              setWatchSheetOpen(false);
              setEditOpen(true);
            }}
            showTitle={false}
          />
        </SheetContent>
      </Sheet>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom">
          <SheetHeader className="sr-only">
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col" data-testid="film-more-menu">
            <SheetAction
              icon="delete"
              label="Remove from watchlist"
              danger
              disabled={isStatusPending}
              onClick={() => {
                setMoreOpen(false);
                onRemove?.();
              }}
            />
            <SheetAction
              icon="archive"
              label="Archive film"
              disabled={isStatusPending}
              onClick={() => {
                setMoreOpen(false);
                onStatusTransition?.("archived");
              }}
            />
            <SheetAction
              icon="tune"
              label="Edit TMDB match"
              onClick={() => {
                setMoreOpen(false);
                setEditOpen(true);
              }}
            />
            {metadata?.tmdb_id != null && (
              <a
                href={`https://www.themoviedb.org/movie/${metadata.tmdb_id}`}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center gap-3 font-ui text-cb-ui text-cb-text"
              >
                <Icon name="open_in_new" size={18} />
                Open in TMDB
              </a>
            )}
            <a
              href={film.letterboxd_uri}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center gap-3 font-ui text-cb-ui text-cb-text"
            >
              <Icon name="open_in_new" size={18} />
              Open in Letterboxd
            </a>
          </div>
        </SheetContent>
      </Sheet>

      <EditFilmMatchDialog film={film} open={editOpen} onOpenChange={setEditOpen} />

      {review && (
        <WatchReviewDialog
          filmId={film.id}
          filmTitle={film.title}
          year={film.year}
          genre={film.metadata?.genres.find((genre) => genre.trim())?.trim() ?? null}
          open
          mode={review.mode}
          onOpenChange={(open) => {
            if (!open) setReview(null);
          }}
          {...(review.mode === "edit" ? watchToDialogProps(review.watch) : {})}
        />
      )}
    </div>
  );
}

function BarButton({
  label,
  onClick,
  tone = "idle",
  pressable = false,
  children,
}: {
  label: string;
  onClick: () => void;
  /** Primary is the amber Watch action. Active is a logged watch. Idle matches the others. */
  tone?: "primary" | "active" | "idle";
  pressable?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 px-1",
        pressable && "cb-press",
      )}
    >
      {children}
      <span
        className={cn(
          "font-ui text-cb-tab",
          tone === "primary" && "text-cb-accent",
          tone === "active" && "text-cb-teal",
          tone === "idle" && "text-cb-text",
        )}
      >
        {label}
      </span>
    </button>
  );
}

function SheetAction({
  icon,
  label,
  onClick,
  danger = false,
  disabled = false,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex min-h-11 items-center gap-3 text-left font-ui text-cb-ui disabled:opacity-50",
        danger ? "text-cb-danger" : "text-cb-text",
      )}
    >
      <Icon name={icon} size={18} className={danger ? "text-cb-danger" : undefined} />
      {label}
    </button>
  );
}
