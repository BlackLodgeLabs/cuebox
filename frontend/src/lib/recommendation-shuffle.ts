/**
 * Film-strip shuffle from the Nov 2026 pack (README §6.2).
 * Cruise is a constant 420px/s. Wind-down uses 1-(1-u)^1.38 over 2.5s
 * so the opening speed matches the cruise. The winner is the next copy
 * at least one wind-down ahead; the cruise holds until that copy is
 * exactly one wind-down ahead, then the ease travels that distance.
 */

export const SHUFFLE_MOTION = {
  cruisePxPerSec: 420,
  minCruiseMs: 2000,
  slowMs: 2500,
  slowPower: 1.38,
  highlightRiseMs: 80,
  highlightHoldMs: 120,
  highlightFadeMs: 400,
  highlightOpacity: 0.95,
  highlightShadow: "0 0 18px rgba(224,122,40,0.45)",
  expandMs: 580,
  reducedCrossfadeMs: 300,
} as const;

/**
 * Cell geometry. Stride is the cell plus the gap. The centre used for
 * landing includes the strip's leading padding, so a cell's midpoint
 * lands on the container midpoint.
 */
export const REEL_CELL_WIDTH_PX = 214;
export const REEL_CELL_GAP_PX = 0;
export const REEL_STRIP_PADDING_PX = 0;

/** Cell width in the locked tester. The still is centred in the cell. */
export const SHUFFLE_FRAME_STRIDE_PX = REEL_CELL_WIDTH_PX + REEL_CELL_GAP_PX;
export const SHUFFLE_FRAME_CENTER_PX = REEL_STRIP_PADDING_PX + REEL_CELL_WIDTH_PX / 2;

/** Strip stays 196px. The still grows from 200×160 to fill the sprocket band. */
export const SHUFFLE_STRIP_HEIGHT_PX = 196;
/**
 * Option B's window was 200×160 (5:4). 164px is the band between the 16px
 * sprockets, and 205px keeps that 5:4 ratio. The cell stays 214px wide.
 */
export const SHUFFLE_FRAME_WINDOW_PX = { width: 205, height: 164 } as const;

/**
 * Scroll offset that puts cell `index` dead centre in the container.
 * `padding` is the strip's leading inset, `gap` the space between cells.
 */
export function reelLandingOffsetPx(input: {
  index: number;
  containerWidthPx: number;
  cellWidthPx?: number;
  gapPx?: number;
  paddingPx?: number;
}): number {
  const cellWidth = input.cellWidthPx ?? REEL_CELL_WIDTH_PX;
  const gap = input.gapPx ?? REEL_CELL_GAP_PX;
  const padding = input.paddingPx ?? REEL_STRIP_PADDING_PX;
  const center = padding + input.index * (cellWidth + gap) + cellWidth / 2;
  return center - input.containerWidthPx / 2;
}

export type ShuffleFrame = {
  filmId: string;
  backdropUrl: string | null;
};

export type ShufflePhase = "cruise" | "slow" | "highlight" | "expand" | "settled";

export type ShuffleState = {
  windDownStartMs: number | null;
  landingOffsetPx: number | null;
  landingIndex: number | null;
};

export function initialShuffleState(): ShuffleState {
  return { windDownStartMs: null, landingOffsetPx: null, landingIndex: null };
}

/**
 * Fisher–Yates. A new array, so the watchlist order is left alone.
 * `random` is [0, 1). Do not sort with `Math.random() - 0.5`.
 */
export function fisherYates<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const next = items.slice();
  for (let index = next.length - 1; index > 0; index -= 1) {
    const unit = Math.min(0.999999999999, Math.max(0, random()));
    const swap = Math.floor(unit * (index + 1));
    const current = next[index];
    next[index] = next[swap]!;
    next[swap] = current!;
  }
  return next;
}

export function shuffleSlowEase(progress: number): number {
  const u = Math.min(1, Math.max(0, progress));
  return 1 - (1 - u) ** SHUFFLE_MOTION.slowPower;
}

export function shuffleSlowDistancePx(): number {
  return (
    (SHUFFLE_MOTION.cruisePxPerSec * (SHUFFLE_MOTION.slowMs / 1000)) /
    SHUFFLE_MOTION.slowPower
  );
}

export function shuffleCruiseOffsetPx(elapsedMs: number): number {
  return SHUFFLE_MOTION.cruisePxPerSec * (Math.max(0, elapsedMs) / 1000);
}

export function highlightOpacityAt(msAfterLand: number): number {
  const rise = SHUFFLE_MOTION.highlightRiseMs;
  const hold = SHUFFLE_MOTION.highlightHoldMs;
  const fade = SHUFFLE_MOTION.highlightFadeMs;
  const peak = SHUFFLE_MOTION.highlightOpacity;
  if (msAfterLand <= 0) return 0;
  if (msAfterLand < rise) return peak * (msAfterLand / rise);
  if (msAfterLand < rise + hold) return peak;
  if (msAfterLand < rise + hold + fade) {
    const u = (msAfterLand - rise - hold) / fade;
    return peak * (1 - u);
  }
  return 0;
}

/**
 * Watchlist stills, with the winner included when it was not already there.
 * The cycle is shuffled once per reel so each spin is a different order.
 */
export function buildShuffleReel(
  watchlist: ShuffleFrame[],
  winner: ShuffleFrame,
  random: () => number = Math.random,
): ShuffleFrame[] {
  const frames: ShuffleFrame[] = [];
  const seen = new Set<string>();
  for (const frame of watchlist) {
    if (!frame.filmId || seen.has(frame.filmId)) continue;
    seen.add(frame.filmId);
    frames.push({ filmId: frame.filmId, backdropUrl: frame.backdropUrl });
  }
  if (winner.filmId && !seen.has(winner.filmId)) {
    frames.push({ filmId: winner.filmId, backdropUrl: winner.backdropUrl });
  }
  if (frames.length === 0) {
    frames.push({
      filmId: winner.filmId || "unknown",
      backdropUrl: winner.backdropUrl ?? null,
    });
  }
  return fisherYates(frames, random);
}

/** Shared ease-out. Power 3 is the tester's cubic; the wind-down uses 1.38. */
export function shuffleEaseOut(progress: number, power = 3): number {
  const u = Math.min(1, Math.max(0, progress));
  return 1 - (1 - u) ** power;
}

type ReelClock = {
  slowMs: number;
  slowPower: number;
  highlightRiseMs: number;
  highlightHoldMs: number;
  highlightFadeMs: number;
  expandMs: number;
};

/**
 * Shared landing sequence: ease, amber highlight, then the programme expand.
 * Surprise passes expandMs 0 and skips straight from the highlight to settled.
 */
export function projectReel(
  motion: ReelClock,
  sinceMs: number,
  startOffsetPx: number,
  landingOffsetPx: number,
): {
  phase: ShufflePhase;
  offsetPx: number;
  highlightOpacity: number;
  expandProgress: number;
} {
  const since = Math.max(0, sinceMs);
  const highlightMs = motion.highlightRiseMs + motion.highlightHoldMs + motion.highlightFadeMs;
  if (since < motion.slowMs) {
    const u = since / motion.slowMs;
    return {
      phase: "slow",
      offsetPx:
        startOffsetPx + (landingOffsetPx - startOffsetPx) * shuffleEaseOut(u, motion.slowPower),
      highlightOpacity: 0,
      expandProgress: 0,
    };
  }
  const afterLand = since - motion.slowMs;
  if (afterLand < highlightMs) {
    return {
      phase: "highlight",
      offsetPx: landingOffsetPx,
      highlightOpacity: highlightOpacityAt(afterLand),
      expandProgress: 0,
    };
  }
  const afterHighlight = afterLand - highlightMs;
  if (motion.expandMs > 0 && afterHighlight < motion.expandMs) {
    return {
      phase: "expand",
      offsetPx: landingOffsetPx,
      highlightOpacity: 0,
      expandProgress: afterHighlight / motion.expandMs,
    };
  }
  return {
    phase: "settled",
    offsetPx: landingOffsetPx,
    highlightOpacity: 0,
    expandProgress: motion.expandMs > 0 ? 1 : 0,
  };
}

/** Notes leave / strip fade-in from the locked tester (260ms). */
export const SHUFFLE_NOTES_LEAVE_MS = 260;

/**
 * Next copy of the winner at least one wind-down ahead.
 * The slow-down itself always travels exactly `shuffleSlowDistancePx()`,
 * so its opening speed matches the 420px/s cruise. Cruise continues until
 * that copy is exactly one wind-down ahead.
 */
export function chooseLandingOffsetPx(input: {
  cruiseOffsetPx: number;
  viewportWidthPx: number;
  frames: ShuffleFrame[];
  winnerFilmId: string;
}): { offsetPx: number; index: number } {
  const slow = shuffleSlowDistancePx();
  const count = Math.max(1, input.frames.length);
  const reach = input.cruiseOffsetPx + slow + input.viewportWidthPx;
  const maxIndex = count * 8 + Math.ceil(reach / SHUFFLE_FRAME_STRIDE_PX) + count;
  for (let index = 0; index < maxIndex; index += 1) {
    const frame = input.frames[index % count];
    if (!frame || frame.filmId !== input.winnerFilmId) continue;
    const offsetPx = reelLandingOffsetPx({
      index,
      containerWidthPx: input.viewportWidthPx,
    });
    if (offsetPx + 0.5 < input.cruiseOffsetPx + slow) continue;
    return { offsetPx, index };
  }
  return {
    offsetPx: input.cruiseOffsetPx + slow,
    index: 0,
  };
}

export function stepShuffle(
  prev: ShuffleState,
  input: {
    elapsedMs: number;
    responseReady: boolean;
    frames: ShuffleFrame[];
    winnerFilmId: string;
    viewportWidthPx: number;
  },
): {
  state: ShuffleState;
  phase: ShufflePhase;
  offsetPx: number;
  highlightOpacity: number;
  expandProgress: number;
  landingIndex: number | null;
} {
  let state = prev;
  if (
    state.windDownStartMs == null &&
    input.responseReady &&
    input.elapsedMs >= SHUFFLE_MOTION.minCruiseMs &&
    input.winnerFilmId
  ) {
    const cruiseNow = shuffleCruiseOffsetPx(input.elapsedMs);
    const landing = chooseLandingOffsetPx({
      cruiseOffsetPx: cruiseNow,
      viewportWidthPx: input.viewportWidthPx,
      frames: input.frames,
      winnerFilmId: input.winnerFilmId,
    });
    const startOffset = landing.offsetPx - shuffleSlowDistancePx();
    state = {
      windDownStartMs: (startOffset / SHUFFLE_MOTION.cruisePxPerSec) * 1000,
      landingOffsetPx: landing.offsetPx,
      landingIndex: landing.index,
    };
  }

  if (
    state.windDownStartMs == null ||
    state.landingOffsetPx == null ||
    input.elapsedMs < state.windDownStartMs
  ) {
    return {
      state,
      phase: "cruise",
      offsetPx: shuffleCruiseOffsetPx(input.elapsedMs),
      highlightOpacity: 0,
      expandProgress: 0,
      landingIndex: state.landingIndex,
    };
  }

  const since = input.elapsedMs - state.windDownStartMs;
  const startOffset = shuffleCruiseOffsetPx(state.windDownStartMs);
  const projected = projectReel(
    SHUFFLE_MOTION,
    since,
    startOffset,
    state.landingOffsetPx,
  );
  return {
    state,
    ...projected,
    landingIndex: state.landingIndex,
  };
}
