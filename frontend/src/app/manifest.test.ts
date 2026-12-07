import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("web app manifest", () => {
  it("names Cuebox and points at the home-screen icons", () => {
    expect(manifest()).toEqual({
      name: "Cuebox",
      short_name: "Cuebox",
      description: "Choose what to watch from your Letterboxd watchlist",
      start_url: "/",
      display: "standalone",
      background_color: "#0B0B0B",
      theme_color: "#0B0B0B",
      icons: [
        {
          src: "/icon-192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    });
  });
});
