/** E-Tashleh Order Guarantee — «الضمان» 45s. Customer + merchant. Escrow held → released. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_WIDTH = WIDTH;
export const STAGE_HEIGHT = HEIGHT;

export const sec = (s: number) => Math.round(s * FPS);

export const COLORS = {
  shell: "#0F0E0C",
  panel: "#151310",
  panelSoft: "#1A1814",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  goldGlow: "rgba(168,139,62,0.45)",
  emerald: "#34d399",
  emerald400: "#10b981",
  cyan: "#22d3ee",
  amber: "#fbbf24",
  red: "#f87171",
} as const;

/**
 * Story: client pays → money HELD on the platform → delivered → 24h window →
 * split (protected vs pending) → window closes → escrow RELEASED to merchant →
 * double trust → CTA. Motion: whip cuts + camera punch/orbit + kinetic type.
 */
export const SCENES = {
  hook: { from: sec(0), duration: sec(4.2) },
  pay: { from: sec(4.0), duration: sec(6.6) },
  delivered: { from: sec(10.4), duration: sec(7.2) },
  split: { from: sec(17.4), duration: sec(7.2) },
  release: { from: sec(24.4), duration: sec(8.2) },
  warranty: { from: sec(32.4), duration: sec(5.4) },
  cta: { from: sec(37.6), duration: sec(7.4) },
} as const;

export const TOTAL_FRAMES = sec(45);

export { FONT_FAMILY as FONT_STACK } from "../CustomerJourney/fonts";

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.3), duration: sec(3.5), text: "الضمان… حماية للطرفين" },
  { from: SCENES.pay.from + sec(0.35), duration: sec(5.7), text: "العميل دفع — والفلوس محجوزة عند المنصة" },
  { from: SCENES.delivered.from + sec(0.35), duration: sec(6.3), text: "تم التسليم — 24 ساعة إرجاع أو نزاع" },
  { from: SCENES.split.from + sec(0.35), duration: sec(6.3), text: "العميل محمي · والتاجر شايف رصيده معلق" },
  { from: SCENES.release.from + sec(0.35), duration: sec(7.1), text: "الطلب عدّى بسلام — وفلوس التاجر رجعتله" },
  { from: SCENES.warranty.from + sec(0.3), duration: sec(4.5), text: "وبعد التحري… ضمان القطعة فضل شغال" },
  { from: SCENES.cta.from + sec(0.3), duration: sec(6.6), text: "اطلب وأنت مطمّن · بِع وأنت مطمّن" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "فلوس طلبك ما بتروح للتاجر مباشرة… بتتحجز عند المنصة" },
  { time: "0:04", scene: "pay", text: "العميل دفع… المبلغ دخل خزنة المنصة ومحجوز بالكامل" },
  { time: "0:10.4", scene: "delivered", text: "بعد التسليم عندك 24 ساعة ترجع أو تفتح نزاع" },
  { time: "0:17.4", scene: "split", text: "العميل محمي… والتاجر يشوف الرصيد معلق لحد ما النافذة تقفل" },
  { time: "0:24.4", scene: "release", text: "النافذة انتهت من غير أي مشكلة… وفلوس التاجر رجعتله في محفظته" },
  { time: "0:32.4", scene: "warranty", text: "وبعد التحري ضمان القطعة يفضل شغال" },
  { time: "0:37.6", scene: "cta", text: "اطلب وأنت مطمّن… وبِع وأنت مطمّن" },
] as const;