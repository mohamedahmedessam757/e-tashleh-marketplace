import { loadFont as loadArabic } from "@remotion/google-fonts/IBMPlexSansArabic";
import { loadFont as loadSans } from "@remotion/google-fonts/IBMPlexSans";

const arabic = loadArabic("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin", "arabic"],
});

const sans = loadSans("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

/** Ensure fonts are ready before first paint (Remotion delayRender). */
export const waitForFonts = () =>
  Promise.all([arabic.waitUntilDone(), sans.waitUntilDone()]);

export const FONT_FAMILY = `"${arabic.fontFamily}", "${sans.fontFamily}", system-ui, sans-serif`;
