/** E-Tashleh Customer Journey - Remotion timeline (30fps, 72s). */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;

/** Convert seconds to frames. */
export const sec = (s: number) => Math.round(s * FPS);

export const COLORS = {
  shell: "#0F0E0C",
  panel: "#1A1814",
  drawer: "#13110E",
  card: "#151310",
  pay: "#121212",
  payBorder: "#2b271d",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  gold600: "#866D2D",
  goldGlow: "rgba(168,139,62,0.4)",
  text: "#FFFFFF",
  softText: "rgba(255,255,255,0.8)",
  muted: "rgba(255,255,255,0.55)",
  muted2: "rgba(255,255,255,0.6)",
  ok: "#4ade80",
  border: "rgba(255,255,255,0.1)",
  borderSoft: "rgba(255,255,255,0.05)",
} as const;

/**
 * Scene windows in frames (start inclusive).
 * Mirrors Frontend/public/promo director beats: content finishes near 56.5s,
 * then the CTA holds until the 72s progress duration completes.
 */
export const SCENES = {
  logo: { from: sec(0), duration: sec(3.5) },
  wizard: { from: sec(3.5), duration: sec(9) },
  collect: { from: sec(12.5), duration: sec(6.5) },
  offers: { from: sec(19), duration: sec(10) },
  pay: { from: sec(29), duration: sec(8) },
  ship: { from: sec(37), duration: sec(16) },
  done: { from: sec(53), duration: sec(3.5) },
  cta: { from: sec(56.5), duration: sec(15.5) },
} as const;

export const TOTAL_FRAMES = sec(72);

export { FONT_FAMILY as FONT_STACK } from "./fonts";

export const CAPTIONS = [
  { from: SCENES.wizard.from + sec(0.35), duration: sec(2.4), text: "1 · Create your parts request" },
  { from: SCENES.collect.from + sec(0.35), duration: sec(2.6), text: "2 · Merchants submit competing offers" },
  { from: SCENES.offers.from + sec(0.35), duration: sec(2.6), text: "3 · Compare price, condition & warranty" },
  { from: SCENES.pay.from + sec(0.35), duration: sec(2.8), text: "4 · Pay securely — escrow holds your money" },
  { from: SCENES.ship.from + sec(0.4), duration: sec(2.8), text: "5 · Order moves through every checkpoint" },
  { from: SCENES.ship.from + sec(8.2), duration: sec(2.8), text: "6 · Live route — your part is on the way" },
  { from: SCENES.done.from + sec(0.35), duration: sec(2.2), text: "7 · Received. Escrow released. Protected." },
  { from: SCENES.cta.from + sec(0.55), duration: sec(3), text: "Start on e-tashleh.net" },
] as const;
