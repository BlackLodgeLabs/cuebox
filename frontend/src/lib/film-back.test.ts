import { afterEach, describe, expect, it } from "vitest";
import { filmBackLabel, resolveFilmBack, sanitizeInAppPath } from "@/lib/film-back";
import { inAppBackTarget, noteInAppLocation, resetInAppTrail } from "@/lib/in-app-history";
import { TONIGHT_PROGRAMME_TITLE } from "@/lib/programme-format";

describe("resolveFilmBack", () => {
  it("uses in-app history ahead of a from param", () => {
    expect(
      resolveFilmBack({
        previousPath: "/watchlist?tab=watched&genres=Horror",
        fromParam: "/review",
      }),
    ).toEqual({ mode: "history", label: "Watchlist" });
  });

  it("falls back to a safe from param when there is no in-app history", () => {
    expect(
      resolveFilmBack({
        previousPath: null,
        fromParam: "/history/night-1",
      }),
    ).toEqual({ mode: "href", href: "/history/night-1", label: "History" });

    expect(
      resolveFilmBack({
        previousPath: null,
        fromParam: "/recommend/results/abc",
      }),
    ).toEqual({
      mode: "href",
      href: "/recommend/results/abc",
      label: TONIGHT_PROGRAMME_TITLE,
    });

    expect(
      resolveFilmBack({ previousPath: null, fromParam: "/search?q=wicker" }),
    ).toEqual({ mode: "href", href: "/search?q=wicker", label: "Search" });
  });

  it("rejects off-site from values and falls back to Home", () => {
    for (const fromParam of [
      "https://evil.test/watchlist",
      "//evil.test",
      "javascript:alert(1)",
      "/\\evil",
      "/watchlist/../../etc",
      null,
      "",
      "watchlist",
    ]) {
      expect(resolveFilmBack({ previousPath: null, fromParam })).toEqual({
        mode: "href",
        href: "/",
        label: "Home",
      });
    }
    expect(sanitizeInAppPath("/review")).toBe("/review");
  });

  it("names the places a film can be opened from", () => {
    expect(filmBackLabel("/")).toBe("Home");
    expect(filmBackLabel("/watchlist")).toBe("Watchlist");
    expect(filmBackLabel("/watchlist/film-9")).toBe("Film");
    expect(filmBackLabel("/recommend")).toBe("Recommend");
    expect(filmBackLabel("/review")).toBe("Reviews");
    expect(filmBackLabel("/settings/services")).toBe("My services");
    expect(filmBackLabel("/settings/sync")).toBe("Sync");
    expect(filmBackLabel("/settings")).toBe("Settings");
    expect(filmBackLabel("/import/job-1")).toBe("Import");
    expect(filmBackLabel("/more")).toBe("More");
  });
});

describe("in-app trail", () => {
  afterEach(() => {
    resetInAppTrail();
  });

  it("returns the previous location and stays empty on a direct load", () => {
    expect(inAppBackTarget("/watchlist/film-1")).toBeNull();
    noteInAppLocation("/");
    noteInAppLocation("/watchlist");
    noteInAppLocation("/watchlist");
    expect(inAppBackTarget("/watchlist/film-1")).toBe("/watchlist");
    noteInAppLocation("/watchlist/film-1");
    expect(inAppBackTarget("/watchlist/film-1")).toBe("/watchlist");
  });
});
