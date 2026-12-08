import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FilmDetailView } from "@/components/film-detail-view";
import { noteInAppLocation, resetInAppTrail } from "@/lib/in-app-history";
import type { FilmDetail, FilmMetadataBlock, SimilarFilm } from "@/types/api";

const backMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: backMock, push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/watchlist/film-1",
  useSearchParams: () => new URLSearchParams(navigationSearch),
}));

let navigationSearch = "";

afterEach(() => {
  cleanup();
  backMock.mockReset();
  navigationSearch = "";
  resetInAppTrail();
});

const browse = vi.hoisted(() => ({
  trailerUrl: "https://www.youtube.com/watch?v=official" as string | null,
  trailerError: false,
  similar: [] as SimilarFilm[],
}));

vi.mock("next/image", () => ({
  default: (props: { alt: string }) => {
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={props.alt} />;
  },
}));

vi.mock("@/components/edit-film-match-dialog", () => ({
  EditFilmMatchDialog: () => null,
}));

vi.mock("@/components/where-to-watch-section", () => ({
  WhereToWatchSection: () => <div data-testid="where-to-watch">Where to Watch</div>,
}));

vi.mock("@/components/watch-review-dialog", () => ({
  WatchReviewDialog: ({
    open,
    mode,
    watchId,
  }: {
    open: boolean;
    mode: string;
    watchId?: string;
  }) =>
    open ? (
      <div
        role="dialog"
        aria-label="Review sheet"
        data-mode={mode}
        data-watch-id={watchId ?? ""}
      />
    ) : null,
  watchToDialogProps: (watch: { id: string }) => ({ watchId: watch.id }),
}));

vi.mock("@/hooks/use-films", () => ({
  useFilmTrailer: () => ({
    data: browse.trailerError
      ? undefined
      : browse.trailerUrl
        ? { url: browse.trailerUrl, name: "Trailer", site: "YouTube" }
        : { url: null },
    isLoading: false,
    isError: browse.trailerError,
  }),
  useSimilarFilms: () => ({
    data: browse.similar,
    isLoading: false,
    isError: false,
  }),
}));

const metadata: FilmMetadataBlock = {
  tmdb_id: 76203,
  imdb_id: "tt2024544",
  original_title: "12 Years a Slave",
  runtime: 134,
  synopsis: "In the antebellum United States…",
  genres: ["Drama", "History"],
  keywords: ["slavery"],
  original_language: "en",
  country: "US",
  director: "Steve McQueen",
  writers: ["John Ridley"],
  cast: [
    { name: "Chiwetel Ejiofor", character: "Solomon Northup" },
    { name: "Michael Fassbender", character: "Edwin Epps" },
    { name: "Lupita Nyong'o", character: "Patsey" },
    { name: "Sarah Paulson", character: "Mistress Epps" },
    { name: "Benedict Cumberbatch", character: "William Ford" },
  ],
  studios: ["Fox Searchlight Pictures", "Regency Enterprises"],
  tmdb_rating: 7.9,
  rotten_tomatoes_score: 95,
  letterboxd_rating: 4.2,
  poster_url: "https://image.tmdb.org/t/p/w500/poster.jpg",
  backdrop_url: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
  match_confidence: 1,
  metadata_source: "tmdb",
};

const readyFilm: FilmDetail = {
  id: "film-1",
  title: "12 Years a Slave",
  year: 2013,
  letterboxd_uri: "https://boxd.it/2D2e",
  status: "active",
  enrichment_status: "ready",
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
  metadata,
  semantic_profile: {
    subgenres: ["historical drama"],
    themes: ["freedom"],
    tones: ["somber"],
    visual_descriptors: [],
    emotional_outcomes: [],
    viewing_contexts: [],
    complexity: 8,
    pacing: 5,
    energy: 4,
    obscurity: 2,
    semantic_summary: "A harrowing true story.",
    semantic_version: "1",
    generated_by_model: "test",
    generated_at: "2024-01-01T00:00:00Z",
  },
  watches: [],
};

const emptyFilm: FilmDetail = {
  ...readyFilm,
  enrichment_status: "pending",
  metadata: null,
  semantic_profile: null,
};

const OFFICIAL_SYNOPSIS =
  "In 1630, a Puritan family settles in New England. Isolation, grief, and suspicion of witchcraft pull them apart, and the forest at the edge of the farm will not stay empty. The official overview keeps going long enough that a narrow phone row used to squash the poster into a strip.";

function neighbour(
  status: SimilarFilm["status"],
  title: string,
  synopsis: string | null = OFFICIAL_SYNOPSIS,
): SimilarFilm {
  return {
    id: title,
    title,
    year: 2015,
    letterboxd_uri: "https://boxd.it/x",
    status,
    enrichment_status: "ready",
    poster_url: "https://image.tmdb.org/t/p/w500/witch.jpg",
    director: null,
    runtime: 92,
    genres: ["Horror"],
    backdrop_url: null,
    synopsis,
    latest_score: null,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    semantic_line:
      "Murder Mystery 2 follows married couple Nick and Audrey as the film blends humor with mystery.",
  };
}

describe("FilmDetailView", () => {
  afterEach(() => {
    browse.trailerUrl = "https://www.youtube.com/watch?v=official";
    browse.trailerError = false;
    browse.similar = [];
  });

  it("uses a backdrop hero, a 40px title, and a mono meta line", () => {
    render(<FilmDetailView film={readyFilm} />);

    expect(screen.getByRole("heading", { level: 1, name: "12 Years a Slave" })).toHaveClass(
      "text-cb-display",
    );
    expect(screen.queryByRole("heading", { name: /12 Years a Slave \(2013\)/ })).not.toBeInTheDocument();
    expect(screen.getByText("2013 · Drama · 134m · Steve McQueen")).toBeInTheDocument();
    expect(screen.getByText("On your watchlist")).toHaveClass("uppercase", "text-cb-muted");
  });

  it("does not use the poster as the hero when the backdrop is missing", () => {
    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          metadata: { ...metadata, backdrop_url: null },
        }}
      />,
    );

    expect(screen.queryByText("NO POSTER")).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "" })).not.toBeInTheDocument();
  });

  it("shows TMDB and Rotten Tomatoes percentages and no Letterboxd score", () => {
    render(<FilmDetailView film={readyFilm} />);

    const scores = screen.getByTestId("community-scores");
    expect(within(scores).getByText("79%")).toBeInTheDocument();
    expect(within(scores).getByText("95%")).toBeInTheDocument();
    expect(within(scores).queryByText(/letterboxd/i)).not.toBeInTheDocument();
    expect(within(scores).queryByText("4.2")).not.toBeInTheDocument();
    expect(within(scores).queryByText("84%")).not.toBeInTheDocument();
    expect(screen.getByLabelText("TMDB 79 percent")).toBeInTheDocument();
    expect(screen.getByLabelText("Rotten Tomatoes 95 percent")).toBeInTheDocument();
    const tmdbLogo = within(scores).getByAltText("TMDB");
    expect(tmdbLogo).toHaveAttribute("src", "/logos/tmdb-primary-full.svg");
    expect(tmdbLogo.className).toContain("h-[27px]");
    expect(tmdbLogo.parentElement?.className).toContain("h-9");
    const rtLogo = within(scores).getByAltText("Rotten Tomatoes");
    expect(rtLogo.className).toContain("h-9");
    expect(rtLogo).toHaveAttribute("src", "/logos/rt.svg");
    expect(within(scores).queryByText("TMDB")).not.toBeInTheDocument();
    expect(within(scores).queryByText("RT")).not.toBeInTheDocument();
  });

  it("hides Rotten Tomatoes when OMDb has no score", () => {
    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          metadata: { ...metadata, rotten_tomatoes_score: null, letterboxd_rating: 3.8 },
        }}
      />,
    );

    const scores = screen.getByTestId("community-scores");
    expect(within(scores).getByText("79%")).toBeInTheDocument();
    expect(within(scores).queryByAltText("Rotten Tomatoes")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/letterboxd/i)).not.toBeInTheDocument();
  });

  it.each([
    {
      name: "explicit watchlistTab wins",
      film: { ...readyFilm, status: "watched" as const },
      watchlistTab: "archived" as const,
      href: "/watchlist?tab=archived",
    },
    {
      name: "active status → /watchlist",
      film: { ...readyFilm, status: "active" as const },
      watchlistTab: undefined,
      href: "/watchlist",
    },
    {
      name: "watched status → watched tab",
      film: { ...readyFilm, status: "watched" as const },
      watchlistTab: undefined,
      href: "/watchlist?tab=watched",
    },
    {
      name: "pending_watch_review → watched tab",
      film: { ...readyFilm, status: "pending_watch_review" as const },
      watchlistTab: undefined,
      href: "/watchlist?tab=watched",
    },
    {
      name: "archived status → archived tab",
      film: { ...readyFilm, status: "archived" as const },
      watchlistTab: undefined,
      href: "/watchlist?tab=archived",
    },
  ])("deep link without history falls back to Home: $name", ({ film, watchlistTab }) => {
    render(<FilmDetailView film={film} watchlistTab={watchlistTab} />);
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/");
  });

  it("uses a from param when the film was opened without in-app history", () => {
    navigationSearch = "from=/history/night-1";
    render(<FilmDetailView film={readyFilm} />);
    expect(screen.getByRole("link", { name: "Back to History" })).toHaveAttribute(
      "href",
      "/history/night-1",
    );
  });

  it("goes back through in-app history and names the previous screen", async () => {
    noteInAppLocation("/recommend/results/session-1");
    const user = userEvent.setup();
    render(<FilmDetailView film={readyFilm} />);
    const back = screen.getByRole("button", { name: /Tonight.s programme/ });
    await user.click(back);
    expect(backMock).toHaveBeenCalledOnce();
  });

  it("puts Watch, Watched?, IMDb, and More on the bottom bar", () => {
    render(
      <FilmDetailView film={readyFilm} onStatusTransition={vi.fn()} />,
    );

    const bar = screen.getByTestId("film-action-bar");
    const names = within(bar).getAllByRole("button").map((node) => node.textContent);
    expect(names[0]).toContain("Watch");
    expect(names[1]).toContain("Watched?");
    expect(names.at(-1)).toContain("More");
    expect(within(bar).queryByRole("button", { name: "Trailer" })).not.toBeInTheDocument();
    const watch = within(bar).getByRole("button", { name: "Watch" });
    expect(watch.className).toContain("cb-press");
    expect(watch.querySelector(".shadow-glow")).not.toBeNull();
    expect(watch.querySelector(".bg-cb-accent")).not.toBeNull();
    expect(watch.querySelector(".text-cb-accent")).not.toBeNull();
    expect(within(bar).getByRole("button", { name: "More" }).querySelector(".text-cb-text")).not.toBeNull();
    const imdb = within(bar).getByRole("link", { name: "IMDb" });
    expect(imdb).toHaveAttribute("href", "https://www.imdb.com/title/tt2024544");
    expect(imdb).toHaveAttribute("target", "_blank");
    expect(imdb).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(bar.firstElementChild?.className).toContain("h-[74px]");
    expect(bar.firstElementChild?.className).toContain("items-center");
    expect(bar.firstElementChild?.className).toContain("p-2");
    for (const name of ["Watch", "Watched?", "More"]) {
      const circle = within(bar).getByRole("button", { name }).querySelector(".rounded-full");
      expect(circle?.className).toContain("h-10");
      expect(circle?.className).toContain("w-10");
    }
    const watchedCircle = within(bar).getByRole("button", { name: "Watched?" }).querySelector(".rounded-full");
    expect(watchedCircle?.className).toContain("border-2");
    expect(watchedCircle?.className).toContain("border-cb-teal");
    expect(watchedCircle?.className).toContain("text-cb-teal");
    expect(watchedCircle?.className).not.toContain("bg-cb-teal");
    const glyph = within(imdb).getByRole("img", { name: "IMDb" });
    expect(glyph).toHaveAttribute("src", "/logos/imdb-glyph-black.svg");
    expect(glyph.className).toContain("w-[26px]");
    expect(glyph.parentElement?.className).toContain("bg-[#F6C700]");
    expect(glyph.parentElement?.className).toContain("h-10");
    expect(within(bar).getByRole("button", { name: "Watch" }).querySelector(".text-cb-tab")).not.toBeNull();
    const frame = screen.getByTitle("12 Years a Slave trailer");
    expect(frame).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/official");
    expect(frame).toHaveAttribute("loading", "lazy");
  });

  it("hides the trailer and the IMDb link when the film has neither", () => {
    browse.trailerUrl = null;
    render(
      <FilmDetailView
        film={{ ...readyFilm, metadata: { ...metadata, imdb_id: null } }}
      />,
    );
    const bar = screen.getByTestId("film-action-bar");
    expect(within(bar).queryByRole("link", { name: "IMDb" })).not.toBeInTheDocument();
    expect(screen.queryByTitle(/trailer/i)).not.toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: "Watch" })).toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: "More" })).toBeInTheDocument();
  });

  it("hides the trailer when the provider request fails", () => {
    browse.trailerError = true;
    render(<FilmDetailView film={readyFilm} />);
    expect(screen.queryByTitle(/trailer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/provider/i)).not.toBeInTheDocument();
  });

  it("shows Where to watch on the Watch tab only", async () => {
    const user = userEvent.setup();
    render(<FilmDetailView film={readyFilm} />);
    expect(screen.queryByTestId("where-to-watch")).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Watch" }));
    expect(screen.getByTestId("where-to-watch")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Overview" }));
    expect(screen.queryByTestId("where-to-watch")).not.toBeInTheDocument();
  });

  it("keeps the sticky back control beside the title, not over it", () => {
    render(<FilmDetailView film={readyFilm} />);
    const header = screen.getByTestId("film-sticky-header");
    expect(header.className).toContain("sticky");
    expect(within(header).getByRole("link", { name: "Back to Home" })).toBeInTheDocument();
    const title = within(header).getByText("12 Years a Slave");
    expect(title.className).toContain("min-w-0");
    expect(title.className).toContain("truncate");
    expect(screen.getAllByRole("link", { name: "Back to Home" })).toHaveLength(1);
  });

  it("places the sticky header and tabs below a forced top safe area", () => {
    render(<FilmDetailView film={readyFilm} />);
    const header = screen.getByTestId("film-sticky-header");
    expect(header.className).toContain(
      "pt-[calc(var(--safe-top,env(safe-area-inset-top,0px))+var(--status-test-offset,0px))]",
    );
    expect(header.className).toContain("top-0");
    const row = header.firstElementChild as HTMLElement;
    expect(row.className).toContain("h-12");
    expect(header.nextElementSibling?.className).toContain(
      "-mt-[calc(48px+var(--safe-top,env(safe-area-inset-top,0px))+var(--status-test-offset,0px))]",
    );
    expect(screen.getByRole("tablist").className).toContain(
      "top-[calc(48px+var(--safe-top,env(safe-area-inset-top,0px))+var(--status-test-offset,0px))]",
    );
    expect(screen.getByTestId("film-action-bar").className).toContain(
      "pb-[env(safe-area-inset-bottom,0px)]",
    );
  });

  it("opens create from Watched? while a review is still pending", async () => {
    const user = userEvent.setup();
    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          status: "pending_watch_review",
          watches: [
            {
              id: "watch-pending",
              score: null,
              watched_at: null,
              notes: null,
              source: "manual",
              is_pending: true,
              created_at: "2024-01-01T00:00:00Z",
              updated_at: "2024-01-01T00:00:00Z",
            },
          ],
        }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Watched?" }));
    expect(screen.getByRole("dialog", { name: "Review sheet" })).toHaveAttribute(
      "data-mode",
      "create",
    );
  });

  it("says Watched once a watch is logged", () => {
    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          status: "watched",
          watches: [
            {
              id: "watch-1",
              score: 4,
              watched_at: "2026-11-02",
              notes: "Still thinking about it.",
              source: "manual",
              is_pending: false,
              created_at: "2024-01-01T00:00:00Z",
              updated_at: "2024-01-01T00:00:00Z",
            },
          ],
        }}
      />,
    );

    const watched = screen.getByRole("button", { name: "Watched" });
    expect(watched).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Watched?" })).not.toBeInTheDocument();
    const filled = watched.querySelector(".rounded-full");
    expect(filled?.className).toContain("bg-cb-teal");
    expect(filled?.className).toContain("text-cb-ink");
    expect(filled?.className).toContain("h-10");
    expect(watched.querySelector(".text-cb-tab")?.className).toContain("text-cb-teal");
  });

  it("opens create from Watched? and Log another watch, and edit from the pencil", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<FilmDetailView film={readyFilm} />);
    await user.click(screen.getByRole("button", { name: "Watched?" }));
    expect(screen.getByRole("dialog", { name: "Review sheet" })).toHaveAttribute(
      "data-mode",
      "create",
    );
    unmount();

    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          status: "watched",
          watches: [
            {
              id: "watch-9",
              score: 4,
              watched_at: "2026-11-02",
              notes: null,
              source: "manual",
              is_pending: false,
              created_at: "2024-01-01T00:00:00Z",
              updated_at: "2024-01-01T00:00:00Z",
            },
          ],
        }}
      />,
    );
    await user.click(screen.getByRole("tab", { name: "You" }));
    await user.click(screen.getByRole("button", { name: "Log another watch" }));
    expect(screen.getByRole("dialog", { name: "Review sheet" })).toHaveAttribute(
      "data-mode",
      "create",
    );

    await user.click(screen.getByRole("button", { name: "Edit watch, 2 Nov 2026" }));
    expect(screen.getByRole("dialog", { name: "Review sheet" })).toHaveAttribute(
      "data-mode",
      "edit",
    );
    expect(screen.getByRole("dialog", { name: "Review sheet" })).toHaveAttribute(
      "data-watch-id",
      "watch-9",
    );
  });

  it("archives and removes from the More sheet with no confirmation", async () => {
    const user = userEvent.setup();
    const onStatusTransition = vi.fn();
    const onRemove = vi.fn();
    render(
      <FilmDetailView
        film={readyFilm}
        onStatusTransition={onStatusTransition}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "More" }));
    const sheet = await screen.findByRole("dialog", { name: "More" });
    expect(sheet).toHaveAttribute("data-open-ms", "800");
    expect(sheet).toHaveAttribute("data-dismiss-px", "120");

    await user.click(within(sheet).getByRole("button", { name: "Archive film" }));
    expect(onStatusTransition).toHaveBeenCalledWith("archived");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "More" }));
    const reopened = await screen.findByRole("dialog", { name: "More" });
    await user.click(within(reopened).getByRole("button", { name: "Remove from watchlist" }));
    expect(onRemove).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("orders the More sheet and keeps Letterboxd there, not beside the scores", async () => {
    const user = userEvent.setup();
    render(<FilmDetailView film={readyFilm} />);
    expect(screen.queryByRole("link", { name: /open in letterboxd/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "More" }));
    const sheet = await screen.findByRole("dialog", { name: "More" });
    const menu = within(sheet).getByTestId("film-more-menu");
    const labels = Array.from(menu.querySelectorAll("button, a")).map((node) =>
      (node.textContent ?? "").replace(/^(delete|archive|tune|open_in_new)/, "").trim(),
    );
    expect(labels).toEqual([
      "Remove from watchlist",
      "Archive film",
      "Edit TMDB match",
      "Open in TMDB",
      "Open in Letterboxd",
    ]);
    expect(within(menu).getByRole("link", { name: /open in letterboxd/i })).toHaveAttribute(
      "href",
      "https://boxd.it/2D2e",
    );
    expect(within(menu).getByRole("link", { name: /open in tmdb/i })).toHaveAttribute(
      "href",
      "https://www.themoviedb.org/movie/76203",
    );
    expect(within(menu).queryByRole("link", { name: /open in imdb/i })).not.toBeInTheDocument();
    const remove = within(menu).getByRole("button", { name: "Remove from watchlist" });
    expect(remove.className).toContain("text-cb-danger");
    expect(remove.querySelector(".text-cb-danger")).not.toBeNull();
  });

  it("shows Close to this for unwatched watchlist films only", async () => {
    const user = userEvent.setup();
    browse.similar = [
      neighbour("active", "The Witch"),
      neighbour("watched", "Lamb"),
      neighbour("archived", "Midsommar"),
    ];
    render(<FilmDetailView film={readyFilm} />);
    await user.click(screen.getByRole("tab", { name: "You" }));

    expect(screen.getByRole("heading", { name: "Close to this on your watchlist" })).toBeInTheDocument();
    expect(screen.getByText("The Witch")).toBeInTheDocument();
    expect(screen.getByText("2015 · 92m")).toBeInTheDocument();
    expect(screen.getByText(OFFICIAL_SYNOPSIS)).toBeInTheDocument();
    expect(screen.queryByText(/blends humor with mystery/)).not.toBeInTheDocument();
    expect(screen.queryByText("Lamb")).not.toBeInTheDocument();
    expect(screen.queryByText("Midsommar")).not.toBeInTheDocument();

    const row = screen.getByRole("link", { name: /The Witch/ });
    expect(row).toHaveAttribute("href", "/watchlist/The Witch");
    expect(row.className).toContain("items-start");
    expect(row.className).toContain("focus-visible:ring-2");
    const poster = row.querySelector("[data-testid='close-to-poster']");
    expect(poster?.className).toContain("w-16");
    expect(poster?.className).toContain("h-24");
    expect(poster?.className).toContain("shrink-0");
    const copy = row.querySelector(".min-w-0");
    expect(copy?.className).toContain("flex-1");
    expect(screen.getByText(OFFICIAL_SYNOPSIS).className).not.toContain("line-clamp");
  });

  it("falls back to the generated line when a neighbour has no synopsis", async () => {
    const user = userEvent.setup();
    browse.similar = [neighbour("active", "The Witch", null)];
    render(<FilmDetailView film={readyFilm} />);
    await user.click(screen.getByRole("tab", { name: "You" }));

    expect(screen.getByText(/blends humor with mystery/)).toBeInTheDocument();
    expect(screen.queryByText(OFFICIAL_SYNOPSIS)).not.toBeInTheDocument();
  });

  it("hides the neighbour blurb when synopsis and generated line are blank", async () => {
    const user = userEvent.setup();
    browse.similar = [
      { ...neighbour("active", "The Witch", "   "), semantic_line: "  " },
    ];
    render(<FilmDetailView film={readyFilm} />);
    await user.click(screen.getByRole("tab", { name: "You" }));

    const row = screen.getByRole("link", { name: /The Witch/ });
    expect(row.querySelector(".text-cb-caption")).toBeNull();
  });

  it("omits Close to this when the film is not on the watchlist", async () => {
    const user = userEvent.setup();
    browse.similar = [neighbour("active", "The Witch")];
    render(<FilmDetailView film={readyFilm} onWatchlist={false} />);
    await user.click(screen.getByRole("tab", { name: "You" }));

    expect(screen.queryByText("Close to this on your watchlist")).not.toBeInTheDocument();
    expect(screen.queryByText("The Witch")).not.toBeInTheDocument();
  });

  it("degrades enrichment-empty without a broken empty card shell", async () => {
    const user = userEvent.setup();
    render(<FilmDetailView film={emptyFilm} />);

    expect(screen.getByText(/enrichment data is not available yet/i)).toBeInTheDocument();
    expect(screen.getByText("On your watchlist")).toBeInTheDocument();
    const emptyCopy = screen.getByText(/enrichment data is not available yet/i);
    expect(emptyCopy.closest("[class*='rounded']")).toBeNull();
    expect(screen.queryByRole("heading", { name: /^overview$/i })).not.toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /open in letterboxd/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "More" }));
    expect(
      within(await screen.findByRole("dialog", { name: "More" })).getByRole("link", {
        name: /open in letterboxd/i,
      }),
    ).toBeInTheDocument();
  });

  it("opens the log flow from Watched on a date-unknown unrated history card", async () => {
    const user = userEvent.setup();
    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          status: "watched",
          watches: [
            {
              id: "watch-blank",
              score: null,
              watched_at: "1984-09-28",
              notes: null,
              source: "letterboxd_import",
              is_pending: false,
              created_at: "2024-01-01T00:00:00Z",
              updated_at: "2024-01-01T00:00:00Z",
            },
          ],
        }}
      />,
    );

    await user.click(screen.getByRole("tab", { name: "You" }));
    expect(screen.getByText("Date unknown")).toBeInTheDocument();
    expect(screen.getByText("Unrated")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Watched" }));
    expect(screen.getByRole("dialog", { name: "Review sheet" })).toHaveAttribute(
      "data-mode",
      "create",
    );
  });

  it.each([
    ["pending_watch_review", "Watched"],
    ["watched", "Watched"],
    ["archived", "Archived"],
  ] as const)("maps status %s to kicker %s", (status, label) => {
    render(<FilmDetailView film={{ ...readyFilm, status }} />);
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
  });

  it("keeps the updating metadata hint while enriching", () => {
    render(
      <FilmDetailView film={{ ...readyFilm, enrichment_status: "enriching" }} />,
    );
    expect(screen.getByText("Updating metadata…")).toBeInTheDocument();
  });

  it("shows director, writer, main cast, and studio with the other metadata", () => {
    render(<FilmDetailView film={readyFilm} />);

    const block = screen.getByTestId("overview-metadata");
    expect(within(block).getByText("Director")).toBeInTheDocument();
    expect(within(block).getByText("Steve McQueen")).toBeInTheDocument();
    expect(within(block).getByText("Writer")).toBeInTheDocument();
    expect(within(block).getByText("John Ridley")).toBeInTheDocument();
    expect(within(block).queryByText("Writers")).not.toBeInTheDocument();
    expect(within(block).getByText("Main cast")).toBeInTheDocument();
    const cast = within(block).getByText(
      "Chiwetel Ejiofor, Michael Fassbender, Lupita Nyong'o, Sarah Paulson, Benedict Cumberbatch",
    );
    expect(cast).toHaveClass("line-clamp-3", "font-ui", "text-cb-body");
    expect(within(block).queryByText(/Solomon Northup/)).not.toBeInTheDocument();
    expect(within(block).getByText("Studio")).toBeInTheDocument();
    expect(within(block).queryByText("Studios")).not.toBeInTheDocument();
    expect(
      within(block).getByText("Fox Searchlight Pictures, Regency Enterprises"),
    ).toBeInTheDocument();
    expect(within(block).getByText("Original title")).toBeInTheDocument();
    expect(within(block).getByText("Language")).toBeInTheDocument();
    expect(within(block).getByText("EN")).toBeInTheDocument();
    expect(within(block).getByText("Country")).toBeInTheDocument();
    expect(within(block).getByText("US")).toBeInTheDocument();
    expect(within(block).getByText("Metadata")).toHaveClass("font-display", "text-cb-section");
    expect(within(block).getByText("Details")).toHaveClass(
      "font-mono",
      "text-cb-meta",
      "uppercase",
      "text-cb-muted",
    );
  });

  it("pluralises writers and hides empty metadata rows", () => {
    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          metadata: {
            ...metadata,
            director: "  ",
            writers: ["John Ridley", "Craig Borten", "Melisa Wallack"],
            cast: [
              ...metadata.cast,
              { name: "Paul Dano", character: "Tibeats" },
            ],
            studios: ["Fox Searchlight Pictures"],
            original_title: "",
            country: null,
          },
        }}
      />,
    );

    const block = screen.getByTestId("overview-metadata");
    expect(within(block).queryByText("Director")).not.toBeInTheDocument();
    expect(within(block).getByText("Writers")).toBeInTheDocument();
    expect(
      within(block).getByText("John Ridley, Craig Borten, Melisa Wallack"),
    ).toBeInTheDocument();
    expect(within(block).queryByText("Writer")).not.toBeInTheDocument();
    expect(within(block).queryByText("Paul Dano")).not.toBeInTheDocument();
    expect(within(block).getByText("Studio")).toBeInTheDocument();
    expect(within(block).getByText("Fox Searchlight Pictures")).toBeInTheDocument();
    expect(within(block).queryByText("Original title")).not.toBeInTheDocument();
    expect(within(block).queryByText("Country")).not.toBeInTheDocument();
    expect(within(block).getByText("Language")).toBeInTheDocument();
  });

  it("hides the metadata block when every row is empty", () => {
    render(
      <FilmDetailView
        film={{
          ...readyFilm,
          metadata: {
            ...metadata,
            director: null,
            writers: [],
            cast: [{ name: "  ", character: "Nobody" }],
            studios: [],
            original_title: null,
            original_language: null,
            country: null,
          },
        }}
      />,
    );

    expect(screen.queryByTestId("overview-metadata")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Metadata" })).not.toBeInTheDocument();
    expect(screen.getByText("In the antebellum United States…")).toBeInTheDocument();
  });
});
