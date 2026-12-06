import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HistoryTicket } from "@/components/history-ticket";
import type { HistoryCard } from "@/types/api";

function card(overrides: Partial<HistoryCard> = {}): HistoryCard {
  return {
    session_id: "session-1",
    winner_film_id: "film-1",
    winner_title: "Bring Her Back",
    winner_year: 2025,
    winner_poster_url: null,
    winner_watch_status: "active",
    history_status_tag: "runner_up_watched",
    preference_summary: "A sharp little horror.",
    created_at: "2026-11-14T20:00:00Z",
    ...overrides,
  };
}

describe("HistoryTicket status tag", () => {
  it("reserves a column so a long tag cannot cover the title", () => {
    render(<HistoryTicket item={card()} onOpen={() => undefined} onRemove={() => undefined} />);

    const tag = screen.getByText("Runner-up watched");
    expect(tag).toHaveAttribute("data-tone", "amber");
    expect(tag.className).toContain("text-cb-accent");
    expect(tag.className).not.toContain("absolute");
    expect(tag.className).toContain("self-start");
    const title = screen.getByText("Bring Her Back");
    expect(title.className).toContain("min-w-0");
    expect(title.className).not.toContain("pr-16");
    expect(title.compareDocumentPosition(tag) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("paints Watched teal and Unwatched neutral", () => {
    const { rerender } = render(
      <HistoryTicket
        item={card({ history_status_tag: "watched", winner_title: "The Witch" })}
        onOpen={() => undefined}
        onRemove={() => undefined}
      />,
    );
    expect(screen.getByText("Watched").className).toContain("text-cb-teal");

    rerender(
      <HistoryTicket
        item={card({ history_status_tag: null, winner_watch_status: "active", winner_title: "Lamb" })}
        onOpen={() => undefined}
        onRemove={() => undefined}
      />,
    );
    expect(screen.getByText("Unwatched").className).toContain("text-cb-muted");
    expect(screen.getByText("Unwatched").className).not.toContain("text-cb-teal");
    expect(screen.getByText("Unwatched").className).not.toContain("text-cb-accent");
  });
});
