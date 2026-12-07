import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SurpriseHandoffProvider,
  useSurpriseHandoff,
} from "@/components/surprise-handoff";

const { pushMock, prefetchMock, pathname } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  prefetchMock: vi.fn(),
  pathname: { current: "/" },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useRouter: () => ({ push: pushMock, prefetch: prefetchMock }),
}));

vi.mock("@/lib/surprise-spin", async () => {
  const actual = await vi.importActual<typeof import("@/lib/surprise-spin")>(
    "@/lib/surprise-spin",
  );
  return {
    ...actual,
    stepSurprise: (elapsed: number) =>
      elapsed > 0
        ? { phase: "settled" as const, offsetPx: 20, highlightOpacity: 0 }
        : { phase: "highlight" as const, offsetPx: 10, highlightOpacity: 1 },
  };
});

function Go({ reduced }: { reduced: boolean }) {
  const { start } = useSurpriseHandoff();
  return (
    <button
      type="button"
      onClick={() =>
        start({
          filmId: "beta",
          frames: [
            { filmId: "alpha", backdropUrl: null },
            { filmId: "beta", backdropUrl: null },
          ],
          viewportWidthPx: 390,
          reduced,
        })
      }
    >
      Go
    </button>
  );
}

function renderGo(reduced: boolean) {
  return render(
    <SurpriseHandoffProvider>
      <Go reduced={reduced} />
    </SurpriseHandoffProvider>,
  );
}

describe("surprise handoff", () => {
  afterEach(() => {
    cleanup();
    pushMock.mockReset();
    prefetchMock.mockReset();
    pathname.current = "/";
  });

  it("keeps the reel overlay mounted until after navigation", async () => {
    const user = userEvent.setup();
    let coverAtPush: string | null = "missing";
    pushMock.mockImplementation(() => {
      coverAtPush =
        document.querySelector("[data-testid='surprise-cover']")?.getAttribute("data-cover") ??
        "missing";
    });
    renderGo(false);

    await user.click(screen.getByRole("button", { name: "Go" }));

    expect(prefetchMock).toHaveBeenCalledWith("/watchlist/beta");
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/watchlist/beta");
    });
    expect(coverAtPush).toBe("reel");
    expect(prefetchMock.mock.invocationCallOrder[0]).toBeLessThan(
      pushMock.mock.invocationCallOrder[0] ?? 0,
    );
    const cover = screen.getByTestId("surprise-cover");
    expect(cover).toHaveAttribute("data-cover", "holding");
    expect(cover.querySelector("[data-testid='surprise-reel']")).not.toBeNull();
  });

  it("fades the cover only after the film route has painted", async () => {
    const user = userEvent.setup();
    const view = renderGo(false);

    await user.click(screen.getByRole("button", { name: "Go" }));
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/watchlist/beta");
    });
    expect(screen.getByTestId("surprise-cover")).toHaveAttribute("data-cover", "holding");

    pathname.current = "/watchlist/beta";
    view.rerender(
      <SurpriseHandoffProvider>
        <Go reduced={false} />
      </SurpriseHandoffProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("surprise-cover")).toHaveAttribute("data-cover", "fading");
    });
    expect(screen.getByTestId("surprise-reel")).toBeInTheDocument();
  });

  it("keeps the reduced-motion cover mounted through navigation", async () => {
    const user = userEvent.setup();
    let coverAtPush = false;
    pushMock.mockImplementation(() => {
      coverAtPush = Boolean(document.querySelector("[data-testid='surprise-reduced-crossfade']"));
    });
    renderGo(true);

    await user.click(screen.getByRole("button", { name: "Go" }));

    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("surprise-reduced-crossfade")).toHaveAttribute(
      "data-reduced-crossfade-ms",
      "300",
    );
    expect(screen.queryByTestId("surprise-reel")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/watchlist/beta");
    });
    expect(coverAtPush).toBe(true);
    expect(screen.getByTestId("surprise-reduced-crossfade")).toHaveAttribute("data-cover", "holding");
  });
});
