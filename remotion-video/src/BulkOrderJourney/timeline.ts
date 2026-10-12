/** E-Tashleh «رحلة الطلب المجمع» — customer-facing consolidated (2–10 parts) order journey.
 *  Shows the full path from the customer's seat: create (3-step wizard, exact platform copy) →
 *  per-part offers → one payment → merchant preparation → per-part platform verification →
 *  consolidated waybill → single tracked shipment → delivery + 24h return/dispute window.
 *  No internal admin screens. Saudi-dialect captions. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const sec = (s: number) => Math.round(s * FPS);

export { COLORS, FONT_STACK } from "../OrderJourney/timeline";

/** Customer-visible happy path for grouped orders (real FSM):
 *  COLLECTING_OFFERS → AWAITING_SELECTION → AWAITING_PAYMENT → PREPARATION →
 *  VERIFICATION (+ NON_MATCHING → CORRECTION_PERIOD) → READY_FOR_SHIPPING →
 *  SHIPPED → DELIVERED → COMPLETED. */
export const SCENES = {
  hook: { from: sec(0), duration: sec(5.2) },
  create: { from: sec(5.0), duration: sec(41.5) },
  offers: { from: sec(46.3), duration: sec(8.5) },
  pay: { from: sec(54.8), duration: sec(7.5) },
  prep: { from: sec(62.3), duration: sec(5.5) },
  verify: { from: sec(67.8), duration: sec(7.0) },
  consolidate: { from: sec(74.8), duration: sec(6.5) },
  ship: { from: sec(81.3), duration: sec(7.0) },
  delivered: { from: sec(88.3), duration: sec(6.0) },
  cta: { from: sec(94.3), duration: sec(5.6) },
} as const;

export const TOTAL_FRAMES = sec(100.0);

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.35), duration: sec(4.5), text: "بدل ما تفتح لكل قطعة طلب لحالها… افتح طلب مجمع واحد وريّح بالك" },
  { from: SCENES.create.from + sec(0.35), duration: sec(40.8), text: "تختار «عدة قطع» وتضيف من 2 لين 10 قطع لنفس سيارتك — كل قطعة بتفاصيلها وصورها وتصنيف شحنها، وتحدد طريقة الشحن: تجميع أو منفصل" },
  { from: SCENES.offers.from + sec(0.35), duration: sec(7.8), text: "التجار يبعثون عروض على كل قطعة — وانت تختار أحسن عرض لكل قطعة لحالها" },
  { from: SCENES.pay.from + sec(0.35), duration: sec(6.8), text: "ما فيه دفعة مجردة هنا… كل قطعة تندفع لحالها — وكل دفعة تنحفظ لوحدها عند المنصة" },
  { from: SCENES.prep.from + sec(0.35), duration: sec(4.8), text: "كل تاجر يجهز قطعته لحالها عنده… وكل قطعة تختتم بختم «جاهزة» خاصة فيها" },
  { from: SCENES.verify.from + sec(0.35), duration: sec(6.3), text: "قبل أي شحن نفحص كل قطعة لوحدها — ولو حصل اختلاف نرجعها للتاجر يظبطها" },
  { from: SCENES.consolidate.from + sec(0.35), duration: sec(5.8), text: "القطع تنزل في بوليصة وحدة — وكل قطعة في حجرتها وتاغها الخاص… ما فيه خلط" },
  { from: SCENES.ship.from + sec(0.35), duration: sec(6.3), text: "شحنة وحدة… تتبع وحدة… وتوصل كل قطعك مع بعض" },
  { from: SCENES.delivered.from + sec(0.35), duration: sec(5.3), text: "يوصلك الصندوق لين باب بيتك… تفتحه وتطّلع كل قطعة لحالها — ومعك 24 ساعة للإرجاع والنزاع" },
  { from: SCENES.cta.from + sec(0.3), duration: sec(5.1), text: "طلب واحد… وكل قطعة لها مسارها. جرّبه الحين على e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "محتاج مكينة؟ صدام؟ قير؟ لا تفتح خمس طلبات — طلب مجمع واحد يكفي" },
  { time: "0:05", scene: "create", text: "تفتح المنصة وتنشئ طلب مجمع: تختار «عدة قطع»، تضيف من قطعتين لين عشر قطع لنفس سيارتك بالتفصيل مع تصنيف نوع الشحن لكل قطعة، وتحدد طريقة الشحن تجميع أو منفصل" },
  { time: "0:46.3", scene: "offers", text: "طلبك ينزل للسوق، وكل قطعة ليها عروضها — وانت تختار الأفضل لكل قطعة لحالها" },
  { time: "0:54.8", scene: "pay", text: "كل قطعة لها دفعة لحالها، وكل دفعة تنحفظ عند المنصة، ولا التاجر يستلم فلوسه غير بعد التأكيد" },
  { time: "1:02.3", scene: "prep", text: "كل تاجر يجهز قطعته لحالها عنده، وكل قطعة تصير جاهزة بوقتها الخاص" },
  { time: "1:07.8", scene: "verify", text: "إحنا نفحص كل قطعة لوحدها، ولو حصل أي اختلاف نرجعها للتاجر يبدلها، والباقي كمّال" },
  { time: "1:14.8", scene: "consolidate", text: "القطع تتجمع في بوليصة وحدة بس، وكل قطعة في حنرتها وتاغها الخاص، وما فيه أي خلط" },
  { time: "1:21.3", scene: "ship", text: "شحنة وحدة وتتبع وحدة، وتتابع مسارها لحظة بلحظة لين باب بيتك" },
  { time: "1:28.3", scene: "delivered", text: "تفتح الصندوق وتتأكد من كل قطعة، وعندك أربع وعشرين ساعة مهلة إرجاع ونزاع" },
  { time: "1:34.3", scene: "cta", text: "الطلب المجمع عندنا — كل شغلك في طلب واحد ومسار واضح" },
] as const;