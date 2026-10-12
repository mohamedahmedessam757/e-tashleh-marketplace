/** E-Tashleh «الاستلام والإرجاع والنزاع» — customer-facing.
 *  The viewer (the customer) follows the full after-delivery cycle on ONE order:
 *  DELIVERED_TO_CUSTOMER → (return window / inspection) → RETURN_REQUESTED
 *  → RETURN_PICKED_UP → REFUNDED_TO_WALLET  ·or·  DISPUTE_OPENED
 *  → (evidence) → DISPUTE_RESOLVED → protected escrow at every step.
 *  No admin screens, no internal tools. Saudi-dialect captions.
 *  Pacing: 8 scenes, 48s total, ~0.2s overlaps — same human rhythm as ShippingJourney. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const sec = (s: number) => Math.round(s * FPS);

export { FONT_STACK } from "../OrderJourney/timeline";

/** Platform-exact palette — mirrors the site (promo.css): warm dark + gold, green = success. */
export const COLORS = {
  shell: "#0F0E0C",
  panel: "#151310",
  panelSoft: "#1A1814",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  gold600: "#866D2D",
  goldGlow: "rgba(168,139,62,0.45)",
  emerald: "#22c55e",
  emerald400: "#16a34a",
  cyan: "#C4A95C",
  amber: "#fbbf24",
  red: "#f87171",
  blue: "#3b82f6",
} as const;

export const SCENES = {
  hook: { from: sec(0.0), duration: sec(5.2) },
  receive: { from: sec(5.0), duration: sec(6.2) },
  inspect: { from: sec(11.0), duration: sec(5.6) },
  returns: { from: sec(16.4), duration: sec(7.2) },
  dispute: { from: sec(23.4), duration: sec(7.2) },
  protect: { from: sec(30.4), duration: sec(6.0) },
  loop: { from: sec(36.2), duration: sec(6.4) },
  cta: { from: sec(42.4), duration: sec(5.6) },
} as const;

export const TOTAL_FRAMES = sec(48.0);

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.5), duration: sec(4.4), text: "استلمت طلبك… وبعدها؟ معك فحص وإرجاع ونزاع — كله بضغطة" },
  { from: SCENES.receive.from + sec(0.4), duration: sec(5.5), text: "المندوب يوصلك بالطلب وتؤكد الاستلام — وتبدأ مهلة 24 ساعة للإرجاع والنزاع" },
  { from: SCENES.inspect.from + sec(0.4), duration: sec(4.9), text: "افتح وافحص طلبك براحتك — فترة الفحص مفتوحة لك" },
  { from: SCENES.returns.from + sec(0.4), duration: sec(6.5), text: "ما ضبط المقاس؟ اطلب إرجاع… المندوب يمسكه من عندك ومبلغك يظل محجوز بأمان في المنصة" },
  { from: SCENES.dispute.from + sec(0.4), duration: sec(6.5), text: "وصار خلاف؟ افتح نزاع، ارفق أدلتك، والمنصة تحكم بالعدل" },
  { from: SCENES.protect.from + sec(0.4), duration: sec(5.3), text: "فلوسك محفوظة من لحظة الدفع — ما تتحرر إلا وأنت مرتاح" },
  { from: SCENES.loop.from + sec(0.4), duration: sec(5.7), text: "استلام وإرجاع ونزاع — كل مسار واضح وسريع وما فيه قلق" },
  { from: SCENES.cta.from + sec(0.35), duration: sec(5.0), text: "اطلب بثقة — كل شي محمي، e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "وصل طلبك. بعدها عندك فحص، وإرجاع، ونزاع — والمنصة تحميك في كل مسار" },
  { time: "0:05", scene: "receive", text: "المندوب يوصلك الطلب وتؤكد الاستلام — وتبدأ مهلة 24 ساعة للإرجاع والنزاع" },
  { time: "0:11", scene: "inspect", text: "افتح الصندوق وافحص براحتك — فترة الفحص مفتوحة لك" },
  { time: "0:16.4", scene: "returns", text: "ما عجبك أو المقاس غلط؟ اطلب إرجاع، المندوب يمسكه من عندك، ومبلغك يظل محجوز بأمان في المنصة" },
  { time: "0:23.4", scene: "dispute", text: "صار خلاف مع التاجر؟ افتح نزاع، ارفق صور وفيديو، والمنصة تحكم بالعدل" },
  { time: "0:30.4", scene: "protect", text: "فلوسك محفوظة من لحظة الدفع، ما تتحرر إلا لما تستلم وترتاح" },
  { time: "0:36.2", scene: "loop", text: "استلام، إرجاع، نزاع — كل مسار له حل واضح وسريع" },
  { time: "0:42.4", scene: "cta", text: "اطلب بثقة، كل شي بعد الاستلام محمي" },
] as const;