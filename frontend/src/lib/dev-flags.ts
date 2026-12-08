/**
 * Temporary tools that must not ship in the finished redesign.
 * Turn a flag off to hide its entry points. Delete the flag before #213 merges to main.
 */

/**
 * iOS 26 status-bar gap finder. Craig uses it on his iPhone to pick the extra
 * top offset for the film page. The app stays black-translucent.
 *
 * Delete:
 * - frontend/src/lib/dev-flags.ts
 * - frontend/src/components/status-bar-test-bar.tsx
 * - frontend/src/components/status-bar-test-bar.test.tsx
 * - frontend/src/app/dev/status-bar/page.tsx
 *
 * Revert:
 * - frontend/src/components/film-detail-view.tsx
 *   Remove `var(--status-test-offset, 0px)` from the sticky header padding,
 *   the hero negative margin, and the tab sticky offset. Remove the
 *   `actionBar` prop. Remove the header ResizeObserver added so the compact
 *   title tracks the slider.
 * - frontend/src/components/film-detail-view.test.tsx
 *   Restore the safe-top class assertions that do not mention
 *   `--status-test-offset`.
 * - frontend/src/app/more/page.tsx
 *   Remove the Status bar test destination.
 * - frontend/src/app/more/page.test.tsx
 *   Drop STATUS_BAR_TEST_PATH from the expected More links.
 * - frontend/src/components/app-shell.tsx
 *   Stop treating STATUS_BAR_TEST_PATH as a film-detail route.
 */
export const STATUS_BAR_TEST = true;

/** Route for the status-bar test film page. */
export const STATUS_BAR_TEST_PATH = "/dev/status-bar";
