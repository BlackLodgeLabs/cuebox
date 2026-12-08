/**
 * Temporary tools that stay out of the finished product UI except where a flag
 * turns them on. STATUS_BAR_TEST is kept so Craig can re-check the gap; it is
 * not a remove-before-merge item. The 20px gap itself lives in tokens.css.
 */

/**
 * Film-page slider that sets the app-wide `--status-gap` token.
 * The link and the route render only while this flag is on.
 *
 * If the tool is removed later, delete:
 * - frontend/src/lib/dev-flags.ts
 * - frontend/src/components/status-bar-test-bar.tsx
 * - frontend/src/components/status-bar-test-bar.test.tsx
 * - frontend/src/app/dev/status-bar/page.tsx
 *
 * And revert:
 * - frontend/src/app/more/page.tsx — the Status bar test destination
 * - frontend/src/app/more/page.test.tsx — STATUS_BAR_TEST_PATH in the link list
 * - frontend/src/components/app-shell.tsx — the film-detail treatment of this route
 * - frontend/src/components/film-detail-view.tsx — the `actionBar` prop
 */
export const STATUS_BAR_TEST = true;

/** Route for the status-bar test film page. */
export const STATUS_BAR_TEST_PATH = "/dev/status-bar";
