import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WatchlistSortSheet } from "@/components/watchlist-sort-sheet";
import { defaultWatchlistSort, watchlistSortsFor } from "@/lib/watchlist-sort";

describe("WatchlistSortSheet", () => {
  afterEach(() => {
    cleanup();
    document.body.style.pointerEvents = "";
  });

  it("lists the five locked sorts and marks the current row with a teal check", () => {
    render(
      <WatchlistSortSheet
        open
        onOpenChange={vi.fn()}
        value={defaultWatchlistSort("active")}
        options={watchlistSortsFor("active")}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Sort by" })).toBeInTheDocument();
    const selected = screen.getByRole("option", { name: /Date added/ });
    expect(selected).toHaveAttribute("aria-selected", "true");
    expect(selected.className).not.toContain("text-cb-teal");
    expect(selected.querySelector(".text-cb-teal")).not.toBeNull();
    expect(selected).toHaveTextContent("Newest first");
    expect(selected).toHaveTextContent("Selected");

    expect(screen.getByRole("option", { name: /Title/ })).toHaveTextContent("A to Z");
    expect(screen.getByRole("option", { name: /^Year/ })).toHaveTextContent("Newest first");
    expect(screen.getByRole("option", { name: /Runtime/ })).toHaveTextContent("Shortest first");
    expect(screen.getByRole("option", { name: /Rating/ })).toHaveTextContent("Highest first");
    expect(screen.getByRole("option", { name: /Rating/ })).toHaveAttribute("aria-selected", "false");
    expect(screen.queryByRole("option", { name: /Date watched/ })).not.toBeInTheDocument();
  });

  it("offers Date watched, newest first, only when that row is in the options", () => {
    render(
      <WatchlistSortSheet
        open
        onOpenChange={vi.fn()}
        value={defaultWatchlistSort("watched")}
        options={watchlistSortsFor("watched")}
        onSelect={vi.fn()}
      />,
    );

    const selected = screen.getByRole("option", { name: /Date watched/ });
    expect(selected).toHaveAttribute("aria-selected", "true");
    expect(selected).toHaveTextContent("Newest first");
    expect(screen.getByRole("option", { name: /Date added/ })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(screen.getAllByRole("option")).toHaveLength(6);
  });

  it("chooses runtime, shortest first, and closes", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <WatchlistSortSheet
        open
        onOpenChange={onOpenChange}
        value={defaultWatchlistSort("active")}
        options={watchlistSortsFor("active")}
        onSelect={onSelect}
      />,
    );

    await user.click(screen.getByRole("option", { name: /Runtime/ }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ sort: "runtime", sortDir: "asc", label: "Runtime" }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
