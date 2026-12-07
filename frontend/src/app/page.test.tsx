import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { SurpriseHandoffProvider } from "@/components/surprise-handoff";
import { createQueryWrapper } from "@/test/query-wrapper";

const { useHomeFeatureMock, useHomeActiveFilmsMock, useFilmWatchProvidersMock, pushMock, prefetchMock, reducedMotion } =
  vi.hoisted(() => ({
    useHomeFeatureMock: vi.fn(),
    useHomeActiveFilmsMock: vi.fn(),
    useFilmWatchProvidersMock: vi.fn(),
    pushMock: vi.fn(),
    prefetchMock: vi.fn(),
    reducedMotion: { current: true },
  }));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    className,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    className?: string;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: pushMock, prefetch: prefetchMock }),
}));

vi.mock("@/hooks/use-reduced-motion", () => ({
  useReducedMotion: () => reducedMotion.current,
}));

vi.mock("@/hooks/use-films", () => ({
  useHomeFeature: () => useHomeFeatureMock(),
  useHomeActiveFilms: () => useHomeActiveFilmsMock(),
}));

vi.mock("@/hooks/use-watch-providers", () => ({
  useFilmWatchProviders: (...args: unknown[]) => useFilmWatchProvidersMock(...args),
}));

vi.mock("@/lib/today-feature", async () => {
  const actual = await vi.importActual<typeof import("@/lib/today-feature")>(
    "@/lib/today-feature",
  );
  return {
    ...actual,
    ukCalendarDate: () => "2026-11-27",
  };
});

const lamb = {
  id: "lamb",
  title: "Lamb",
  year: 2021,
  genres: ["Drama"],
  runtime: 106,
  tones: ["quiet"],
  emotional_outcomes: ["grief"],
  synopsis: "A childless couple adopt something that isn't quite a lamb.",
  backdrop_url: "https://image.tmdb.org/t/p/w1280/lamb.jpg",
  poster_url: null,
  status: "active",
};

const wicker = {
  id: "wicker",
  title: "The Wicker Man",
  year: 1973,
  genres: ["Folk horror"],
  runtime: 88,
  tones: ["ritual"],
  emotional_outcomes: ["unease"],
  synopsis: "A devout policeman lands on a Hebridean island where May Day comes with a sacrifice.",
  backdrop_url: "https://image.tmdb.org/t/p/w1280/wicker.jpg",
  poster_url: "https://image.tmdb.org/t/p/w500/wicker.jpg",
  status: "active",
};

function renderHome() {
  const { Wrapper } = createQueryWrapper();
  return render(
    <Wrapper>
      <SurpriseHandoffProvider>
        <HomePage />
      </SurpriseHandoffProvider>
    </Wrapper>,
  );
}

describe("Home", () => {
  afterEach(() => {
    cleanup();
    useHomeFeatureMock.mockReset();
    useHomeActiveFilmsMock.mockReset();
    useFilmWatchProvidersMock.mockReset();
    pushMock.mockReset();
    prefetchMock.mockReset();
    reducedMotion.current = true;
    document.body.style.pointerEvents = "";
    vi.restoreAllMocks();
  });

  function readyCatalogue() {
    useHomeActiveFilmsMock.mockReturnValue({
      data: { films: [wicker, lamb], total: 2 },
      isLoading: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    });
    useHomeFeatureMock.mockReturnValue({
      data: {
        uk_date: "2026-11-27",
        source: "services",
        film: lamb,
        now_playing: [lamb, wicker],
      },
      isLoading: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    });
    useFilmWatchProvidersMock.mockReturnValue({
      data: {
        categories: [
          {
            type: "flatrate",
            label: "Stream",
            providers: [
              {
                provider_id: 9,
                provider_name: "Prime Video",
                logo_url: null,
                display_priority: 1,
              },
            ],
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  }

  it("shows Now Playing, a clickable hero, and the two night actions side by side", () => {
    readyCatalogue();
    renderHome();

    expect(screen.getByRole("heading", { name: "Lamb" })).toBeInTheDocument();
    expect(screen.getByText("Now Playing · from your watchlist and services")).toBeInTheDocument();
    expect(screen.getByTestId("home-feature-link")).toHaveAttribute("href", "/watchlist/lamb");
    expect(screen.getByTestId("home-feature-link").className).toMatch(/focus-visible:outline/);
    expect(screen.getByText("2021 · Drama · 106m · Prime Video")).toBeInTheDocument();
    expect(
      screen.getByText("A childless couple adopt something that isn't quite a lamb."),
    ).toBeInTheDocument();
    const pick = screen.getByRole("link", { name: "Get a pick for tonight" });
    const surprise = screen.getByRole("button", { name: "Surprise me" });
    expect(pick).toHaveAttribute("href", "/recommend");
    expect(pick.className).toContain("bg-cb-accent");
    expect(pick.className).toContain("shadow-cta-glow");
    expect(surprise.className).toContain("bg-cb-teal");
    expect(surprise.className).toContain("shadow-teal-glow");
    expect(pick.parentElement?.className).toContain("grid-cols-2");
    expect(screen.queryByRole("button", { name: "Where to watch" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "See all" }).map((link) => link.getAttribute("href"))).toEqual([
      "/watchlist?genres=Horror,Folk%20horror",
      "/watchlist?genres=Drama",
      "/watchlist?runtime=le_90",
    ]);
    expect(screen.queryByRole("heading", { name: "What do you want to watch?" })).not.toBeInTheDocument();
    expect(screen.queryByText(/System status/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+ films/i)).not.toBeInTheDocument();
  });

  it("uses the old feature copy when nothing is on a service", () => {
    readyCatalogue();
    useHomeFeatureMock.mockReturnValue({
      data: {
        uk_date: "2026-11-27",
        source: "watchlist",
        film: wicker,
        now_playing: [],
      },
      isLoading: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    });
    renderHome();
    expect(screen.getByText("Today's feature · from your watchlist")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "The Wicker Man" })).toBeInTheDocument();
  });

  it("crossfades a reduced-motion surprise and keeps the cover up through navigation", async () => {
    const user = userEvent.setup();
    vi.spyOn(Math, "random").mockReturnValue(0);
    let coveredAtPush = false;
    pushMock.mockImplementation(() => {
      coveredAtPush = Boolean(document.querySelector("[data-testid='surprise-reduced-crossfade']"));
    });
    readyCatalogue();
    renderHome();

    await user.click(screen.getByRole("button", { name: "Surprise me" }));

    expect(prefetchMock).toHaveBeenCalledWith("/watchlist/lamb");
    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("surprise-reduced-crossfade")).toHaveAttribute(
      "data-reduced-crossfade-ms",
      "300",
    );
    expect(screen.queryByTestId("surprise-reel")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/watchlist/lamb");
    });
    expect(coveredAtPush).toBe(true);
    expect(screen.getByTestId("surprise-reduced-crossfade")).toHaveAttribute("data-cover", "holding");
  });

  it("offers import when the active watchlist is empty", () => {
    useHomeActiveFilmsMock.mockReturnValue({
      data: { films: [], total: 0 },
      isLoading: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    });
    useHomeFeatureMock.mockReturnValue({
      data: { uk_date: "2026-11-27", source: "empty", film: null, now_playing: [] },
      isLoading: false,
      isError: false,
      isSuccess: true,
      refetch: vi.fn(),
    });
    useFilmWatchProvidersMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    renderHome();

    expect(screen.getByRole("heading", { name: "Nothing on your watchlist yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Import watchlist" })).toHaveAttribute("href", "/import");
    expect(screen.queryByRole("button", { name: "Where to watch" })).not.toBeInTheDocument();
    expect(screen.queryByText(/System status/i)).not.toBeInTheDocument();
  });

  it("shows an error when the watchlist cannot be loaded", () => {
    useHomeActiveFilmsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      isSuccess: false,
      refetch: vi.fn(),
    });
    useHomeFeatureMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      isSuccess: false,
      refetch: vi.fn(),
    });

    renderHome();

    expect(screen.getByText(/Could not reach the API/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
