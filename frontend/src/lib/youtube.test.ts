import { describe, expect, it } from "vitest";
import { youtubeNocookieEmbed, youtubeVideoId } from "@/lib/youtube";

describe("youtube trailer urls", () => {
  it("reads a watch url and builds a nocookie embed", () => {
    expect(youtubeVideoId("https://www.youtube.com/watch?v=official")).toBe("official");
    expect(youtubeNocookieEmbed("https://www.youtube.com/watch?v=official")).toBe(
      "https://www.youtube-nocookie.com/embed/official",
    );
  });

  it("reads short and embed urls", () => {
    expect(youtubeVideoId("https://youtu.be/abc_123")).toBe("abc_123");
    expect(youtubeVideoId("https://www.youtube.com/embed/abc_123")).toBe("abc_123");
  });

  it("returns null when there is no youtube id", () => {
    expect(youtubeVideoId(null)).toBeNull();
    expect(youtubeVideoId("https://vimeo.com/123")).toBeNull();
    expect(youtubeNocookieEmbed("not a url")).toBeNull();
  });
});
