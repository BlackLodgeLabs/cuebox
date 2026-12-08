import localFont from "next/font/local";

/** Self-hosted Material Symbols subset. font-display: block so ligatures never paint as words. */
export const materialSymbols = localFont({
  src: "../fonts/MaterialSymbolsOutlined.woff2",
  weight: "400",
  style: "normal",
  display: "block",
  adjustFontFallback: false,
  preload: true,
  variable: "--font-material-symbols",
  fallback: ["Arial"],
});
