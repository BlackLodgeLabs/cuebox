/**
 * Always an instant jump. A smooth scroll would leave Tonight's programme
 * above the viewport on the first paint. Reduced motion gets the same jump.
 */
export function programmeTopScroll(reduced: boolean): ScrollToOptions {
  return {
    top: 0,
    left: 0,
    behavior: reduced ? "auto" : "auto",
  };
}

/**
 * Move the window to the top and focus the programme heading without a second
 * scroll jump. The jump is instant so the title is in view on the first paint.
 */
export function landProgrammeAtTop(reduced: boolean, heading: HTMLElement | null): void {
  const options = programmeTopScroll(reduced);
  try {
    window.scrollTo(options);
  } catch {
    const scrolling = document.scrollingElement;
    if (scrolling) scrolling.scrollTop = 0;
  }
  const scrolling = document.scrollingElement;
  if (reduced && scrolling) {
    scrolling.scrollTop = 0;
  }
  if (!heading) return;
  try {
    heading.focus({ preventScroll: true });
  } catch {
    heading.focus();
  }
}
