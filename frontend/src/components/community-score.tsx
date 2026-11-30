import type { CommunityScore } from "@/lib/community-scores";

const LOGO = {
  tmdb: { src: "/logos/tmdb.svg", alt: "TMDB" },
  rt: { src: "/logos/rt.svg", alt: "Rotten Tomatoes" },
} as const;

export function CommunityScoreChip({ score }: { score: CommunityScore }) {
  const logo = LOGO[score.source];
  return (
    <span
      className="inline-flex items-center gap-1.5"
      aria-label={`${logo.alt} ${score.percent} percent`}
    >
      <img src={logo.src} alt={logo.alt} width={16} height={16} className="h-4 w-4" />
      <span className="font-display text-cb-tile leading-none">{score.percent}%</span>
    </span>
  );
}
