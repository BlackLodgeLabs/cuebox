/**
 * Client-only trail of in-app pathnames. A full load or new tab starts empty,
 * so film detail can tell a deep link from a click inside the app.
 */
const trail: string[] = [];

export function noteInAppLocation(path: string): void {
  if (!path.startsWith("/") || path.startsWith("//")) return;
  if (trail[trail.length - 1] === path) return;
  trail.push(path);
  if (trail.length > 40) trail.splice(0, trail.length - 40);
}

/** Previous in-app path, or null on a direct load. */
export function inAppBackTarget(currentPath: string): string | null {
  if (trail.length === 0) return null;
  const last = trail[trail.length - 1];
  if (!last) return null;
  if (last === currentPath) {
    const previous = trail[trail.length - 2];
    return previous && previous !== currentPath ? previous : null;
  }
  return last;
}

export function resetInAppTrail(): void {
  trail.length = 0;
}
