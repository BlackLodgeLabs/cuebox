"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FilmReelCaption, FilmStripShuffle } from "@/components/film-strip-shuffle";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  SURPRISE_SPIN_MS,
  buildSurpriseReel,
  stepSurprise,
} from "@/lib/surprise-spin";
import type { ShuffleFrame } from "@/lib/recommendation-shuffle";

export function SurpriseReel({
  frames,
  winnerId,
  viewportWidthPx,
  onDone,
}: {
  frames: ShuffleFrame[];
  winnerId: string;
  viewportWidthPx: number;
  onDone: () => void;
}) {
  const reduced = useReducedMotion();
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const stripRef = useRef<HTMLDivElement>(null);
  const arrangedRef = useRef<ReturnType<typeof buildSurpriseReel> | null>(null);
  const [arranged, setArranged] = useState<ReturnType<typeof buildSurpriseReel> | null>(null);
  const [visual, setVisual] = useState(() => stepSurprise(0, 0));

  useLayoutEffect(() => {
    if (arrangedRef.current) return;
    const measured = stripRef.current?.clientWidth ?? 0;
    const width = measured > 0 ? measured : viewportWidthPx;
    const next = buildSurpriseReel({
      pool: frames,
      winnerFilmId: winnerId,
      viewportWidthPx: width,
    });
    arrangedRef.current = next;
    setArranged(next);
    setVisual(stepSurprise(0, next.landingOffsetPx));
  }, [frames, viewportWidthPx, winnerId]);

  useEffect(() => {
    if (reduced) {
      onDoneRef.current();
      return;
    }
    if (!arranged) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const step = stepSurprise(now - start, arranged.landingOffsetPx);
      setVisual(step);
      if (step.phase === "settled") {
        onDoneRef.current();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [arranged, reduced]);

  if (reduced) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-cb-bg"
      data-testid="surprise-reel"
      data-spin-ms={SURPRISE_SPIN_MS}
      role="status"
      aria-live="polite"
      aria-label="Surprise me"
    >
      <FilmReelCaption title="Surprise me" subtitle="From your watchlist" />
      <div ref={stripRef} className="w-full max-w-[390px]" data-testid="reel-viewport">
        <FilmStripShuffle
          frames={arranged?.frames ?? frames}
          offsetPx={visual.offsetPx}
          landingIndex={arranged?.landingIndex ?? null}
          highlightOpacity={visual.highlightOpacity}
          phase={visual.phase}
        />
      </div>
    </div>
  );
}
