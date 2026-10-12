/** E-Tashleh Account Referrals promo — Customer + Merchant dual encourage. No admin. 45s. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;

export const sec = (s: number) => Math.round(s * FPS);

/** Platform palette — same as the site: warm dark, gold brand, green for success. */
export const COLORS = {
  shell: "#0F0E0C",
  panel: "#151310",
  panelSoft: "#1A1814",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  gold600: "#866D2D",
  goldGlow: "rgba(168,139,62,0.45)",
  blue: "#866D2D",
  blue400: "#C4A95C",
  emerald: "#22c55e",
  purple: "#8E7950",
} as const;

/**
 * B — Dual encourage (customer + merchant), no admin.
 * Motion: orbit network + ribbon morph (not registration SoftFade / recovery GlassLift).
 */
export const SCENES = {
  hook: { from: sec(0), duration: sec(3.2) },
  customerHub: { from: sec(2.8), duration: sec(7.2) },
  shareJoin: { from: sec(9.5), duration: sec(6.5) },
  earn: { from: sec(15.5), duration: sec(7.5) },
  history: { from: sec(22.5), duration: sec(5.0) },
  merchant: { from: sec(28.0), duration: sec(8.5) },
  cta: { from: sec(36.0), duration: sec(9.0) },
} as const;

export const TOTAL_FRAMES = sec(45);

export { FONT_FAMILY as FONT_STACK } from "../CustomerJourney/fonts";

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.25), duration: sec(2.6), text: "شارك → انضم → اربح" },
  { from: SCENES.customerHub.from + sec(0.3), duration: sec(6.2), text: "مركز الإحالات — انسخ رابطك" },
  { from: SCENES.shareJoin.from + sec(0.3), duration: sec(5.5), text: "صديقك يسجّل بكودك" },
  { from: SCENES.earn.from + sec(0.3), duration: sec(6.5), text: "1% من عمولة المنصة لمدة 6 أشهر" },
  { from: SCENES.history.from + sec(0.3), duration: sec(4.4), text: "تابع إحالاتك ومكاسبك" },
  { from: SCENES.merchant.from + sec(0.3), duration: sec(7.4), text: "والتاجر؟ نفس البرنامج من المحفظة" },
  { from: SCENES.cta.from + sec(0.25), duration: sec(7.5), text: "ادعُ صديقك — e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "شارك رابطك… صديقك ينضم… وأنت تربح" },
  { time: "0:02.8", scene: "customerHub", text: "من مركز الإحالات انسخ رابطك وادعُ صديقك" },
  { time: "0:09.5", scene: "shareJoin", text: "صديقك يسجّل عبر رابط الإحالة الخاص بك" },
  { time: "0:15.5", scene: "earn", text: "على كل طلب مكتمل: 1% من عمولة المنصة لمدة 6 أشهر" },
  { time: "0:22.5", scene: "history", text: "سجّل الإحالات يظهر الأرباح والأيام المتبقية" },
  { time: "0:27.5", scene: "merchant", text: "التاجر يدعو من المحفظة — نفس البرنامج" },
  { time: "0:36.0", scene: "cta", text: "عميل أو تاجر — ابدأ الإحالة على إي تشليح" },
] as const;
