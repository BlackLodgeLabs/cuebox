"use client";

import { useSyncExternalStore } from "react";
import { inAppBackTarget } from "@/lib/in-app-history";

function subscribe(): () => void {
  return () => undefined;
}

/** Previous in-app path. Server and the first hydration pass report none. */
export function useInAppBackTarget(pathname: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => inAppBackTarget(pathname),
    () => null,
  );
}
