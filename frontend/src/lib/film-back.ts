import { TONIGHT_PROGRAMME_TITLE } from "@/lib/programme-format";

export type FilmBackDecision =
  | { mode: "history"; label: string }
  | { mode: "href"; href: string; label: string };

function pathnameOf(path: string): string {
  const query = path.indexOf("?");
  return query === -1 ? path : path.slice(0, query);
}

/** Keep in-app paths. Drop off-site, protocol-relative, and hash-only values. */
export function sanitizeInAppPath(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (
    trimmed.includes("\\") ||
    trimmed.includes("://") ||
    trimmed.includes("..") ||
    /[\u0000-\u001f]/.test(trimmed)
  ) {
    return null;
  }
  const hash = trimmed.indexOf("#");
  const withoutHash = hash === -1 ? trimmed : trimmed.slice(0, hash);
  try {
    const url = new URL(withoutHash, "http://cuebox.local");
    if (url.origin !== "http://cuebox.local") return null;
    if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) return null;
    if (url.pathname.split("/").includes("..")) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

export function filmBackLabel(path: string): string {
  const pathname = pathnameOf(path);
  if (pathname === "/" || pathname === "") return "Home";
  if (pathname === "/watchlist" || pathname === "/watchlist/add") return "Watchlist";
  if (/^\/watchlist\/[^/]+$/.test(pathname)) return "Film";
  if (pathname.startsWith("/recommend/results")) return TONIGHT_PROGRAMME_TITLE;
  if (pathname === "/recommend" || pathname.startsWith("/recommend/")) return "Recommend";
  if (pathname.startsWith("/history")) return "History";
  if (pathname.startsWith("/review")) return "Reviews";
  if (pathname.startsWith("/search")) return "Search";
  if (pathname.startsWith("/settings/services")) return "My services";
  if (pathname.startsWith("/settings/sync")) return "Sync";
  if (pathname.startsWith("/settings")) return "Settings";
  if (pathname.startsWith("/import")) return "Import";
  if (pathname === "/more" || pathname.startsWith("/more/")) return "More";
  if (pathname.startsWith("/films/")) return "Film";
  return "Home";
}

/**
 * Prefer the in-app history entry. Otherwise honour a safe `from` param.
 * A new tab or deep link with neither goes Home.
 */
export function resolveFilmBack(input: {
  previousPath: string | null;
  fromParam: string | null;
}): FilmBackDecision {
  const previous = sanitizeInAppPath(input.previousPath);
  if (previous) {
    return { mode: "history", label: filmBackLabel(previous) };
  }
  const from = sanitizeInAppPath(input.fromParam);
  if (from) {
    return { mode: "href", href: from, label: filmBackLabel(from) };
  }
  return { mode: "href", href: "/", label: "Home" };
}
