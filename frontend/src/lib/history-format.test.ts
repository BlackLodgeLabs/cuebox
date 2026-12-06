import { describe, expect, it } from "vitest";
import { historyTagTone, historyWatchMark } from "@/lib/history-format";

describe("history status colours", () => {
  it("paints Watched teal, runner-up watched amber, and leaves Unwatched neutral", () => {
    expect(historyTagTone("watched", "active")).toBe("teal");
    expect(historyTagTone(null, "watched")).toBe("teal");
    expect(historyTagTone("runner_up_watched", "active")).toBe("amber");
    expect(historyTagTone("unwatched", "active")).toBe("neutral");
    expect(historyTagTone(null, "active")).toBe("neutral");
    expect(historyTagTone(null, "archived")).toBe("neutral");

    expect(historyWatchMark("watched", null)).toEqual({ label: "Watched", tone: "teal" });
    expect(historyWatchMark("runner_up_watched", "active")).toEqual({
      label: "Runner-up watched",
      tone: "amber",
    });
    expect(historyWatchMark(null, "active")).toEqual({ label: "Unwatched", tone: "neutral" });
  });
});
