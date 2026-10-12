/** E-Tashleh Merchant Registration promo — 72s landscape, Arabic RTL. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;

export const sec = (s: number) => Math.round(s * FPS);

/** Crossfade overlap between consecutive scenes (frames). */
export const SCENE_OVERLAP = sec(0.9);

export const COLORS = {
  shell: "#0F0E0C",
  panel: "#1A1814",
  drawer: "#13110E",
  card: "#151310",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  gold500: "#A88B3E",
  gold600: "#866D2D",
  goldGlow: "rgba(168,139,62,0.4)",
  orange: "rgba(232, 122, 45, 0.9)",
  orangeEnd: "rgba(200, 100, 35, 0.8)",
  orangeBorder: "rgba(232, 122, 45, 0.5)",
  orangeGlow: "rgba(232, 122, 45, 0.35)",
  text: "#FFFFFF",
  softText: "rgba(255,255,255,0.8)",
  muted: "rgba(255,255,255,0.55)",
  ok: "#4ade80",
  border: "rgba(255,255,255,0.1)",
  green: "#22c55e",
  stepIdle: "#2A200B",
} as const;

/**
 * Scenes overlap by SCENE_OVERLAP for smooth crossfades.
 * Longer beats so form typing stays readable.
 */
export const SCENES = {
  hook: { from: sec(0), duration: sec(4.2) },
  roleSelect: { from: sec(3.3), duration: sec(6.2) },
  loginEntry: { from: sec(8.6), duration: sec(5.6) },
  accountStep: { from: sec(13.3), duration: sec(7.8) },
  otp: { from: sec(20.2), duration: sec(7.2) },
  storeGps: { from: sec(26.5), duration: sec(15.8) },
  contract: { from: sec(41.4), duration: sec(24.2) },
  docs: { from: sec(64.7), duration: sec(11.8) },
  pending: { from: sec(75.6), duration: sec(5.5) },
  cta: { from: sec(80.2), duration: sec(7.2) },
} as const;

export const TOTAL_FRAMES = sec(88);

export { FONT_FAMILY as FONT_STACK } from "../CustomerJourney/fonts";

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.35), duration: sec(3.2), text: "من متجر… إلى تاجر موثّق" },
  { from: SCENES.roleSelect.from + sec(0.4), duration: sec(3.2), text: "دخول المتاجر" },
  { from: SCENES.loginEntry.from + sec(0.4), duration: sec(4.2), text: "تاجر — سجّل الآن" },
  { from: SCENES.accountStep.from + sec(0.4), duration: sec(6.4), text: "الخطوة 1: الحساب" },
  { from: SCENES.otp.from + sec(0.4), duration: sec(5.8), text: "الخطوة 2: التحقق" },
  { from: SCENES.storeGps.from + sec(0.4), duration: sec(14), text: "الخطوة 3: المتجر والموقع" },
  { from: SCENES.contract.from + sec(0.4), duration: sec(21.5), text: "الخطوة 4: بيانات العقد والموافقة" },
  { from: SCENES.docs.from + sec(0.4), duration: sec(10), text: "الخطوة 5: رفع المستندات الخمسة" },
  { from: SCENES.pending.from + sec(0.4), duration: sec(4.2), text: "طلبك قيد المراجعة" },
  { from: SCENES.cta.from + sec(0.4), duration: sec(5.5), text: "سجّل كتاجر — e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "من متجر… إلى تاجر موثّق" },
  { time: "0:03.3", scene: "roleSelect", text: "دخول المتاجر" },
  { time: "0:08.0", scene: "loginEntry", text: "تاجر — سجّل الآن" },
  { time: "0:13.3", scene: "accountStep", text: "الخطوة 1: الحساب" },
  { time: "0:20.2", scene: "otp", text: "الخطوة 2: التحقق" },
  { time: "0:26.5", scene: "storeGps", text: "الخطوة 3: المتجر والموقع" },
  { time: "0:41.4", scene: "contract", text: "الخطوة 4: بيانات العقد والموافقة" },
  { time: "1:04.7", scene: "docs", text: "الخطوة 5: رفع المستندات الخمسة" },
  { time: "1:15.6", scene: "pending", text: "طلبك قيد المراجعة" },
  { time: "1:20.2", scene: "cta", text: "سجّل كتاجر — e-tashleh.net" },
] as const;
