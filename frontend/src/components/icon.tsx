"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface IconProps {
  name: string;
  filled?: boolean;
  size?: number;
  className?: string;
}

export function Icon({ name, filled = false, size = 24, className }: IconProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const show = () => {
      if (active) setReady(true);
    };
    const fonts = document.fonts;
    const declared = getComputedStyle(document.documentElement)
      .getPropertyValue("--font-material-symbols")
      .split(",")[0]
      ?.trim()
      .replace(/^["']|["']$/g, "");
    if (!declared || !fonts?.load) {
      show();
      return () => {
        active = false;
      };
    }
    fonts
      .load(`24px ${declared}`, name)
      .then(show)
      .catch(show);
    return () => {
      active = false;
    };
  }, [name]);

  return (
    <span
      className={cn(
        "material-symbols-outlined inline-flex shrink-0 items-center justify-center overflow-hidden leading-none",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size,
        fontFeatureSettings: '"liga"',
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}`,
      }}
      aria-hidden
    >
      {ready ? name : ""}
    </span>
  );
}
