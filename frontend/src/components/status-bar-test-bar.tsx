"use client";

import { useLayoutEffect, useState } from "react";

export const STATUS_BAR_TEST_STORAGE_KEY = "cuebox.status-gap";
export const STATUS_BAR_TEST_OFFSET_MAX = 60;
export const STATUS_BAR_TEST_GAP_DEFAULT = 20;

function readStoredOffset(): number {
  if (typeof window === "undefined") return STATUS_BAR_TEST_GAP_DEFAULT;
  const raw = window.localStorage.getItem(STATUS_BAR_TEST_STORAGE_KEY);
  if (raw == null) return STATUS_BAR_TEST_GAP_DEFAULT;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > STATUS_BAR_TEST_OFFSET_MAX) {
    return STATUS_BAR_TEST_GAP_DEFAULT;
  }
  return value;
}

/**
 * Replaces the film action buttons on the status-bar test page.
 * The surrounding bar keeps the shipped 74px height plus the bottom inset.
 */
export function StatusBarTestBar() {
  const [offset, setOffset] = useState(readStoredOffset);

  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--status-gap", `${offset}px`);
    window.localStorage.setItem(STATUS_BAR_TEST_STORAGE_KEY, String(offset));
    return () => {
      document.documentElement.style.removeProperty("--status-gap");
    };
  }, [offset]);

  return (
    <div className="flex w-full items-center gap-4 px-3">
      <p
        data-testid="status-test-value"
        className="w-16 shrink-0 font-display text-[32px] leading-none tracking-[-0.02em] text-cb-text"
      >
        {offset}px
      </p>
      <label className="flex min-w-0 flex-1 items-center">
        <span className="sr-only">Status bar offset</span>
        <input
          type="range"
          min={0}
          max={STATUS_BAR_TEST_OFFSET_MAX}
          step={1}
          value={offset}
          aria-label="Status bar gap"
          className="h-11 w-full accent-cb-accent"
          onChange={(event) => setOffset(Number(event.target.value))}
        />
      </label>
    </div>
  );
}
