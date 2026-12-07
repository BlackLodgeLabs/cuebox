/**
 * Surprise me shares the recommendation reel: 420px/s cruise, the same
 * amber highlight, and a centred landing. It cruises for most of a fixed
 * ~7.2s, then a single cubic ease-out covers the final 38% of the travel.
 * It does not open a programme or write a History night.
 */

import {
  SHUFFLE_MOTION,
  fisherYates,
  projectReel,
  reelLandingOffsetPx,
  type ShuffleFrame,
  type ShufflePhase,
} from "@/lib/recommendation-shuffle";

/** Travel before the highlight. 38% of it is the cubic ease-out. */
const SURPRISE_TRAVEL_MS = 6600;
const SURPRISE_EASE_FRACTION = 0.38;

export const SURPRISE_MOTION = {
  cruisePxPerSec: SHUFFLE_MOTION.cruisePxPerSec,
  minCruiseMs: Math.round(SURPRISE_TRAVEL_MS * (1 - SURPRISE_EASE_FRACTION)),
  slowMs: Math.round(SURPRISE_TRAVEL_MS * SURPRISE_EASE_FRACTION),
  /** Cubic ease-out. Quint would crawl longer at the stop. */
  slowPower: 3,
  highlightRiseMs: SHUFFLE_MOTION.highlightRiseMs,
  highlightHoldMs: SHUFFLE_MOTION.highlightHoldMs,
  highlightFadeMs: SHUFFLE_MOTION.highlightFadeMs,
  expandMs: 0,
} as const;

export const SURPRISE_SPIN_MS =
  SURPRISE_MOTION.minCruiseMs +
  SURPRISE_MOTION.slowMs +
  SURPRISE_MOTION.highlightRiseMs +
  SURPRISE_MOTION.highlightHoldMs +
  SURPRISE_MOTION.highlightFadeMs;

/** Distance a velocity-matched cubic ease covers in `slowMs`. */
function surpriseEaseDistancePx(): number {
  return (
    (SURPRISE_MOTION.cruisePxPerSec * (SURPRISE_MOTION.slowMs / 1000)) /
    SURPRISE_MOTION.slowPower
  );
}

export function surprisePool<T>(nowPlaying: readonly T[], unwatched: readonly T[]): T[] {
  return nowPlaying.length > 0 ? [...nowPlaying] : [...unwatched];
}

export function pickSurprise<T>(
  pool: readonly T[],
  random: () => number = Math.random,
): T | null {
  if (pool.length === 0) return null;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)));
  return pool[index] ?? null;
}

export function buildSurpriseReel(input: {
  pool: ShuffleFrame[];
  winnerFilmId: string;
  viewportWidthPx: number;
  random?: () => number;
}): { frames: ShuffleFrame[]; landingIndex: number; landingOffsetPx: number } {
  const pool = input.pool.filter((frame) => frame.filmId);
  const winner =
    pool.find((frame) => frame.filmId === input.winnerFilmId) ??
    pool[0] ?? { filmId: input.winnerFilmId || "unknown", backdropUrl: null };
  const others = fisherYates(
    pool.filter((frame) => frame.filmId !== winner.filmId),
    input.random ?? Math.random,
  );
  const cycle = others.length > 0 ? others : [winner];
  const viewport = Math.max(320, input.viewportWidthPx);
  const cruiseEnd =
    SURPRISE_MOTION.cruisePxPerSec * (SURPRISE_MOTION.minCruiseMs / 1000);
  const ideal = cruiseEnd + surpriseEaseDistancePx();
  let index = 0;
  while (reelLandingOffsetPx({ index, containerWidthPx: viewport }) <= cruiseEnd) {
    index += 1;
  }
  let bestGap = Math.abs(
    reelLandingOffsetPx({ index, containerWidthPx: viewport }) - ideal,
  );
  for (let candidate = index + 1; candidate <= index + 3; candidate += 1) {
    const gap = Math.abs(
      reelLandingOffsetPx({ index: candidate, containerWidthPx: viewport }) - ideal,
    );
    if (gap < bestGap) {
      index = candidate;
      bestGap = gap;
    }
  }
  const frames: ShuffleFrame[] = [];
  for (let cell = 0; cell <= index + 2; cell += 1) {
    frames.push(cell === index ? winner : cycle[cell % cycle.length]!);
  }
  const landingOffsetPx = reelLandingOffsetPx({ index, containerWidthPx: viewport });
  return { frames, landingIndex: index, landingOffsetPx };
}

export function stepSurprise(
  elapsedMs: number,
  landingOffsetPx: number,
): {
  phase: ShufflePhase;
  offsetPx: number;
  highlightOpacity: number;
} {
  const elapsed = Math.max(0, elapsedMs);
  const cruiseEnd = SURPRISE_MOTION.cruisePxPerSec * (SURPRISE_MOTION.minCruiseMs / 1000);
  if (elapsed < SURPRISE_MOTION.minCruiseMs) {
    return {
      phase: "cruise",
      offsetPx: SURPRISE_MOTION.cruisePxPerSec * (elapsed / 1000),
      highlightOpacity: 0,
    };
  }
  const projected = projectReel(
    SURPRISE_MOTION,
    elapsed - SURPRISE_MOTION.minCruiseMs,
    cruiseEnd,
    landingOffsetPx,
  );
  return {
    phase: projected.phase,
    offsetPx: projected.offsetPx,
    highlightOpacity: projected.highlightOpacity,
  };
}
