/** E-Tashleh «دورة المطابقة» — customer-facing.
 *  The viewer follows one part through the real statuses they actually see:
 *  PREPARED → VERIFICATION → (VERIFICATION_SUCCESS → READY_FOR_SHIPPING → SHIPPED)
 *  or (NON_MATCHING → CORRECTION_PERIOD 48h → CORRECTION_SUBMITTED → VERIFICATION again)
 *  or a second miss → that offer is cancelled and the money returns.
 *  No admin screens, no officer tools. Saudi-dialect captions.
 *  Pacing: ~53.6s total, tight 0.2s overlaps between scenes, punchy beats. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const sec = (s: number) => Math.round(s * FPS);

export { FONT_STACK } from "../OrderJourney/timeline";

/** Platform-exact palette — mirrors the site (promo.css): warm dark + gold, green = success.
 *  `cyan` is kept as a token name for the "process accent" but now carries the brand gold. */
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
  hook: { from: sec(0.0), duration: sec(5.0) },
  handover: { from: sec(4.8), duration: sec(6.8) },
  inspect: { from: sec(11.4), duration: sec(7.4) },
  fork: { from: sec(18.6), duration: sec(5.6) },
  match: { from: sec(24.0), duration: sec(6.2) },
  correction: { from: sec(30.0), duration: sec(7.2) },
  protect: { from: sec(37.0), duration: sec(5.8) },
  ship: { from: sec(42.6), duration: sec(5.4) },
  cta: { from: sec(47.8), duration: sec(5.8) },
} as const;

export const TOTAL_FRAMES = sec(53.6);

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.5), duration: sec(4.2), text: "قطعتك ما تنشحن… إلا بعد ما تعدّي المطابقة" },
  { from: SCENES.handover.from + sec(0.4), duration: sec(6.1), text: "التاجر يرفع صور قطعته، وحالة طلبك تصير: قيد المطابقة" },
  { from: SCENES.inspect.from + sec(0.4), duration: sec(6.7), text: "نفحصها على عرضك أنت — وانت تشوف الحالة قدامك" },
  { from: SCENES.fork.from + sec(0.4), duration: sec(4.9), text: "المسار ينقسم: طابقت وتنشحن… أو ما طابقت وترجع" },
  { from: SCENES.match.from + sec(0.4), duration: sec(5.5), text: "طابقت؟ جاهزة للشحن، وتطلع بوليصة باسمك" },
  { from: SCENES.correction.from + sec(0.4), duration: sec(6.5), text: "ما طابقت؟ التاجر عنده ٤٨ ساعة يظبطها، وفلوسك محفوظة" },
  { from: SCENES.protect.from + sec(0.4), duration: sec(5.1), text: "وإذا رجعت غير مطابقة مرة ثانية… العرض ينلغى وفلوسك ترجع" },
  { from: SCENES.ship.from + sec(0.4), duration: sec(4.7), text: "بوابة الشحن ما تفتح إلا للمطابق" },
  { from: SCENES.cta.from + sec(0.35), duration: sec(5.2), text: "قطعتك ما تطلع إلا وهي صح — e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "قطعتك ما تنشحن إلا بعد ما نتأكد إنها هي نفس العرض اللي اخترته" },
  { time: "0:04.8", scene: "handover", text: "التاجر يجهّز ويرفع الصور والتوثيق، وحالة طلبك عندك تصير قيد المطابقة" },
  { time: "0:11.4", scene: "inspect", text: "نفحص الصور والحالة ومطابقة العرض. انت تشوف الحالة تتحدث قدامك" },
  { time: "0:18.6", scene: "fork", text: "من هنا المسار ينقسم: يا تطابق وتكمل، يا ترجع للتاجر" },
  { time: "0:24.0", scene: "match", text: "إذا طابقت تصير جاهزة للشحن وتطلع البوليصة باسمك" },
  { time: "0:30.0", scene: "correction", text: "إذا ما طابقت، التاجر عنده ثمان وأربعين ساعة يظبطها ونعيد الفحص، وفلوسك محفوظة" },
  { time: "0:37.0", scene: "protect", text: "لو رجعت غير مطابقة مرة ثانية، العرض ينلغى وفلوسك ترجع لحسابك" },
  { time: "0:42.6", scene: "ship", text: "الشحن ما يفتح إلا للقطعة المطابقة" },
  { time: "0:47.8", scene: "cta", text: "هذي دورة المطابقة. قطعتك ما تطلع إلا وهي صح" },
] as const;