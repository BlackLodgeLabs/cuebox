import { describe, expect, it, vi } from "vitest";
import { landProgrammeAtTop, programmeTopScroll } from "@/lib/programme-scroll";

describe("programme top scroll", () => {
  it("jumps to the top at once, including when motion is allowed", () => {
    expect(programmeTopScroll(true)).toEqual({ top: 0, left: 0, behavior: "auto" });
    expect(programmeTopScroll(false)).toEqual({ top: 0, left: 0, behavior: "auto" });
    expect(programmeTopScroll(false).behavior).not.toBe("smooth");
  });

  it("scrolls to the top and focuses the heading without scrolling again", () => {
    const scrollTo = vi.fn();
    const focus = vi.fn();
    window.scrollTo = scrollTo as typeof window.scrollTo;
    const heading = document.createElement("h1");
    heading.focus = focus;
    document.body.appendChild(heading);

    landProgrammeAtTop(true, heading);

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "auto" });
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    heading.remove();
  });
});
