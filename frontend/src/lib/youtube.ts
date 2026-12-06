/** YouTube id from a TMDB trailer URL. Anything else stays unembedded. */

export function youtubeVideoId(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\./, "");
  if (host === "youtu.be") {
    const id = parsed.pathname.split("/").filter(Boolean)[0];
    return id || null;
  }
  if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "youtube-nocookie.com") {
    return null;
  }
  const queryId = parsed.searchParams.get("v");
  if (queryId) return queryId;
  const parts = parsed.pathname.split("/").filter(Boolean);
  const marker = parts.findIndex((part) => part === "embed" || part === "shorts" || part === "v");
  if (marker >= 0 && parts[marker + 1]) return parts[marker + 1];
  return null;
}

export function youtubeNocookieEmbed(url: string | null | undefined): string | null {
  const id = youtubeVideoId(url);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
}
