"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { SurpriseReel } from "@/components/surprise-reel";
import {
  SHUFFLE_MOTION,
  shuffleEaseOut,
  type ShuffleFrame,
} from "@/lib/recommendation-shuffle";
import {
  clearScreenFadeSuppression,
  suppressNextScreenFade,
} from "@/lib/recommend-handoff";

/**
 * Find my pick fades its strip over the first 240ms of the expand, once the
 * programme is already painted underneath. Surprise me uses that same fade
 * once the film route has painted.
 */
export const SURPRISE_HANDOFF_FADE_MS = 240;

export type SurpriseHandoffRequest = {
  filmId: string;
  frames: ShuffleFrame[];
  viewportWidthPx: number;
  reduced: boolean;
};

type CoverPhase = "reel" | "reduced" | "holding" | "fading";

type Job = SurpriseHandoffRequest & { phase: CoverPhase };

type SurpriseHandoffContextValue = {
  start: (request: SurpriseHandoffRequest) => void;
};

const SurpriseHandoffContext = createContext<SurpriseHandoffContextValue | null>(null);

export function useSurpriseHandoff(): SurpriseHandoffContextValue {
  const value = useContext(SurpriseHandoffContext);
  if (!value) {
    throw new Error("useSurpriseHandoff must be used within SurpriseHandoffProvider");
  }
  return value;
}

export function SurpriseHandoffProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [job, setJob] = useState<Job | null>(null);
  const [opacity, setOpacity] = useState(1);
  const jobRef = useRef<Job | null>(null);
  const navigatedRef = useRef(false);
  jobRef.current = job;

  const start = useCallback(
    (request: SurpriseHandoffRequest) => {
      if (jobRef.current) return;
      const path = `/watchlist/${request.filmId}`;
      if (typeof router.prefetch === "function") {
        router.prefetch(path);
      }
      navigatedRef.current = false;
      setOpacity(request.reduced ? 0 : 1);
      setJob({ ...request, phase: request.reduced ? "reduced" : "reel" });
    },
    [router],
  );

  const navigate = useCallback(() => {
    const current = jobRef.current;
    if (!current || navigatedRef.current) return;
    navigatedRef.current = true;
    const path = `/watchlist/${current.filmId}`;
    suppressNextScreenFade(path);
    router.push(path);
    setJob({ ...current, phase: "holding" });
  }, [router]);

  useEffect(() => {
    if (!job || job.phase !== "reduced") return;
    const startTime = performance.now();
    let raf = 0;
    const fade = (now: number) => {
      const u = Math.min(1, (now - startTime) / SHUFFLE_MOTION.reducedCrossfadeMs);
      setOpacity(shuffleEaseOut(u));
      if (u < 1) raf = requestAnimationFrame(fade);
    };
    raf = requestAnimationFrame(fade);
    const timer = window.setTimeout(navigate, SHUFFLE_MOTION.reducedCrossfadeMs);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [job, navigate]);

  useEffect(() => {
    if (!job || job.phase !== "holding") return;
    if (pathname !== `/watchlist/${job.filmId}`) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        setJob((current) => (current ? { ...current, phase: "fading" } : current));
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [job, pathname]);

  useEffect(() => {
    if (!job || job.phase !== "fading") return;
    clearScreenFadeSuppression();
    const fadeMs = job.reduced ? SHUFFLE_MOTION.reducedCrossfadeMs : SURPRISE_HANDOFF_FADE_MS;
    const startTime = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const u = Math.min(1, (now - startTime) / fadeMs);
      setOpacity(1 - shuffleEaseOut(u));
      if (u < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      navigatedRef.current = false;
      jobRef.current = null;
      setJob(null);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [job]);

  return (
    <SurpriseHandoffContext.Provider value={{ start }}>
      {children}
      {job ? (
        <div
          className="fixed inset-0 z-50"
          style={{ opacity, pointerEvents: job.phase === "fading" ? "none" : "auto" }}
          data-testid={job.reduced ? "surprise-reduced-crossfade" : "surprise-cover"}
          data-cover={job.phase}
          data-fade-ms={job.reduced ? SHUFFLE_MOTION.reducedCrossfadeMs : SURPRISE_HANDOFF_FADE_MS}
          data-reduced-crossfade-ms={job.reduced ? SHUFFLE_MOTION.reducedCrossfadeMs : undefined}
          data-film-id={job.filmId}
        >
          {job.reduced ? (
            <div className="h-full w-full bg-cb-bg" />
          ) : (
            <SurpriseReel
              frames={job.frames}
              winnerId={job.filmId}
              viewportWidthPx={job.viewportWidthPx}
              onLanded={navigate}
            />
          )}
        </div>
      ) : null}
    </SurpriseHandoffContext.Provider>
  );
}
