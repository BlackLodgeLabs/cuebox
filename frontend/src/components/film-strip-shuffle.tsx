"use client";

import {
  SHUFFLE_FRAME_STRIDE_PX,
  SHUFFLE_FRAME_WINDOW_PX,
  SHUFFLE_MOTION,
  SHUFFLE_STRIP_HEIGHT_PX,
  type ShuffleFrame,
  type ShufflePhase,
} from "@/lib/recommendation-shuffle";

/** Same readout on Surprise me and Cueing your pick. */
export function FilmReelCaption({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <h1 className="font-display text-[32px] font-bold leading-9 tracking-[0.01em]">{title}</h1>
      <p className="mb-7 mt-2 font-mono text-xs tracking-[0.04em] text-cb-muted">{subtitle}</p>
    </>
  );
}

export function FilmStripShuffle({
  frames,
  offsetPx,
  landingIndex,
  highlightOpacity,
  phase,
}: {
  frames: ShuffleFrame[];
  offsetPx: number;
  landingIndex: number | null;
  highlightOpacity: number;
  phase: ShufflePhase;
}) {
  const count = Math.max(frames.length, 1);
  const rendered = Math.max(
    count,
    landingIndex != null ? landingIndex + 3 : 0,
    Math.ceil((offsetPx + 800) / SHUFFLE_FRAME_STRIDE_PX) + 2,
  );
  const cells = Array.from({ length: rendered }, (_, index) => frames[index % count]);

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ height: SHUFFLE_STRIP_HEIGHT_PX }}
      data-testid="film-strip"
      data-cruise-px-s={SHUFFLE_MOTION.cruisePxPerSec}
      data-phase={phase}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-[3] w-9"
        style={{ background: "linear-gradient(to right, #0B0B0B, rgba(11,11,11,0))" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 z-[3] w-9"
        style={{ background: "linear-gradient(to left, #0B0B0B, rgba(11,11,11,0))" }}
        aria-hidden
      />
      <div
        className="absolute left-0 top-0 flex h-full bg-[#141414]"
        style={{
          transform: `translate3d(${-offsetPx}px, 0, 0)`,
          boxShadow:
            "inset 0 1px 0 rgba(243,237,228,0.06), inset 0 -1px 0 rgba(0,0,0,0.4)",
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-4"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 4px 3px at 50% 50%, #0B0B0B 70%, transparent 74%)",
            backgroundSize: "14px 16px",
            backgroundRepeat: "repeat-x",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-4"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 4px 3px at 50% 50%, #0B0B0B 70%, transparent 74%)",
            backgroundSize: "14px 16px",
            backgroundRepeat: "repeat-x",
          }}
        />
        {cells.map((frame, index) => {
          const landing = index === landingIndex;
          return (
            <div
              key={`${frame.filmId}-${index}`}
              data-film-id={frame.filmId}
              data-landing={landing ? "true" : undefined}
              className="flex h-full shrink-0 items-center justify-center"
              style={{ width: SHUFFLE_FRAME_STRIDE_PX }}
            >
              <div
                className="relative overflow-hidden"
                style={{
                  width: SHUFFLE_FRAME_WINDOW_PX.width,
                  height: SHUFFLE_FRAME_WINDOW_PX.height,
                }}
              >
                {frame.backdropUrl ? (
                  <img
                    src={frame.backdropUrl}
                    alt=""
                    data-still=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div aria-hidden data-still="" className="h-full w-full bg-cb-surface" />
                )}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    opacity: landing ? highlightOpacity : 0,
                    boxShadow: SHUFFLE_MOTION.highlightShadow,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
