/** Account Recovery — 45s landscape. All 3 user choice paths. NO admin UI. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;

export const sec = (s: number) => Math.round(s * FPS);

export const COLORS = {
  shell: "#0F0E0C",
  panel: "#1A1814",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  gold600: "#866D2D",
  goldGlow: "rgba(168,139,62,0.45)",
  orange: "#f97316",
  orangeSoft: "rgba(249,115,22,0.12)",
  emerald: "#34d399",
  border: "rgba(255,255,255,0.1)",
} as const;

/**
 * Story spine:
 * Hook → Login CTA → Decision tree (if X then path Y)
 * → Path1 (has email) → Path2 (has phone only) → Path3 (lost both, user-side only)
 * → CTA
 * Overlaps ~0.5s for glass crossfades.
 */
export const SCENES = {
  hook: { from: sec(0), duration: sec(3.0) },
  login: { from: sec(2.5), duration: sec(4.2) },
  decision: { from: sec(6.2), duration: sec(5.8) },
  path1: { from: sec(11.5), duration: sec(12.9) },
  pick2: { from: sec(23.9), duration: sec(4.6) },
  path2: { from: sec(28.0), duration: sec(12.6) },
  pick3: { from: sec(40.1), duration: sec(4.6) },
  path3: { from: sec(44.2), duration: sec(19.0) },
  cta: { from: sec(62.7), duration: sec(6.8) },
} as const;

export const TOTAL_FRAMES = sec(70);

export { FONT_FAMILY as FONT_STACK } from "../CustomerJourney/fonts";

export const CAPTIONS = [
  { from: SCENES.hook.from + sec(0.2), duration: sec(2.5), text: "ثلاث طرق لاسترجاع حسابك" },
  { from: SCENES.login.from + sec(0.3), duration: sec(3.5), text: "لا أستطيع الوصول إلى حسابي" },
  { from: SCENES.decision.from + sec(0.3), duration: sec(5), text: "كل اختيار يفتح مسارًا مختلفًا" },
  { from: SCENES.path1.from + sec(0.25), duration: sec(12), text: "مسار ١: لديك الإيميل — استبدل الجوال" },
  { from: SCENES.pick2.from + sec(0.3), duration: sec(3.8), text: "من نفس الشاشة… اختر مسارك الآخر" },
  { from: SCENES.path2.from + sec(0.25), duration: sec(11.6), text: "مسار ٢: لديك الجوال — استبدل الإيميل" },
  { from: SCENES.pick3.from + sec(0.3), duration: sec(3.8), text: "والمسار الثالث لمن فقد الاثنين" },
  { from: SCENES.path3.from + sec(0.25), duration: sec(18.2), text: "مسار ٣: فقد الاتنين — مراجعة ثم رمز بالبريد" },
  { from: SCENES.cta.from + sec(0.2), duration: sec(5.5), text: "حسابك محمي — e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "hook", text: "ثلاث طرق لاسترجاع حسابك بأمان" },
  { time: "0:02.5", scene: "login", text: "من تسجيل الدخول: لا أستطيع الوصول إلى حسابي" },
  { time: "0:06.2", scene: "decision", text: "هل لديك الإيميل؟ الجوال؟ كل إجابة مسار مختلف" },
  { time: "0:11.5", scene: "path1", text: "لديك الإيميل: تحقق ثم رقم جوال جديد" },
  { time: "0:23.9", scene: "pick2", text: "الطريقة الثانية؟ نرجع لنفس شاشة الاختيار ونختار المسار" },
  { time: "0:28.0", scene: "path2", text: "لديك الجوال فقط: واتساب ثم إيميل جديد" },
  { time: "0:40.1", scene: "pick3", text: "والمسار الثالث: لمن فقد الجوال والإيميل معًا" },
  { time: "0:44.2", scene: "path3", text: "فقد الاتنين: طلب مراجعة ثم رمز استكمال يصل لبريدك" },
  { time: "1:02.7", scene: "cta", text: "استرجع حسابك على إي تشليح" },
] as const;
