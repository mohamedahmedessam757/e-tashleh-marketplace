/** E-Tashleh «رحلة الشحن» — customer-facing.
 *  The viewer follows ONE shipment through the real statuses the customer sees
 *  (prisma ShipmentStatus): RECEIVED_AT_HUB → QUALITY_CHECK_PASSED → PACKAGED_FOR_SHIPPING
 *  → AWAITING_CARRIER_PICKUP → PICKED_UP_BY_CARRIER → IN_TRANSIT_TO_DESTINATION
 *  → ARRIVED_AT_LOCAL_FACILITY → CUSTOMS_CLEARANCE → AT_LOCAL_WAREHOUSE
 *  → OUT_FOR_DELIVERY → (DELIVERY_ATTEMPTED) → DELIVERED_TO_CUSTOMER.
 *  No admin screens, no internal tools. Saudi-dialect captions.
 *  Pacing: 8 scenes, 49s total, ~0.2s overlaps — same human rhythm as MatchingJourney. */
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
  hub: { from: sec(5.0), duration: sec(6.6) },
  carrier: { from: sec(11.4), duration: sec(5.8) },
  transit: { from: sec(17.0), duration: sec(7.6) },
  customs: { from: sec(24.4), duration: sec(6.0) },
  delivery: { from: sec(30.2), duration: sec(6.8) },
  handoff: { from: sec(36.8), duration: sec(6.6) },
  cta: { from: sec(43.2), duration: sec(5.8) },
} as const;

export const TOTAL_FRAMES = sec(49.0);

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.5), duration: sec(4.4), text: "شحنتك بدأت… ونحن نوريك كل خطوة فيها" },
  { from: SCENES.hub.from + sec(0.4), duration: sec(5.9), text: "في مركز الشحن: فحص جودة… تغليف… وتجهيز كامل" },
  { from: SCENES.carrier.from + sec(0.4), duration: sec(5.1), text: "شركة الشحن تستلمها، ويطلع لك رقم تتبع لايف" },
  { from: SCENES.transit.from + sec(0.4), duration: sec(6.9), text: "على الطريق الدولي — وكل محطة تمر فيها توصلك إشعار" },
  { from: SCENES.customs.from + sec(0.4), duration: sec(5.3), text: "وفي الجمارك؟ حتى لو صار تأخير، الحالة تتحدث عندك لحظة بلحظة" },
  { from: SCENES.delivery.from + sec(0.4), duration: sec(6.1), text: "وصلت منطقتك… المندوب في الطريق، ووقت الوصول قدامك" },
  { from: SCENES.handoff.from + sec(0.4), duration: sec(5.9), text: "تستلم وتؤكد من طلبك… وساعتها المبلغ يتحرر للتاجر" },
  { from: SCENES.cta.from + sec(0.35), duration: sec(5.2), text: "شحنة واضحة من أولها لآخرها — e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "شحنتك بدأت من لحظة ما وصلت مركز الشحن، وإحنا نوريك كل خطوة" },
  { time: "0:05", scene: "hub", text: "داخل المركز: فحص الجودة، التغليف، والتجهيز — كلها قبل ما تتحرك الشحنة" },
  { time: "0:11.4", scene: "carrier", text: "شركة الشحن تستلم الشحنة ويطلع رقم تتبع، تتابعه لايف من صفحة طلبك" },
  { time: "0:17", scene: "transit", text: "على الطريق الدولي، وكل محطة تمر فيها تنزل إشعار لك بمكانها" },
  { time: "0:24.4", scene: "customs", text: "في الجمارك، لو صار تأخير ينكتب لك سببه بنفس صفحة الشحنة، وبعد الاعتماد تكمل" },
  { time: "0:30.2", scene: "delivery", text: "لما توصل منطقتك يطلع لك وقت الوصول المتوقع، والمندوب يتحرك لك" },
  { time: "0:36.8", scene: "handoff", text: "لو ما كنت موجود يعيد المحاولة، ولما تستلم وتؤكد من طلبك المبلغ يتحرر للتاجر" },
  { time: "0:43.2", scene: "cta", text: "هذي رحلة الشحن عندنا. شحنة واضحة من أولها لآخرها" },
] as const;