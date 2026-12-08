import type { CommunityScore } from "@/lib/community-scores";

const LOGO = {
  tmdb: { src: "/logos/tmdb-primary-full.svg", alt: "TMDB", width: 37, height: 27 },
  rt: { src: "/logos/rt.svg", alt: "Rotten Tomatoes", width: 36, height: 36 },
} as const;

export function CommunityScoreChip({ score }: { score: CommunityScore }) {
  const logo = LOGO[score.source];
  const tmdb = score.source === "tmdb";
  return (
    <span
      className="inline-flex items-center gap-2 rounded-cb border border-cb-teal bg-cb-teal/15 px-2 py-1"
      aria-label={`${logo.alt} ${score.percent} percent`}
      data-score-chip={score.source}
    >
      <span className="flex h-9 items-center" data-logo-slot="">
        <img
          src={logo.src}
          alt={logo.alt}
          width={logo.width}
          height={logo.height}
          className={tmdb ? "h-[27px] w-auto" : "h-9 w-auto"}
        />
      </span>
      <span className="font-display text-cb-tile leading-none text-cb-teal">{score.percent}%</span>
    </span>
  );
}
