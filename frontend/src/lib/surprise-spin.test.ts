import { describe, expect, it } from "vitest";
import { SHUFFLE_MOTION } from "@/lib/recommendation-shuffle";
import {
  SURPRISE_MOTION,
  SURPRISE_SPIN_MS,
  buildSurpriseReel,
  pickSurprise,
  stepSurprise,
  surprisePool,
} from "@/lib/surprise-spin";

const nowPlaying = [
  { id: "alpha", title: "Alpha" },
  { id: "gamma", title: "Gamma" },
];
const unwatched = [
  { id: "alpha", title: "Alpha" },
  { id: "beta", title: "Beta" },
  { id: "gamma", title: "Gamma" },
];

describe("surprise pool", () => {
  it("spins the Now Playing pool when a film is on a service", () => {
    expect(surprisePool(nowPlaying, unwatched).map((film) => film.id)).toEqual([
      "alpha",
      "gamma",
    ]);
  });

  it("falls back to the whole unwatched watchlist when Now Playing is empty", () => {
    expect(surprisePool([], unwatched).map((film) => film.id)).toEqual([
      "alpha",
      "beta",
      "gamma",
    ]);
  });

  it("picks inside the pool", () => {
    expect(pickSurprise(nowPlaying, () => 0)?.id).toBe("alpha");
    expect(pickSurprise(nowPlaying, () => 0.99)?.id).toBe("gamma");
    expect(pickSurprise([], () => 0)).toBeNull();
  });
});

describe("surprise spin", () => {
  it("lasts about 7.2 seconds and lands on the chosen film", () => {
    expect(SURPRISE_SPIN_MS).toBe(7200);
    expect(SURPRISE_MOTION.minCruiseMs).toBe(2200);
    expect(SURPRISE_MOTION.slowMs).toBe(4400);
    expect(SURPRISE_MOTION.slowMs / 2000).toBe(SURPRISE_MOTION.minCruiseMs / 1000);
    // Find my pick keeps its own cruise, wind-down, and amber flash.
    expect(SHUFFLE_MOTION.minCruiseMs).toBe(2000);
    expect(SHUFFLE_MOTION.slowMs).toBe(2500);
    expect(SHUFFLE_MOTION.highlightRiseMs).toBe(80);
    expect(SHUFFLE_MOTION.highlightHoldMs).toBe(120);
    expect(SHUFFLE_MOTION.highlightFadeMs).toBe(400);
    expect(SURPRISE_MOTION.highlightHoldMs).toBe(SHUFFLE_MOTION.highlightHoldMs);

    const reel = buildSurpriseReel({
      pool: [
        { filmId: "alpha", backdropUrl: null },
        { filmId: "beta", backdropUrl: "https://img/beta.jpg" },
      ],
      winnerFilmId: "beta",
      viewportWidthPx: 390,
    });
    expect(reel.frames[reel.landingIndex]?.filmId).toBe("beta");
    const ordered = buildSurpriseReel({
      pool: [
        { filmId: "alpha", backdropUrl: null },
        { filmId: "beta", backdropUrl: null },
        { filmId: "gamma", backdropUrl: null },
        { filmId: "delta", backdropUrl: null },
      ],
      winnerFilmId: "delta",
      viewportWidthPx: 390,
      random: () => 0,
    });
    expect(ordered.frames[ordered.landingIndex]?.filmId).toBe("delta");
    expect(ordered.frames[0]?.filmId).toBe("beta");
    expect(ordered.frames[0]?.filmId).not.toBe("alpha");

    const early = stepSurprise(SURPRISE_SPIN_MS - 1, reel.landingOffsetPx);
    const done = stepSurprise(SURPRISE_SPIN_MS, reel.landingOffsetPx);
    expect(early.phase).not.toBe("settled");
    expect(done.phase).toBe("settled");
    expect(done.offsetPx).toBe(reel.landingOffsetPx);
    expect(stepSurprise(0, reel.landingOffsetPx).phase).toBe("cruise");

    const cruiseEnd = stepSurprise(SURPRISE_MOTION.minCruiseMs, reel.landingOffsetPx);
    const slowMid = stepSurprise(
      SURPRISE_MOTION.minCruiseMs + SURPRISE_MOTION.slowMs / 2,
      reel.landingOffsetPx,
    );
    expect(cruiseEnd.phase).toBe("slow");
    expect(slowMid.phase).toBe("slow");
    expect(slowMid.offsetPx).toBeGreaterThan(cruiseEnd.offsetPx + 40);
    expect(slowMid.offsetPx).toBeLessThan(reel.landingOffsetPx);
  });
});
