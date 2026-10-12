import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBell,
  IconCamera,
  IconCar,
  IconCheck,
  IconCheckCircle2,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconHash,
  IconInfo,
  IconMail,
  IconMessageCircle,
  IconPackage,
  IconSettings,
  IconUploadCloud,
  IconVideo,
} from "../../OrderJourney/components/Icons";
import { IconTruck } from "../../OrderGuarantee/components/Icons";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** CreateOrderScene — 1:1 recreation of the live «إنشاء طلب جديد» wizard on e-tashleh.net
 *  in «عدة قطع» (bulk) mode: السيارة → القطعة (3 part cards via «إضافة قطعة أخرى») → المراجعة.
 *  Step 2 carries the exact production copy: طريقة الشحن (تجميع الطلبات / كل طلب فى شحنه لوحده),
 *  بيانات القطعة (اسم/وصف/ملاحظات/صور/فيديو/تنويه/تصنيف نوع الشحن), التحذير, and المراجعة.
 *  The camera dives onto each field while the customer types into it. */

// ─── step windows (local seconds, scene = 34.0s) ────────────────────────────
const W = {
  vehicleIn: 0.55,
  vehicleOut: 7.3,
  partIn: 7.45,
  partOut: 34.85,
  reviewIn: 34.95,
  success: 39.2,
} as const;

const STEP_TITLES = ["السيارة", "القطعة", "المراجعة"] as const;

// ─── beat table (all local seconds) ─────────────────────────────────────────
const T = {
  toggleClick: 7.8,
  shipIn: 8.1,
  shipClick: 9.4,
  p1: { card: 10.6, name: 10.9, fpName: 5, desc: 12.6, fpDesc: 1.4, notes: 15.1, media: 15.3, upClick: 15.9, thumb: 16.2, video: 16.5, disc: 16.9, cls: 17.3, q1: 17.9, q2: 18.5, q3: 19.1 },
  add2: 19.7,
  p2Card: 19.85,
  p2: { name: 20.1, fpName: 3.5, desc: 21.4, fpDesc: 1.2, media: 22.9, upClick: 23.5, thumb: 23.8, disc: 24.15, cls: 25.0, q1: 25.3 },
  add3: 26.2,
  p3Card: 26.35,
  p3: { name: 26.6, fpName: 3.5, desc: 27.9, fpDesc: 1.2, media: 29.6, upClick: 30.2, thumb: 30.5, disc: 30.85, cls: 31.7, q1: 32.0, q2: 32.5 },
  warn: 33.0,
} as const;

// exact production strings
const VEH_INFO =
  "يرجى التأكد من اختيار نوع السيارة وسنة الصنع بدقة لضمان حصولك على قطع الغيار المناسبة تماماً لسيارتك.";
const NAME_PH = "مثال: صدام أمامي، قير، مكينة...";
const DESC_PH = "اذكر أي تفاصيل إضافية تساعد في تحديد القطعة بدقة... (إجباري)";
const NOTES_PH = "أي تفاصيل إضافية...";
const VIN_PH = "رقم الهيكل (اختياري)";
const SHIP_METHOD_LABEL = "طريقة الشحن";
const SHIP_COMBINED = "تجميع الطلبات (شحنة واحدة)";
const SHIP_SEPARATE_BTN = "كل طلب فى شحنه لوحده";
const SHIP_INFO_1 = "خيار تجميع الطلبات يتييح شحن من قطعتين الى 10 قطع في شحنه واحدة بدلا من شحن كل قطعة لوحدها ،";
const SHIP_INFO_2 = "على ان لاتبقى في سلتك لتجميع الشحنات أكثر من 7 أيام";
const SHIP_INFO_3 = "ولو لم تقم بطلب الشحن قبل ذلك تشحن تلقائياً.";
const MEDIA_DISC_1 = "- يرجى ارفاق صوره او فيديو واضح للطلب كمرجع رسمى عند أى نزاع مع التاجر .";
const MEDIA_DISC_2 = "- اذا لم تتوفر صوره او فيديو يمكن رفع صوره فارغه مع العلم ان العميل يتحمل المسؤليه بذلك ويقر .";
const WARN_TEXT = "تحذير: يحظر إرسال أرقام التواصل أو الحسابات الشخصية في وصف القطعة أو الملاحظات، وإلا سيتم حظر الحساب.";
const ADD_PART = "إضافة قطعة أخرى";
const CLASS_TITLE = "تصنيف نوع الشحن (إلزامي)";
const Q_ENGINE = "هل القطعه مكينه - محرك - Engine ؟";
const Q_GEARBOX = "هل القطعه ناقل حركه - قير - جيربوكس - قير بوكس - Domination ؟";
const Q_OTHER = "هل القطعه أخرى غير ذالك ؟";
const YES = "نعم";
const NO = "لا";
const SHIP_CLASS_LABEL = "نوع الشحن";
const CLASS_SHORT: Record<string, string> = {
  standard: "أخرى (شحن عادي)",
  engine: "محرك / Engine",
  gearbox: "ناقل حركة / Gearbox",
};
const REVIEW_SHIP_VALUE = "(عدة قطع) تجميع الطلبات";
const REVIEW_ALERT = "يرجى مراجعة تفاصيل طلبك بدقة قبل الإرسال لضمان وصول العروض المناسبة.";

type ShipClass = "standard" | "engine" | "gearbox";
type PartDef = {
  name: string;
  desc: string;
  shipClass: ShipClass;
  card: number;
  nameFrom: number;
  fpName: number;
  descFrom: number;
  fpDesc: number;
  notes?: number;
  media?: number;
  upClick?: number;
  thumb?: number;
  video?: number;
  disc?: number;
  cls?: number;
  q1?: number;
  q2?: number;
  q3?: number;
};
const PARTS: PartDef[] = [
  { name: "صدام أمامي", desc: "صدام أمامي لتويوتا كامري 2020 — بحالة جيدة بدون كسر", shipClass: "standard", card: T.p1.card, nameFrom: T.p1.name, fpName: T.p1.fpName, descFrom: T.p1.desc, fpDesc: T.p1.fpDesc, notes: T.p1.notes, media: T.p1.media, upClick: T.p1.upClick, thumb: T.p1.thumb, video: T.p1.video, disc: T.p1.disc, cls: T.p1.cls, q1: T.p1.q1, q2: T.p1.q2, q3: T.p1.q3 },
  { name: "مكينة كامري", desc: "مكينة كاملة قطعها سالم — تشغيل ممتاز", shipClass: "engine", card: T.p2Card, nameFrom: T.p2.name, fpName: T.p2.fpName, descFrom: T.p2.desc, fpDesc: T.p2.fpDesc, media: T.p2.media, upClick: T.p2.upClick, thumb: T.p2.thumb, disc: T.p2.disc, cls: T.p2.cls, q1: T.p2.q1 },
  { name: "قير أوتوماتيك", desc: "قير واندور موديل 2020 — بدون أي مشاكل", shipClass: "gearbox", card: T.p3Card, nameFrom: T.p3.name, fpName: T.p3.fpName, descFrom: T.p3.desc, fpDesc: T.p3.fpDesc, media: T.p3.media, upClick: T.p3.upClick, thumb: T.p3.thumb, disc: T.p3.disc, cls: T.p3.cls, q1: T.p3.q1, q2: T.p3.q2 },
];

// ─── page scroll (real window scroll while filling the long multi-part form) ─
// content map (DOM-verified in Studio; content GROWS as fields mount):
// toggle 336, ship 420, p1 header 572 / name 603 / desc 673 / notes 761 / صور 840 / upload 882,
// class title 1103.5, Q1 1129 / Q2 1191 / Q3 1253, add-btn 1370 (pre-p2) / 1864 (post-p2 media+disc),
// p2 header 1371 / name 1402 / desc 1472 / صور 1557 / Q1 1767, p3 header 1884 / name 1915 / desc 1985,
// p3 صور 2070, p3 Q1 2280 / Q2 2342, warning 2725, nav التالي 2799; review rows 682/800/918, confirm 1061
// review reveal: scroll 0 → -240 @35.65–36.35s يبيّن الكارت كامل + التأكيد داخل نافذة المتصفح
const useScrollY = (frame: number) => {
  if (frame < sec(17.2)) return 0;
  if (frame < sec(18.0)) return interpolate(frame, [sec(17.2), sec(18.0)], [0, -660], cl);
  if (frame < sec(19.75)) return -660;
  if (frame < sec(20.3)) return interpolate(frame, [sec(19.75), sec(20.3)], [-660, -1010], cl);
  if (frame < sec(26.6)) return -1010;
  if (frame < sec(27.2)) return interpolate(frame, [sec(26.6), sec(27.2)], [-1010, -1470], cl);
  if (frame < sec(31.9)) return -1470;
  if (frame < sec(32.5)) return interpolate(frame, [sec(31.9), sec(32.5)], [-1470, -1980], cl);
  if (frame < sec(34.4)) return -1980;
  if (frame < sec(34.8)) return interpolate(frame, [sec(34.4), sec(34.8)], [-1980, 0], cl);
  if (frame < sec(35.65)) return 0;
  // review reveal — real in-window scroll (camera stays centered; browser frame never lifts off-screen)
  if (frame < sec(36.35)) return interpolate(frame, [sec(35.65), sec(36.35)], [0, -240], cl);
  return -240;
};

// ─── tiny helpers ───────────────────────────────────────────────────────────
const usePop = (from: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - sec(from), fps, config: { damping: 17, stiffness: 130 } });
};

const Pop: React.FC<{ from: number; children: React.ReactNode; dy?: number; style?: React.CSSProperties }> = ({ from, children, dy = 12, style }) => {
  const p = usePop(from);
  if (p <= 0.001) return null;
  return (
    <div style={{ opacity: Math.min(1, p * 1.4), transform: `translateY(${interpolate(p, [0, 1], [dy, 0])}px)`, ...style }}>
      {children}
    </div>
  );
};

/** Typewriter — placeholder until `from`, then types `text` char by char with a caret. */
const Typed: React.FC<{ text: string; from: number; fpChar?: number; placeholder: string; size: number; color?: string }> = ({ text, from, fpChar = 3, placeholder, size, color = "#fff" }) => {
  const frame = useCurrentFrame();
  const t = frame - sec(from);
  const n = Math.max(0, Math.min(text.length, Math.floor(t / fpChar)));
  const caretOn = (t >= 0 && n < text.length) || (t >= 0 && t < 14 && Math.floor(t / 5) % 2 === 0);
  return (
    <div style={{ fontSize: size, fontWeight: 600, color, textAlign: "right", direction: "rtl", whiteSpace: "nowrap", overflow: "hidden" }}>
      {n > 0 ? <span>{text.slice(0, n)}</span> : <span style={{ color: "rgba(255,255,255,0.22)" }}>{placeholder}</span>}
      {caretOn ? <span style={{ display: "inline-block", width: 2, height: size * 0.95, background: COLORS.gold400, marginRight: 2, verticalAlign: "middle" }} /> : null}
    </div>
  );
};

const FieldLabel: React.FC<{ text: string; required?: boolean; optional?: boolean; help?: boolean; gold?: boolean; from: number }> = ({ text, required, optional, help, gold, from }) => (
  <Pop from={from} dy={6}>
    <div style={{ fontSize: 13, fontWeight: 600, color: gold ? "rgba(222,198,121,0.95)" : "rgba(255,255,255,0.8)", marginBottom: 4, display: "flex", alignItems: "center", gap: 5, direction: "rtl" }}>
      <span>{text}</span>
      {required ? <span style={{ color: "#f87171" }}>*</span> : null}
      {optional ? <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 11 }}>(اختياري)</span> : null}
      {help ? <IconInfo size={13} color="rgba(196,169,92,0.65)" /> : null}
    </div>
  </Pop>
);

const inputBox = (focus = false): React.CSSProperties => ({
  display: "flex",
  alignItems: "center",
  gap: 10,
  background: "rgba(255,255,255,0.05)",
  border: `1px solid ${focus ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
  boxShadow: focus ? `0 0 0 1px ${COLORS.gold}55` : "none",
  borderRadius: 12,
  padding: "9px 12px",
  height: 40,
  direction: "rtl",
});

/** Click ripple — expanding ring in page-content coordinates (y = contentY, x = stage x).
 *  CARD_TOP = wizard-card top measured in contentY from stills. */
const CARD_TOP = 265;
const Ripple: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const frame = useCurrentFrame();
  const t = (frame - sec(at)) / 11;
  if (t < 0 || t > 1) return null;
  const op = interpolate(t, [0, 0.2, 1], [0, 0.9, 0], cl);
  return (
    <div
      style={{
        position: "absolute",
        left: x + 724 - 30,
        top: y - CARD_TOP - 30,
        width: 60,
        height: 60,
        borderRadius: 999,
        border: `3px solid ${COLORS.gold400}`,
        opacity: op,
        transform: `scale(${interpolate(t, [0, 1], [0.3, 1.6], cl)})`,
        pointerEvents: "none",
      }}
    />
  );
};

// ─── review summary card (exact ReviewStep SummaryItem) ─────────────────────
const SummaryItem: React.FC<{ icon: React.ReactNode; label: string; value: string; from: number }> = ({ icon, label, value, from }) => (
  <Pop from={from} dy={8}>
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", background: "#151310", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", direction: "rtl" }}>
      <div style={{ padding: 7, background: "#1A1814", borderRadius: 9, color: "rgba(255,255,255,0.6)", display: "flex", flexShrink: 0 }}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginBottom: 3 }}>{label}</div>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: "#fff", whiteSpace: "nowrap" }}>{value}</div>
      </div>
    </div>
  </Pop>
);

const SectionTitle: React.FC<{ icon: React.ReactNode; text: string; from: number }> = ({ icon, text, from }) => (
  <Pop from={from} dy={6}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#fff", fontWeight: 700, fontSize: 14.5, marginBottom: 8, direction: "rtl" }}>
      <span style={{ color: COLORS.gold, display: "flex" }}>{icon}</span>
      {text}
    </div>
  </Pop>
);

/** نعم / لا pill pair (exact ShippingClassQuestions button styling).
 *  Rendered as an inline flex row (RTL) so the pills always sit INSIDE the
 *  class box at the row's start (right side) — never outside the card. */
const YesNo: React.FC<{ yes: boolean; no: boolean }> = ({ yes, no }) => (
  <div style={{ display: "flex", gap: 10, direction: "rtl", alignItems: "center" }}>
    <div
      style={{
        minWidth: 64,
        padding: "7px 18px",
        borderRadius: 12,
        textAlign: "center",
        fontSize: 12.5,
        fontWeight: 700,
        background: yes ? COLORS.gold : "rgba(255,255,255,0.05)",
        color: yes ? "#000" : "rgba(255,255,255,0.7)",
        border: `1px solid ${yes ? "#D4AF37" : "rgba(255,255,255,0.1)"}`,
        boxShadow: yes ? "0 0 16px rgba(212,175,55,0.35)" : "none",
      }}
    >
      {YES}
    </div>
    <div
      style={{
        minWidth: 64,
        padding: "7px 18px",
        borderRadius: 12,
        textAlign: "center",
        fontSize: 12.5,
        fontWeight: 700,
        background: no ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.05)",
        color: no ? "#fff" : "rgba(255,255,255,0.7)",
        border: `1px solid ${no ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)"}`,
      }}
    >
      {NO}
    </div>
  </div>
);

// ─── one part card (exact PartDetailsStep GlassCard) ────────────────────────
/** small CSS plus glyph (no lucide in the video kit) */
const IconPlusGlyph: React.FC<{ active?: boolean }> = ({ active }) => (
  <div style={{ position: "relative", width: 15, height: 15, flexShrink: 0 }}>
    <div style={{ position: "absolute", left: 0, right: 0, top: 6.5, height: 2, borderRadius: 2, background: active ? COLORS.gold400 : "rgba(255,255,255,0.4)" }} />
    <div style={{ position: "absolute", top: 0, bottom: 0, left: 6.5, width: 2, borderRadius: 2, background: active ? COLORS.gold400 : "rgba(255,255,255,0.4)" }} />
  </div>
);

const PartCard: React.FC<{ p: PartDef; idx: number; showTrash: boolean }> = ({ p, idx, showTrash }) => {
  const frame = useCurrentFrame();
  const q2Visible = p.q2 !== undefined && frame >= sec((p.q1 ?? 0) + 0.2);
  const q3Visible = p.q3 !== undefined && frame >= sec((p.q2 ?? 0) + 0.2);
  return (
    <Pop from={p.card} dy={10}>
      <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 14, padding: 14, marginTop: idx === 0 ? 12 : 12, position: "relative" }}>
        {/* trash — multiple & more than one part (exact placement: left in RTL) */}
        {showTrash ? (
          <div style={{ position: "absolute", top: 12, left: 12, width: 28, height: 28, borderRadius: 8, background: "rgba(239,68,68,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5 }}>
              <div style={{ width: 12, height: 2, background: "rgba(248,113,113,0.9)", borderRadius: 2 }} />
              <div style={{ width: 9, height: 9, border: "1.5px solid rgba(248,113,113,0.9)", borderRadius: 2 }} />
            </div>
          </div>
        ) : null}

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <span style={{ background: COLORS.gold, color: "#000", fontSize: 10.5, fontWeight: 700, width: 20, height: 20, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>{idx + 1}</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>بيانات القطعة</span>
        </div>

        {/* اسم القطعة المطلوبة */}
        <FieldLabel text="اسم القطعة المطلوبة" required gold from={p.nameFrom - 0.15} />
        <Pop from={p.nameFrom - 0.15} dy={6}>
          <div style={{ ...inputBox(true), height: 38, marginBottom: 9 }}>
            <div style={{ flex: 1 }}>
              <Typed text={p.name} from={p.nameFrom} fpChar={p.fpName} placeholder={NAME_PH} size={14} />
            </div>
          </div>
        </Pop>

        {/* وصف تفصيلي */}
        <FieldLabel text="وصف تفصيلي" required gold from={p.descFrom - 0.25} />
        <Pop from={p.descFrom - 0.25} dy={6}>
          <div style={{ ...inputBox(true), height: 56, alignItems: "flex-start", paddingTop: 10, marginBottom: 9 }}>
            <div style={{ flex: 1 }}>
              <Typed text={p.desc} from={p.descFrom} fpChar={p.fpDesc} placeholder={DESC_PH} size={12.5} />
            </div>
          </div>
        </Pop>

        {/* ملاحظات (اختياري) */}
        {p.notes !== undefined ? (
          <>
            <FieldLabel text="ملاحظات" optional from={p.notes} />
            <Pop from={p.notes} dy={6}>
              <div style={{ ...inputBox(false), height: 46, alignItems: "flex-start", paddingTop: 11, marginBottom: 9 }}>
                <div style={{ flex: 1, fontSize: 12.5, fontWeight: 600, color: "rgba(255,255,255,0.22)", direction: "rtl" }}>{NOTES_PH}</div>
              </div>
            </Pop>
          </>
        ) : null}

        {/* صور القطعة */}
        {p.media !== undefined ? (
          <>
            <FieldLabel text="صور القطعة" required gold from={p.media} />
            <Pop from={p.media} dy={6}>
              <div style={{ display: "flex", gap: 10, marginBottom: 9, direction: "rtl", alignItems: "center" }}>
                <div style={{ width: 56, height: 56, borderRadius: 10, border: `2px dashed ${frame >= sec(p.upClick ?? 0) ? COLORS.gold : "rgba(255,255,255,0.1)"}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, background: frame >= sec(p.upClick ?? 0) ? "rgba(168,139,62,0.08)" : "transparent" }}>
                  <IconUploadCloud size={16} color={frame >= sec(p.upClick ?? 0) ? COLORS.gold400 : "rgba(255,255,255,0.2)"} />
                  <span style={{ fontSize: 8.5, color: "rgba(255,255,255,0.4)" }}>رفع صورة</span>
                </div>
                <div style={{ width: 56, height: 56, borderRadius: 10, border: "2px dashed rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
                  <IconCamera size={16} color="rgba(255,255,255,0.2)" />
                  <span style={{ fontSize: 8.5, color: "rgba(255,255,255,0.4)" }}>تصوير مباشر</span>
                </div>
                {p.thumb !== undefined && frame >= sec(p.thumb) ? (
                  <div style={{ width: 56, height: 56, borderRadius: 10, border: "1px solid rgba(255,255,255,0.15)", background: "linear-gradient(135deg, #23201B, #151310)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <IconCamera size={18} color="rgba(196,169,92,0.55)" />
                  </div>
                ) : null}
              </div>
            </Pop>
          </>
        ) : null}

        {/* فيديو توضيحي (اختياري) */}
        {p.video !== undefined ? (
          <>
            <Pop from={p.video} dy={6}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "rgba(222,198,121,0.95)", marginBottom: 5, direction: "rtl" }}>
                <IconVideo size={15} color={COLORS.gold} />
                <span>فيديو توضيحي</span>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>(اختياري)</span>
              </div>
            </Pop>
            <Pop from={p.video + 0.05} dy={6}>
              <div style={{ width: "100%", maxWidth: 240, height: 64, borderRadius: 10, border: "2px dashed rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, marginBottom: 9 }}>
                <IconVideo size={16} color="rgba(255,255,255,0.35)" />
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 9.5, color: "rgba(255,255,255,0.4)" }}>اضغط لرفع فيديو</span>
                  <span style={{ fontSize: 8.5, color: "rgba(255,255,255,0.2)" }}>Max 50MB</span>
                </div>
              </div>
            </Pop>
          </>
        ) : null}

        {/* media disclaimer — exact copy */}
        {p.disc !== undefined ? (
          <Pop from={p.disc} dy={8}>
            <div style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 12, padding: "10px 12px", marginBottom: 9, display: "flex", gap: 9, alignItems: "flex-start" }}>
              <IconInfo size={15} color={COLORS.blue} />
              <div style={{ fontSize: 10.5, color: "rgba(147,197,253,0.85)", lineHeight: 1.7, fontWeight: 700, direction: "rtl" }}>
                <div>{MEDIA_DISC_1}</div>
                <div>{MEDIA_DISC_2}</div>
              </div>
            </div>
          </Pop>
        ) : null}

        {/* تصنيف نوع الشحن (إلزامي) — exact cascade */}
        {p.cls !== undefined ? (
          <Pop from={p.cls} dy={8}>
            <div style={{ width: "100%", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)", borderRadius: 14, padding: 12, position: "relative" }}>
              <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: 1, color: "rgba(196,169,92,0.85)", marginBottom: 8, direction: "rtl" }}>{CLASS_TITLE}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.9)", marginBottom: 6, direction: "rtl" }}>{Q_ENGINE}</div>
              <div style={{ height: 34, marginBottom: 4, direction: "rtl" }}>
                <YesNo yes={frame >= sec(p.q1 ?? 0) && p.shipClass === "engine"} no={frame >= sec(p.q1 ?? 0) && p.shipClass !== "engine"} />
              </div>
              {q2Visible ? (
                <>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.9)", marginBottom: 6, marginTop: 4, direction: "rtl" }}>{Q_GEARBOX}</div>
                  <div style={{ height: 34, marginBottom: 4, direction: "rtl" }}>
                    <YesNo yes={frame >= sec(p.q2 ?? 0) && p.shipClass === "gearbox"} no={frame >= sec(p.q2 ?? 0) && p.shipClass !== "gearbox"} />
                  </div>
                </>
              ) : null}
              {q3Visible ? (
                <>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.9)", marginBottom: 6, marginTop: 4, direction: "rtl" }}>{Q_OTHER}</div>
                  <div style={{ height: 34, marginBottom: 4, direction: "rtl" }}>
                    <YesNo yes={frame >= sec(p.q3 ?? 0) && p.shipClass === "standard"} no={frame >= sec(p.q3 ?? 0) && p.shipClass !== "standard"} />
                  </div>
                </>
              ) : null}
            </div>
          </Pop>
        ) : null}
      </div>
    </Pop>
  );
};

// ─── main scene ─────────────────────────────────────────────────────────────
export const CreateScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scrollY = useScrollY(frame);

  // step visibility (real wizard: exit → enter, mode="wait")
  const oVehicle =
    frame < sec(W.vehicleIn)
      ? 0
      : frame < sec(W.vehicleOut)
        ? 1
        : frame < sec(W.partIn)
          ? interpolate(frame, [sec(W.vehicleOut), sec(W.partIn)], [1, 0], cl)
          : 0;
  const oPart =
    frame < sec(W.partIn) ? 0 : frame < sec(W.partOut) ? 1 : frame < sec(W.reviewIn) ? interpolate(frame, [sec(W.partOut), sec(W.reviewIn)], [1, 0], cl) : 0;
  const oReview = frame < sec(W.reviewIn) ? 0 : 1;
  const oSuccess = interpolate(frame, [sec(W.success), sec(W.success) + 8], [0, 1], cl);

  const slideIn = (inAt: number) => `translateX(${interpolate(frame, [sec(inAt), sec(inAt) + 9], [26, 0], cl)}px)`;

  // stepper state — 3 nodes
  const nodeDone = [frame >= sec(6.3), frame >= sec(34.0), false];
  const nodeActive = [
    frame >= sec(W.vehicleIn) && frame < sec(6.3),
    frame >= sec(W.partIn) && frame < sec(34.0),
    frame >= sec(W.reviewIn),
  ];
  const progress =
    frame < sec(0.7) ? 0 : frame < sec(6.3) ? interpolate(frame, [sec(0.7), sec(6.3)], [0, 0.5], cl) : frame < sec(34.0) ? interpolate(frame, [sec(6.5), sec(34.0)], [0.5, 1], cl) : 1;

  // beats
  const multiple = frame >= sec(T.toggleClick);
  const combined = frame >= sec(T.shipClick);
  const nextPulse = frame >= sec(33.4) ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;
  const confirmPulse = frame >= sec(37.3) ? Math.sin(frame / 7) * 0.5 + 0.5 : 0;
  const modalPop = spring({ frame: frame - sec(W.success), fps, config: { damping: 15, stiffness: 140 } });

  const headerIn = interpolate(frame, [2, 14], [0, 1], cl);
  const stepperIn = interpolate(frame, [10, 22], [0, 1], cl);

  return (
    <AbsoluteFill style={{ width: WIDTH, height: HEIGHT, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_STACK }}>
      {/* browser frame */}
      <div
        style={{
          width: 1560,
          height: 960,
          borderRadius: 20,
          background: "#141210",
          border: "1px solid rgba(255,255,255,0.1)",
          boxShadow: "0 60px 140px rgba(0,0,0,0.6)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          opacity: headerIn,
        }}
      >
        {/* chrome bar */}
        <div style={{ height: 54, background: "#1A1814", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", padding: "0 20px", gap: 8, direction: "ltr", flexShrink: 0 }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
            <div key={c} style={{ width: 12, height: 12, borderRadius: 999, background: c, opacity: 0.9 }} />
          ))}
          <div style={{ flex: 1, margin: "0 auto", maxWidth: 560, height: 32, borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <IconCar size={13} color="rgba(255,255,255,0.4)" />
            <span style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", fontFamily: "ui-monospace, monospace" }}>e-tashleh.net/dashboard/create-order</span>
          </div>
          <div style={{ width: 60 }} />
        </div>

        {/* page content (scrolls like the real window) */}
        <div style={{ flex: 1, background: "#12100D", padding: "24px 56px", direction: "rtl", position: "relative", overflow: "hidden" }}>
          <div style={{ transform: `translateY(${scrollY}px)` }}>
            {/* header — exact platform copy */}
            <div style={{ textAlign: "center", marginBottom: 14 }}>
              <div style={{ fontSize: 26, fontWeight: 700, color: "#fff", marginBottom: 6 }}>إنشاء طلب جديد</div>
              <div style={{ fontSize: 13.5, color: "rgba(255,255,255,0.8)", fontWeight: 500 }}>اطلب قطع غيار أصلية مستعملة من التشاليح في دول الخليج عبر منصة اي-تشليح</div>
            </div>

            {/* stepper — 3 steps */}
            <div style={{ position: "relative", display: "flex", justifyContent: "space-between", padding: "0 150px", marginBottom: 12, opacity: stepperIn }}>
              <div style={{ position: "absolute", top: 21, left: 0, right: 0, height: 4, background: "rgba(255,255,255,0.05)", borderRadius: 4, overflow: "hidden" }}>
                <div style={{ width: `${progress * 100}%`, height: "100%", background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`, boxShadow: `0 0 10px ${COLORS.gold}`, borderRadius: 4 }} />
              </div>
              {STEP_TITLES.map((title, i) => {
                const done = nodeDone[i];
                const active = nodeActive[i];
                return (
                  <div key={title} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, position: "relative" }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 999,
                        background: "#1A1814",
                        border: `2px solid ${done || active ? "#C4A95C" : "rgba(255,255,255,0.13)"}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transform: `scale(${active ? 1.2 : 1})`,
                        boxShadow: active ? "0 0 20px rgba(168,139,62,0.4)" : "none",
                      }}
                    >
                      {done ? <IconCheck size={18} color={COLORS.gold400} strokeWidth={3} /> : <span style={{ fontSize: 16, fontWeight: 700, color: active ? COLORS.gold400 : "rgba(255,255,255,0.3)" }}>{i + 1}</span>}
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: active ? COLORS.gold400 : "rgba(255,255,255,0.3)" }}>{title}</span>
                  </div>
                );
              })}
            </div>

            {/* main wizard card */}
            <div style={{ background: "#1A1814", border: "1px solid rgba(168,139,62,0.1)", borderRadius: 20, padding: 24, minHeight: 620, position: "relative", boxShadow: "inset 0 1px 1px rgba(255,255,255,0.06)" }}>
              {/* ═══ STEP 1 — السيارة (exact fields, pre-filled from the garage) ═══ */}
              {oVehicle > 0 ? (
                <div style={{ opacity: oVehicle, transform: slideIn(W.vehicleIn) }}>
                  <div style={{ textAlign: "center", marginBottom: 14 }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: "#fff" }}>السيارة</div>
                    <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.6)" }}>أدخل تفاصيل سيارتك للعثور على قطع الغيار المناسبة</div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 14px", marginTop: 14 }}>
                    {/* الشركة المصنعة — searchable select */}
                    <div>
                      <FieldLabel text="الشركة المصنعة" required from={0.75} />
                      <Pop from={0.75} dy={6}>
                        <div style={inputBox(true)}>
                          <IconCar size={16} color={COLORS.gold} />
                          <div style={{ flex: 1 }}>
                            <Typed text="تويوتا" from={1.3} fpChar={6} placeholder="اكتب اسم الشركة أو اختر من القائمة" size={14.5} />
                          </div>
                          <IconChevronDown size={14} color="rgba(255,255,255,0.35)" />
                        </div>
                      </Pop>
                    </div>
                    {/* نوع السيارة */}
                    <div>
                      <FieldLabel text="نوع السيارة" required from={0.85} />
                      <Pop from={0.85} dy={6}>
                        <div style={inputBox(true)}>
                          <IconHash size={15} color={COLORS.gold} />
                          <div style={{ flex: 1 }}>
                            <Typed text="كامري" from={2.7} fpChar={6} placeholder="اكتب نوع السيارة أو اختر من القائمة" size={14.5} />
                          </div>
                          <IconChevronDown size={14} color="rgba(255,255,255,0.35)" />
                        </div>
                      </Pop>
                    </div>
                    {/* سنة الصنع */}
                    <div>
                      <FieldLabel text="سنة الصنع" required from={0.95} />
                      <Pop from={0.95} dy={6}>
                        <div style={inputBox(true)}>
                          <IconCar size={16} color={COLORS.gold} />
                          <div style={{ flex: 1 }}>
                            <Typed text="2020" from={3.9} fpChar={4} placeholder="مثال: 2020" size={14.5} />
                          </div>
                        </div>
                      </Pop>
                    </div>
                    {/* VIN */}
                    <div>
                      <FieldLabel text="رقم الهيكل (VIN)" optional help from={1.05} />
                      <Pop from={1.05} dy={6}>
                        <div style={inputBox(false)}>
                          <IconHash size={15} color="rgba(196,169,92,0.5)" />
                          <div style={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: "rgba(255,255,255,0.22)", direction: "rtl" }}>{VIN_PH}</div>
                          <div style={{ padding: 5, borderRadius: 8, background: "rgba(255,255,255,0.1)", display: "flex" }}>
                            <IconCamera size={13} color="rgba(255,255,255,0.5)" />
                          </div>
                        </div>
                      </Pop>
                    </div>
                    {/* info card — exact copy */}
                    <div style={{ gridColumn: "1 / -1" }}>
                      <Pop from={1.15} dy={8}>
                        <div style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 12, padding: "11px 14px", display: "flex", gap: 10, alignItems: "flex-start" }}>
                          <IconInfo size={17} color={COLORS.blue} />
                          <div style={{ fontSize: 12, color: "rgba(147,197,253,0.8)", lineHeight: 1.6, fontWeight: 500 }}>{VEH_INFO}</div>
                        </div>
                      </Pop>
                    </div>
                  </div>

                  {/* nav — السابق hidden on step 1 (exact platform) */}
                  <Pop from={0.9} dy={6}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                      <div style={{ opacity: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 500, color: "rgba(255,255,255,0.6)" }}>
                        <IconChevronRight size={15} color="rgba(255,255,255,0.6)" />
                        السابق
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 30px", borderRadius: 12, background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`, color: "#fff", fontSize: 14, fontWeight: 700, boxShadow: "0 4px 20px rgba(168,139,62,0.3)" }}>
                        التالي
                        <IconChevronLeft size={16} color="#fff" />
                      </div>
                    </div>
                  </Pop>
                </div>
              ) : null}

              {/* ═══ STEP 2 — القطعة: toggle → طريقة الشحن → 3 part cards → إضافة/تحذير ═══ */}
              {oPart > 0 ? (
                <div style={{ opacity: oPart, transform: slideIn(W.partIn) }}>
                  <div style={{ textAlign: "center", marginBottom: 10 }}>
                    <div style={{ fontSize: 17, fontWeight: 700, color: "#fff" }}>القطعة</div>
                    <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.6)" }}>أدخل تفاصيل القطع المطلوبة بدقة</div>
                  </div>

                  {/* request-type toggle — «عدة قطع (حتى 10)» (exact platform copy) */}
                  <Pop from={7.5} dy={6}>
                    <div style={{ display: "flex", justifyContent: "center", marginTop: 4 }}>
                      <div style={{ background: "rgba(255,255,255,0.05)", padding: 4, borderRadius: 12, display: "flex", gap: 4, border: "1px solid rgba(255,255,255,0.1)" }}>
                        <div style={{ padding: "6px 18px", borderRadius: 9, fontSize: 12.5, fontWeight: multiple ? 500 : 700, background: multiple ? "transparent" : COLORS.gold, color: multiple ? "rgba(255,255,255,0.6)" : "#000", boxShadow: multiple ? "none" : "0 6px 18px rgba(168,139,62,0.35)" }}>قطعة واحدة</div>
                        <div style={{ padding: "6px 18px", borderRadius: 9, fontSize: 12.5, fontWeight: multiple ? 700 : 500, background: multiple ? COLORS.gold : "transparent", color: multiple ? "#000" : "rgba(255,255,255,0.6)", boxShadow: multiple ? "0 6px 18px rgba(168,139,62,0.35)" : "none" }}>عدة قطع (حتى 10)</div>
                      </div>
                    </div>
                  </Pop>

                  {/* طريقة الشحن — exact PartDetailsStep block (multiple mode) */}
                  {multiple ? (
                    <Pop from={T.shipIn} dy={10}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginTop: 14 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, color: "rgba(255,255,255,0.8)", direction: "rtl", display: "flex", alignItems: "center", gap: 4 }}>
                          {SHIP_METHOD_LABEL} <span style={{ color: "#f87171" }}>*</span>
                        </div>
                        <div style={{ display: "flex", gap: 12, width: "100%", maxWidth: 760 }}>
                          <div
                            style={{
                              flex: 1,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 8,
                              padding: "12px 16px",
                              borderRadius: 12,
                              border: `1px solid ${combined ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
                              background: combined ? "rgba(168,139,62,0.1)" : "rgba(255,255,255,0.05)",
                              color: combined ? "#fff" : "rgba(255,255,255,0.6)",
                              boxShadow: combined ? "0 8px 24px rgba(168,139,62,0.12)" : "none",
                              fontSize: 13,
                              fontWeight: 700,
                              direction: "rtl",
                            }}
                          >
                            <IconPackage size={16} color={combined ? COLORS.gold400 : "rgba(255,255,255,0.5)"} />
                            {SHIP_COMBINED}
                          </div>
                          <div
                            style={{
                              flex: 1,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 8,
                              padding: "12px 16px",
                              borderRadius: 12,
                              border: "1px solid rgba(255,255,255,0.1)",
                              background: "rgba(255,255,255,0.05)",
                              color: "rgba(255,255,255,0.6)",
                              fontSize: 13,
                              fontWeight: 700,
                              direction: "rtl",
                            }}
                          >
                            <IconTruck size={16} color="rgba(255,255,255,0.5)" />
                            {SHIP_SEPARATE_BTN}
                          </div>
                        </div>
                        {/* blue explainer — exact copy */}
                        <div style={{ width: "100%", maxWidth: 760, background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 12, padding: "12px 14px", display: "flex", gap: 10, alignItems: "flex-start", direction: "rtl" }}>
                          <IconInfo size={17} color={COLORS.blue} />
                          <div style={{ fontSize: 11.5, color: "rgba(147,197,253,0.85)", lineHeight: 1.7, fontWeight: 600 }}>
                            <div>{SHIP_INFO_1}</div>
                            <div>{SHIP_INFO_2}</div>
                            <div>{SHIP_INFO_3}</div>
                          </div>
                        </div>
                      </div>
                    </Pop>
                  ) : null}

                  {/* parts list — 3 cards (added via «إضافة قطعة أخرى») */}
                  {PARTS.map((p, idx) => (
                    <PartCard key={p.name} p={p} idx={idx} showTrash={idx > 0 ? frame >= sec(p.card) : frame >= sec(T.add2)} />
                  ))}

                  {/* إضافة قطعة أخرى — dashed full-width button (exact copy) */}
                  <Pop from={T.p1.card + 0.3} dy={8}>
                    <div style={{ width: "100%", padding: "13px 0", borderRadius: 12, border: "2px dashed rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.6)", marginTop: 12, background: frame >= sec(T.add2) ? "rgba(168,139,62,0.06)" : "transparent" }}>
                      <IconPlusGlyph active={frame >= sec(T.add2) || frame >= sec(T.add3)} />
                      {ADD_PART}
                    </div>
                  </Pop>

                  {/* warning — exact copy */}
                  <Pop from={T.warn} dy={8}>
                    <div style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: 12, padding: "11px 14px", display: "flex", alignItems: "center", gap: 10, marginTop: 12, direction: "rtl" }}>
                      <IconAlertTriangle size={17} color="#f59e0b" />
                      <div style={{ fontSize: 11.5, fontWeight: 600, color: "rgba(253,230,138,0.9)", lineHeight: 1.6 }}>{WARN_TEXT}</div>
                    </div>
                  </Pop>

                  {/* nav — السابق / التالي */}
                  <Pop from={7.6} dy={6}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 500, color: "rgba(255,255,255,0.6)" }}>
                        <IconChevronRight size={15} color="rgba(255,255,255,0.6)" />
                        السابق
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "11px 30px",
                          borderRadius: 12,
                          background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`,
                          color: "#fff",
                          fontSize: 14,
                          fontWeight: 700,
                          boxShadow: `0 4px 20px rgba(168,139,62,${0.3 + nextPulse * 0.25})`,
                          transform: `scale(${1 + nextPulse * 0.03})`,
                        }}
                      >
                        التالي
                        <IconChevronLeft size={16} color="#fff" />
                      </div>
                    </div>
                  </Pop>
                </div>
              ) : null}

              {/* ═══ STEP 3 — المراجعة (exact ReviewStep layout, multi-part) ═══ */}
              {oReview > 0 ? (
                <div style={{ opacity: oReview, transform: slideIn(W.reviewIn) }}>
                  {/* gold alert — exact copy */}
                  <Pop from={W.reviewIn} dy={8}>
                    <div style={{ background: "rgba(168,139,62,0.1)", border: "1px solid rgba(168,139,62,0.2)", borderRadius: 12, padding: "9px 12px", display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                      <IconInfo size={15} color={COLORS.gold400} />
                      <div style={{ fontSize: 12.5, color: "rgba(222,198,121,0.9)", fontWeight: 500 }}>{REVIEW_ALERT}</div>
                    </div>
                  </Pop>

                  {/* معلومات السيارة */}
                  <SectionTitle icon={<IconCar size={15} />} text="معلومات السيارة" from={35.14} />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
                    <SummaryItem icon={<IconCar size={14} />} label="الشركة المصنعة" value="تويوتا" from={35.14} />
                    <SummaryItem icon={<IconCar size={14} />} label="النوع/الموديل" value="كامري" from={35.18} />
                    <SummaryItem icon={<IconSettings size={14} />} label="سنة الصنع" value="2020" from={35.22} />
                    <SummaryItem icon={<IconSettings size={14} />} label="رقم الهيكل (VIN)" value="غير محدد" from={35.26} />
                  </div>

                  {/* تفاصيل الطلب */}
                  <SectionTitle icon={<IconSettings size={15} />} text="تفاصيل الطلب" from={35.34} />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
                    <SummaryItem icon={<IconPackage size={14} />} label="نوع الطلب" value="عدة قطع (3)" from={35.34} />
                    <SummaryItem icon={<IconTruck size={14} />} label="الشحن" value={REVIEW_SHIP_VALUE} from={35.38} />
                    <SummaryItem icon={<IconPackage size={14} />} label="عدد القطع" value="3" from={35.42} />
                  </div>

                  {/* تفاصيل القطعة — 3 rows (نوع الشحن pill + وصف + صورة مصغرة لكل قطعة) */}
                  <SectionTitle icon={<IconPackage size={15} />} text="تفاصيل القطعة" from={35.5} />
                  {PARTS.map((p, i) => (
                    <Pop key={p.name} from={35.54 + i * 0.12} dy={8}>
                      <div style={{ background: "#151310", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 13, padding: "10px 12px", marginBottom: 8, position: "relative" }}>
                        <span style={{ position: "absolute", top: 8, left: 12, fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.3)" }}>#{i + 1}</span>
                        <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.gold400, marginBottom: 4 }}>{p.name}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, direction: "rtl" }}>
                          <span style={{ fontSize: 9.5, fontWeight: 700, color: "rgba(255,255,255,0.4)", letterSpacing: 0.5 }}>{SHIP_CLASS_LABEL}</span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 8, border: "1px solid rgba(168,139,62,0.3)", background: "rgba(168,139,62,0.1)", color: "rgba(222,198,121,0.95)", fontSize: 11, fontWeight: 700 }}>
                            <IconTruck size={11} color="rgba(222,198,121,0.9)" />
                            {CLASS_SHORT[p.shipClass]}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
                          <div style={{ flex: 1, fontSize: 11.5, color: "rgba(255,255,255,0.8)", background: "#0F0E0C", padding: 8, borderRadius: 8, direction: "rtl" }}>{p.desc}</div>
                          <div style={{ width: 48, borderRadius: 8, border: "1px solid rgba(255,255,255,0.1)", background: "linear-gradient(135deg, #23201B, #151310)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <IconCamera size={15} color="rgba(196,169,92,0.55)" />
                          </div>
                        </div>
                      </div>
                    </Pop>
                  ))}

                  {/* confirm — full-width (exact platform button) */}
                  <Pop from={35.9} dy={8}>
                    <div
                      style={{
                        width: "100%",
                        padding: "14px 0",
                        borderRadius: 12,
                        background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`,
                        color: "#fff",
                        fontSize: 15,
                        fontWeight: 700,
                        boxShadow: `0 4px 20px rgba(168,139,62,${0.3 + confirmPulse * 0.25})`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 10,
                        transform: `scale(${1 + confirmPulse * 0.01 - (frame >= sec(38.35) ? 0.02 : 0)})`,
                      }}
                    >
                      <IconCheckCircle2 size={17} color="#fff" />
                      تأكيد وإرسال الطلب
                    </div>
                  </Pop>
                </div>
              ) : null}

              {/* click ripples — page-content coordinates */}
              <Ripple x={-642} y={577} at={6.3} />
              <Ripple x={-50} y={336} at={T.toggleClick} />
              <Ripple x={193} y={420} at={T.shipClick} />
              <Ripple x={0} y={1372} at={T.add2} />
              <Ripple x={0} y={1864} at={T.add3} />
              <Ripple x={-634} y={2799} at={34.0} />
              <Ripple x={0} y={1061} at={38.1} />
            </div>
          </div>
        </div>
      </div>

      {/* ═══ success modal — exact real modal ═══ */}
      {oSuccess > 0 ? (
        <AbsoluteFill style={{ opacity: oSuccess }}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(6px)" }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div
              style={{
                width: 400,
                background: "rgba(26,24,20,0.97)",
                border: "1px solid rgba(168,139,62,0.2)",
                borderRadius: 32,
                padding: "28px 24px",
                boxShadow: "0 0 60px rgba(168,139,62,0.15), 0 40px 90px rgba(0,0,0,0.6)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 16,
                transform: `scale(${interpolate(modalPop, [0, 1], [0.94, 1])})`,
                opacity: Math.min(1, modalPop * 1.5),
              }}
            >
              <div style={{ fontSize: 19, fontWeight: 700, color: "#fff" }}>تم إنشاء الطلب بنجاح</div>
              <div style={{ position: "relative", width: 66, height: 66, borderRadius: 999, background: "rgba(168,139,62,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ position: "absolute", inset: -4, borderRadius: 999, border: "2px solid rgba(196,169,92,0.35)", transform: `scale(${1 + Math.sin(frame / 8) * 0.06})`, opacity: 0.5 }} />
                <IconCheck size={32} color={COLORS.gold400} strokeWidth={3} />
              </div>
              <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.8)", fontWeight: 500, textAlign: "center", lineHeight: 1.6, maxWidth: 280 }}>تم تلقي الطلب وجاري تلقي العروض من التجار المسجلين خلال 24 ساعة</div>
              {/* notifications box */}
              <div style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, padding: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <div style={{ background: "rgba(168,139,62,0.1)", padding: 6, borderRadius: 999 }}>
                    <IconBell size={13} color={COLORS.gold400} />
                  </div>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>سيتم إرسال إشعارات العروض عبر:</span>
                </div>
                {[
                  { label: "الواتساب:", value: "+966 5X XXX XXXX", icon: <IconMessageCircle size={15} color="#4ade80" /> },
                  { label: "البريد الإلكتروني:", value: "client@e-tashleh.net", icon: <IconMail size={15} color={COLORS.gold400} /> },
                ].map((row) => (
                  <div key={row.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 10, padding: "8px 10px", marginBottom: 6 }}>
                    <span style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", fontWeight: 700 }}>{row.label}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#fff", direction: "ltr" }}>
                      {row.icon}
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
              {/* موافق — exact modal CTA */}
              <div style={{ position: "relative", width: "100%" }}>
                <div style={{ width: "100%", padding: "12px 0", borderRadius: 14, background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`, color: "#fff", fontSize: 14.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  موافق
                  <IconArrowLeft size={16} color="#fff" />
                </div>
                {/* موافق ripple — centered on the button */}
                <div style={{ position: "absolute", left: "50%", top: "50%", marginLeft: -30, marginTop: -30, width: 60, height: 60, borderRadius: 999, border: `3px solid ${COLORS.gold400}`, opacity: interpolate((frame - sec(40.8)) / 11, [0, 0.2, 1], [0, 0.9, 0], cl), transform: `scale(${interpolate((frame - sec(40.8)) / 11, [0, 1], [0.3, 1.6], cl)})`, pointerEvents: "none" }} />
              </div>
            </div>
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};