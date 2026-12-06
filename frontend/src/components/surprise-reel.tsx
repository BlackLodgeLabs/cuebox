"use client";

import { useEffect, useRef, useState } from "react";
import { FilmStripShuffle } from "@/components/film-strip-shuffle";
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
  const arrangedRef = useRef<ReturnType<typeof buildSurpriseReel> | null>(null);
  if (!arrangedRef.current) {
    arrangedRef.current = buildSurpriseReel({
      pool: frames,
      winnerFilmId: winnerId,
      viewportWidthPx,
    });
  }
  const arranged = arrangedRef.current;
  const [visual, setVisual] = useState(() => stepSurprise(0, arranged.landingOffsetPx));

  useEffect(() => {
    if (reduced) {
      onDoneRef.current();
      return;
    }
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
  }, [arranged.landingOffsetPx, reduced]);

  if (reduced) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-center bg-cb-bg px-4"
      data-testid="surprise-reel"
      data-spin-ms={SURPRISE_SPIN_MS}
      role="status"
      aria-live="polite"
      aria-label="Surprise me"
    >
      <p className="mb-4 text-center font-mono text-cb-meta uppercase tracking-[0.06em] text-cb-muted">
        Surprise me
      </p>
      <FilmStripShuffle
        frames={arranged.frames}
        offsetPx={visual.offsetPx}
        landingIndex={arranged.landingIndex}
        highlightOpacity={visual.highlightOpacity}
        phase={visual.phase}
      />
    </div>
  );
}
