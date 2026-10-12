/** E-Tashleh Customer Loyalty — Concept E «تسلق النسبة». 45s viral rate climb. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
/** Full-bleed — no nested small stage (breaks registration stamp). */
export const STAGE_WIDTH = WIDTH;
export const STAGE_HEIGHT = HEIGHT;

export const sec = (s: number) => Math.round(s * FPS);

export const COLORS = {
  shell: "#0F0E0C",
  panel: "#151310",
  panelSoft: "#1A1814",
  gold: "#A88B3E",
  gold400: "#C4A95C",
  goldGlow: "rgba(168,139,62,0.5)",
  emerald: "#34d399",
  blue: "#3b82f6",
  purple: "#a855f7",
  slate: "#94a3b8",
  amber: "#fbbf24",
} as const;

/**
 * E — Rate Climb (تسلق النسبة).
 * Motion: HardCut + ScaleSlam + digit flip + orbit — NOT SoftFade / GoldMorph / Ribbon.
 */
export const SCENES = {
    rateHook: { from: sec(0), duration: sec(3.6) },
  climb: { from: sec(3.2), duration: sec(11.2) },
  orbitHub: { from: sec(14.0), duration: sec(7.4) },
  wallet: { from: sec(21.4), duration: sec(10.4) },
  profit: { from: sec(31.8), duration: sec(6.4) },
  cta: { from: sec(38.2), duration: sec(5.2) },
} as const;

export const TOTAL_FRAMES = sec(43.4);

export { FONT_FAMILY as FONT_STACK } from "../CustomerJourney/fonts";

/** Platform tiers — LoyaltyPage + Wallet progression defaults. */
export const TIERS = [
  { id: "BASIC", label: "أساسي", profit: 2, accent: COLORS.slate, icon: "zap" as const, spend: 0 },
  { id: "SILVER", label: "فضي", profit: 3, accent: COLORS.blue, icon: "star" as const, spend: 1000 },
  { id: "GOLD", label: "ذهبي", profit: 4, accent: COLORS.gold, icon: "crown" as const, spend: 3000 },
  { id: "VIP", label: "VIP", profit: 5, accent: COLORS.purple, icon: "shield" as const, spend: 10000 },
  { id: "PARTNER", label: "شريك", profit: 6, accent: COLORS.emerald, icon: "trophy" as const, spend: 20000 },
] as const;

/** Global climb: which tier index is "unlocked" by absolute frame during climb scene. */
export const climbTierIndex = (localFrame: number): number => {
  // ~2s per tier unlock inside climb scene
  const step = sec(2.0);
  return Math.min(4, Math.floor(Math.max(0, localFrame) / step));
};

export const CAPTIONS = [
  { from: SCENES.rateHook.from + sec(0.2), duration: sec(3.0), text: "نسبة الكاش باك… تبدأ من هنا" },
  { from: SCENES.climb.from + sec(0.3), duration: sec(10.2), text: "كل مستوى أعلى = نسبة أعلى" },
  { from: SCENES.orbitHub.from + sec(0.25), duration: sec(6.6), text: "مركز الولاء — خمسة مستويات حتى 6%" },
  { from: SCENES.wallet.from + sec(0.25), duration: sec(9.4), text: "المحفظة تتسلق معاك" },
  { from: SCENES.profit.from + sec(0.2), duration: sec(5.6), text: "ربح الطلب يدخل رصيدك" },
  { from: SCENES.cta.from + sec(0.15), duration: sec(4.6), text: "ابدأ التسلق — e-tashleh.net" },
] as const;

export const VO_MARKERS = [
  { time: "0:00", scene: "rateHook", text: "نسبة الكاش باك من عمولة المنصة — تبدأ من 2%" },
  { time: "0:03.2", scene: "climb", text: "كل ما زاد إنفاقك المعتمد… النسبة تتسلق: 3… 4… 5… حتى 6%" },
  { time: "0:14", scene: "orbitHub", text: "خمسة مستويات في مركز الولاء: أساسي فضي ذهبي VIP وشريك" },
  { time: "0:21.4", scene: "wallet", text: "من المحفظة شوف نقاطك وكاش باك وتطور مستوى العضوية" },
  { time: "0:31.8", scene: "profit", text: "بعد اكتمال الطلب… ربح الولاء يلمّع في سجل أرباحك" },
  { time: "0:38.2", scene: "cta", text: "اسحب مكافآتك وارتَقِ على إي تشليح" },
] as const;
