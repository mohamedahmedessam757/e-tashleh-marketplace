/** E-Tashleh «رحلة الطلب المفرد» — 42s customer-facing journey (no internal admin screens). */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_WIDTH = WIDTH;
export const STAGE_HEIGHT = HEIGHT;

export const sec = (s: number) => Math.round(s * FPS);

/** Platform palette — same as the site: warm dark, gold brand, green for success.
 *  `cyan` stays as the process-accent token name, but it now carries brand gold. */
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

/** Customer-visible happy path (real FSM): offers → selection → payment → preparation →
 *  platform matching → shipping → delivery → completion + warranty. Admin stays behind the scenes. */
export const SCENES = {
  hook: { from: sec(0), duration: sec(4.2) },
  create: { from: sec(4.0), duration: sec(25.5) },
  offers: { from: sec(29.3), duration: sec(6.8) },
  pay: { from: sec(35.9), duration: sec(5.4) },
  verify: { from: sec(41.1), duration: sec(7.6) },
  ship: { from: sec(48.5), duration: sec(7.4) },
  delivered: { from: sec(55.7), duration: sec(6.2) },
  cta: { from: sec(61.7), duration: sec(6.0) },
} as const;

export const TOTAL_FRAMES = sec(67.7);

export { FONT_FAMILY as FONT_STACK } from "../CustomerJourney/fonts";

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.3), duration: sec(3.6), text: "طلب واحد… ورحلة كاملة نتابعها معاك خطوة خطوة" },
  { from: SCENES.create.from + sec(0.35), duration: sec(24.5), text: "تفتح المنصة وتنشئ طلبك خطوة خطوة — بنفس التفاصيل بالضبط" },
  { from: SCENES.offers.from + sec(0.35), duration: sec(6.1), text: "تجارنا يبعثون عروضهم — وانت تختار الأفضل لك" },
  { from: SCENES.pay.from + sec(0.35), duration: sec(4.8), text: "دفع آمن… والتاجر يبدأ تجهيز طلبك" },
  { from: SCENES.verify.from + sec(0.35), duration: sec(6.9), text: "إحنا نفحص القطعة قبل الشحن — والمطابقة شرط" },
  { from: SCENES.ship.from + sec(0.35), duration: sec(6.7), text: "طلبك انشحن — وتتابعها لحظة بلحظة" },
  { from: SCENES.delivered.from + sec(0.35), duration: sec(5.6), text: "وصلت! مهلة الإرجاع والنزاع 24 ساعة… وطلبك اكتمل" },
  { from: SCENES.cta.from + sec(0.3), duration: sec(5.6), text: "اطلب مرتاح — e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "شوف رحلة طلبك عندنا… من أول ضغطة زر لين باب بيتك" },
  { time: "0:04", scene: "create", text: "تفتح المنصة، تنشئ طلب جديد، وتعبّي بيانات سيارتك وقطعتك بالتفصيل — نفس الشاشة اللي قدامك بالضبط" },
  { time: "0:29.3", scene: "offers", text: "تنشر طلبك، التجار يبعثون عروضهم، وانت تختار السعر والمدة اللي تناسبك" },
  { time: "0:35.9", scene: "pay", text: "تدفع بأمان عند المنصة… والتاجر يبدأ تجهيز القطعة" },
  { time: "0:41.1", scene: "verify", text: "قبل الشحن إحنا نفحص القطعة قطعة قطعة — لو حصل أي اختلاف نرجعها للتاجر يظبطها" },
  { time: "0:48.5", scene: "ship", text: "انشحنات! وتتابع مسارها لحظة بلحظة لين باب بيتك" },
  { time: "0:55.7", scene: "delivered", text: "توصلك، تتحقق، تقيّم… ومهلة الإرجاع والنزاع 24 ساعة" },
  { time: "0:61.7", scene: "cta", text: "اطلب مرتاح… كل طلب له مسار واضح عندنا" },
] as const;