"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { PageContainer } from "@/components/page-container";
import { usePendingReviewCount } from "@/hooks/use-films";
import { STATUS_BAR_TEST, STATUS_BAR_TEST_PATH } from "@/lib/dev-flags";

const MORE_DESTINATIONS = [
  {
    href: "/history",
    label: "History",
    description: "Browse past recommendations.",
    icon: "history",
  },
  {
    href: "/settings/services",
    label: "My services",
    description: "Services you use to watch.",
    icon: "live_tv",
  },
  {
    href: "/settings/sync",
    label: "Sync",
    description: "CSV sync, watched diary, and RSS polling.",
    icon: "sync",
  },
  {
    href: "/import",
    label: "Import",
    description: "Upload a Letterboxd watchlist CSV.",
    icon: "upload_file",
  },
  {
    href: "/review",
    label: "Reviews",
    description: "Metadata matches and watch reviews.",
    icon: "rate_review",
    showPendingCount: true,
  },
] as const;

export default function MorePage() {
  const { data: pendingCount } = usePendingReviewCount();
  const reviewCount = typeof pendingCount === "number" && pendingCount > 0 ? pendingCount : null;
  const destinations = STATUS_BAR_TEST
    ? [
        ...MORE_DESTINATIONS.slice(0, 4),
        {
          href: STATUS_BAR_TEST_PATH,
          label: "Status bar test",
          description: "Find the gap under the iPhone status bar.",
          icon: "straighten",
        },
        ...MORE_DESTINATIONS.slice(4),
      ]
    : MORE_DESTINATIONS;

  return (
    <PageContainer className="space-y-6">
      <div>
        <h1 className="text-h1">More</h1>
        <p className="mt-1 font-ui text-cb-body text-cb-muted">
          History, services, sync, import, and reviews.
        </p>
      </div>

      <nav
        aria-label="More destinations"
        className="divide-y divide-cb-divider border-y border-cb-divider"
      >
        {destinations.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex min-h-11 items-center gap-3 py-3 text-left hover:bg-cb-surface"
          >
            <Icon name={item.icon} size={22} className="shrink-0 text-cb-muted" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-cb-tile text-cb-text">
                {item.label}
                {"showPendingCount" in item && item.showPendingCount && reviewCount !== null ? (
                  <span className="ml-2 font-ui text-cb-caption text-cb-muted">{reviewCount}</span>
                ) : null}
              </span>
              <span className="mt-0.5 block font-ui text-cb-caption text-cb-muted">
                {item.description}
              </span>
            </span>
            <Icon name="chevron_right" size={20} className="shrink-0 text-cb-muted" />
          </Link>
        ))}
      </nav>

      <footer className="flex items-center gap-3 pt-2">
        <img
          src="/logos/tmdb-long.svg"
          alt="The Movie Database (TMDB)"
          width={140}
          height={12}
          className="h-5 w-auto shrink-0"
        />
        <p className="font-ui text-[12px] leading-4 text-cb-muted">
          This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise
          approved by TMDB.
        </p>
      </footer>
    </PageContainer>
  );
}
