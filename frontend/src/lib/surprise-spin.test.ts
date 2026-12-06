import { describe, expect, it } from "vitest";
import {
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
  it("lasts between 3 and 4 seconds and lands on the chosen film", () => {
    expect(SURPRISE_SPIN_MS).toBeGreaterThanOrEqual(3000);
    expect(SURPRISE_SPIN_MS).toBeLessThanOrEqual(4000);

    const reel = buildSurpriseReel({
      pool: [
        { filmId: "alpha", backdropUrl: null },
        { filmId: "beta", backdropUrl: "https://img/beta.jpg" },
      ],
      winnerFilmId: "beta",
      viewportWidthPx: 390,
    });
    expect(reel.frames[reel.landingIndex]?.filmId).toBe("beta");

    const early = stepSurprise(SURPRISE_SPIN_MS - 1, reel.landingOffsetPx);
    const done = stepSurprise(SURPRISE_SPIN_MS, reel.landingOffsetPx);
    expect(early.phase).not.toBe("settled");
    expect(done.phase).toBe("settled");
    expect(done.offsetPx).toBe(reel.landingOffsetPx);
    expect(stepSurprise(0, reel.landingOffsetPx).phase).toBe("cruise");
  });
});
