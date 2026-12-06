/**
 * Surprise me uses the recommendation reel (420px/s cruise, the same
 * wind-down ease and amber highlight) and stops after about 7.2 seconds.
 * Spin and deceleration are the original 1s + 2s, scaled together so the
 * extra time is travel, not a pause. The amber flash stays the cue timings.
 * It does not open a programme or write a History night.
 */

import {
  SHUFFLE_FRAME_CENTER_PX,
  SHUFFLE_FRAME_STRIDE_PX,
  SHUFFLE_MOTION,
  fisherYates,
  highlightOpacityAt,
  shuffleSlowEase,
  type ShuffleFrame,
  type ShufflePhase,
} from "@/lib/recommendation-shuffle";

/** Unscaled cruise. The live cruise and wind-down are both 2.2× this shape. */
const SURPRISE_BASE_CRUISE_MS = 1000;

export const SURPRISE_MOTION = {
  cruisePxPerSec: SHUFFLE_MOTION.cruisePxPerSec,
  // 2.2× the original 1s cruise and 2s wind-down. The 0.6s amber flash
  // stays put, so the reel is 7.2s and Find my pick is unchanged.
  minCruiseMs: 2200,
  slowMs: 4400,
  highlightRiseMs: SHUFFLE_MOTION.highlightRiseMs,
  highlightHoldMs: SHUFFLE_MOTION.highlightHoldMs,
  highlightFadeMs: SHUFFLE_MOTION.highlightFadeMs,
} as const;

const SURPRISE_DURATION_SCALE = SURPRISE_MOTION.minCruiseMs / SURPRISE_BASE_CRUISE_MS;

export const SURPRISE_SPIN_MS =
  SURPRISE_MOTION.minCruiseMs +
  SURPRISE_MOTION.slowMs +
  SURPRISE_MOTION.highlightRiseMs +
  SURPRISE_MOTION.highlightHoldMs +
  SURPRISE_MOTION.highlightFadeMs;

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
  // Land on the same frame the 1s cruise would, then scale that offset with
  // the longer spin so the wind-down covers 2.2× the distance in 2.2× the time.
  const baseCruiseEnd =
    SURPRISE_MOTION.cruisePxPerSec * (SURPRISE_BASE_CRUISE_MS / 1000);
  let baseIndex = Math.ceil(
    (baseCruiseEnd + viewport / 2 - SHUFFLE_FRAME_CENTER_PX) / SHUFFLE_FRAME_STRIDE_PX,
  );
  if (baseIndex < 2) baseIndex = 2;
  const baseLanding =
    baseIndex * SHUFFLE_FRAME_STRIDE_PX + SHUFFLE_FRAME_CENTER_PX - viewport / 2;
  const targetLanding = baseLanding * SURPRISE_DURATION_SCALE;
  let index = Math.round(
    (targetLanding - SHUFFLE_FRAME_CENTER_PX + viewport / 2) / SHUFFLE_FRAME_STRIDE_PX,
  );
  if (index < baseIndex) index = baseIndex;
  const cruiseEnd =
    SURPRISE_MOTION.cruisePxPerSec * (SURPRISE_MOTION.minCruiseMs / 1000);
  while (
    index * SHUFFLE_FRAME_STRIDE_PX + SHUFFLE_FRAME_CENTER_PX - viewport / 2 <
    cruiseEnd
  ) {
    index += 1;
  }
  const frames: ShuffleFrame[] = [];
  for (let cell = 0; cell <= index + 2; cell += 1) {
    frames.push(cell === index ? winner : cycle[cell % cycle.length]!);
  }
  const landingOffsetPx =
    index * SHUFFLE_FRAME_STRIDE_PX + SHUFFLE_FRAME_CENTER_PX - viewport / 2;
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
  const highlightMs =
    SURPRISE_MOTION.highlightRiseMs +
    SURPRISE_MOTION.highlightHoldMs +
    SURPRISE_MOTION.highlightFadeMs;
  if (elapsed < SURPRISE_MOTION.minCruiseMs) {
    return {
      phase: "cruise",
      offsetPx: SURPRISE_MOTION.cruisePxPerSec * (elapsed / 1000),
      highlightOpacity: 0,
    };
  }
  if (elapsed < SURPRISE_MOTION.minCruiseMs + SURPRISE_MOTION.slowMs) {
    const progress = (elapsed - SURPRISE_MOTION.minCruiseMs) / SURPRISE_MOTION.slowMs;
    return {
      phase: "slow",
      offsetPx: cruiseEnd + (landingOffsetPx - cruiseEnd) * shuffleSlowEase(progress),
      highlightOpacity: 0,
    };
  }
  const afterLand = elapsed - SURPRISE_MOTION.minCruiseMs - SURPRISE_MOTION.slowMs;
  if (afterLand < highlightMs) {
    return {
      phase: "highlight",
      offsetPx: landingOffsetPx,
      highlightOpacity: highlightOpacityAt(afterLand),
    };
  }
  return { phase: "settled", offsetPx: landingOffsetPx, highlightOpacity: 0 };
}
