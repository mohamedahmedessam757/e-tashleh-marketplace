import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconLock, IconTruck } from "../../OrderGuarantee/components/Icons";
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBell,
  IconCalendar,
  IconCamera,
  IconCar,
  IconCheck,
  IconCheckCircle2,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconHash,
  IconHelpCircle,
  IconInfo,
  IconMail,
  IconMessageCircle,
  IconPackage,
  IconSettings,
  IconUploadCloud,
  IconVideo,
} from "../components/Icons";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * CreateOrderScene — 1:1 recreation of the live «إنشاء طلب جديد» wizard on
 * e-tashleh.net (3 steps: السيارة → القطعة → المراجعة — preferences step is
 * currently disabled on the platform). Every label, placeholder, cascade
 * shipping-class question and button uses the exact production copy.
 * The camera dives onto each field while the customer types into it.
 */

// ─── step windows (local seconds) ───────────────────────────────────────────
const W = {
  vehicleIn: 0.55,
  vehicleOut: 6.0,
  partIn: 6.15,
  partOut: 19.4,
  reviewIn: 19.5,
  success: 23.1,
} as const;

const STEP_TITLES = ["السيارة", "القطعة", "المراجعة"] as const;

// exact production strings
const VEH_INFO =
  "يرجى التأكد من اختيار نوع السيارة وسنة الصنع بدقة لضمان حصولك على قطع الغيار المناسبة تماماً لسيارتك.";
const NAME_PH = "مثال: صدام أمامي، قير، مكينة...";
const DESC_PH = "اذكر أي تفاصيل إضافية تساعد في تحديد القطعة بدقة... (إجباري)";
const NOTES_PH = "أي تفاصيل إضافية...";
const VIN_PH = "أدخل الـ 17 رقم";
const PART_NAME = "صدام أمامي";
const PART_DESC = "صدام أمامي لتويوتا كامري 2020 — بحالة جيدة بدون كسر";
const Q_ENGINE = "هل القطعه مكينه - محرك - Engine ؟";
const Q_GEARBOX = "هل القطعه ناقل حركه - قير - جيربوكس - قير بوكس - Domination ؟";
const Q_OTHER = "هل القطعه أخرى غير ذالك ؟";
const DISC_1 = "- يرجى ارفاق صوره او فيديو واضح للطلب كمرجع رسمى عند أى نزاع مع التاجر .";
const DISC_2 = "- اذا لم تتوفر صوره او فيديو يمكن رفع صوره فارغه مع العلم ان العميل يتحمل المسؤليه بذلك ويقر .";
const WARNING =
  "تحذير: يحظر إرسال أرقام التواصل أو الحسابات الشخصية في وصف القطعة أو الملاحظات، وإلا سيتم حظر الحساب.";

// ─── page scroll (real window scroll while filling the long part form) ─────
const useScrollY = (frame: number) => {
  if (frame < sec(13.35)) return 0;
  if (frame < sec(13.8)) return interpolate(frame, [sec(13.35), sec(13.8)], [0, -260], cl);
  if (frame < sec(19.4)) return -260;
  if (frame < sec(19.75)) return interpolate(frame, [sec(19.4), sec(19.75)], [-260, 0], cl);
  return 0;
};

// ─── tiny helpers ───────────────────────────────────────────────────────────
const usePop = (from: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - sec(from), fps, config: { damping: 17, stiffness: 130 } });
};

const Pop: React.FC<{ from: number; children: React.ReactNode; dy?: number; style?: React.CSSProperties }> = ({
  from,
  children,
  dy = 12,
  style,
}) => {
  const p = usePop(from);
  if (p <= 0.001) return null;
  return (
    <div style={{ opacity: Math.min(1, p * 1.4), transform: `translateY(${interpolate(p, [0, 1], [dy, 0])}px)`, ...style }}>
      {children}
    </div>
  );
};

/** Typewriter — placeholder until `from`, then types `text` char by char with a caret. */
const Typed: React.FC<{
  text: string;
  from: number;
  fpChar?: number;
  placeholder: string;
  size: number;
  color?: string;
}> = ({ text, from, fpChar = 3, placeholder, size, color = "#fff" }) => {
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

const FieldLabel: React.FC<{ text: string; required?: boolean; optional?: boolean; help?: boolean; gold?: boolean; from: number }> = ({
  text,
  required,
  optional,
  help,
  gold,
  from,
}) => (
  <Pop from={from} dy={6}>
    <div style={{ fontSize: 13, fontWeight: 600, color: gold ? "rgba(222,198,121,0.95)" : "rgba(255,255,255,0.8)", marginBottom: 4, display: "flex", alignItems: "center", gap: 5, direction: "rtl" }}>
      <span>{text}</span>
      {required ? <span style={{ color: "#f87171" }}>*</span> : null}
      {optional ? <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 11 }}>(اختياري)</span> : null}
      {help ? <IconHelpCircle size={13} color="rgba(196,169,92,0.65)" /> : null}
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

/** Click ripple — expanding ring in card coordinates (stage center relative). */
const CARD_TOP = -245; // wizard card top edge in stage coords (pre-scroll)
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

// ─── shipping-class cascade (exact ShippingClassQuestions behaviour) ────────
const YesNo: React.FC<{ q: string; yes: boolean | null; no: boolean | null; from: number }> = ({
  q,
  yes,
  no,
  from,
}) => {
  return (
    <Pop from={from} dy={8}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600, color: "rgba(255,255,255,0.9)", direction: "rtl" }}>{q}</div>
        <div style={{ display: "flex", gap: 8, direction: "rtl" }}>
          <div
            style={{
              minWidth: 64,
              textAlign: "center",
              padding: "4px 18px",
              borderRadius: 10,
              fontSize: 12.5,
              fontWeight: 700,
              border: `1px solid ${yes ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
              background: yes ? COLORS.gold : "rgba(255,255,255,0.05)",
              color: yes ? "#000" : "rgba(255,255,255,0.7)",
              boxShadow: yes ? "0 0 16px rgba(212,175,55,0.35)" : "none",
            }}
          >
            نعم
          </div>
          <div
            style={{
              minWidth: 64,
              textAlign: "center",
              padding: "4px 18px",
              borderRadius: 10,
              fontSize: 12.5,
              fontWeight: 700,
              border: `1px solid ${no ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)"}`,
              background: no ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.05)",
              color: no ? "#fff" : "rgba(255,255,255,0.7)",
            }}
          >
            لا
          </div>
        </div>
      </div>
    </Pop>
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

// ─── main scene ─────────────────────────────────────────────────────────────
export const CreateOrderScene: React.FC = () => {
  const frame = useCurrentFrame();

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
  const nodeDone = [frame >= sec(6.05), frame >= sec(19.25), false];
  const nodeActive = [
    frame >= sec(W.vehicleIn) && frame < sec(6.05),
    frame >= sec(W.partIn) && frame < sec(19.25),
    frame >= sec(W.reviewIn),
  ];
  const progress =
    frame < sec(0.7) ? 0 : frame < sec(6.05) ? interpolate(frame, [sec(0.7), sec(6.05)], [0, 0.5], cl) : frame < sec(19.25) ? interpolate(frame, [sec(6.3), sec(19.25)], [0.5, 1], cl) : 1;

  // cascade answers (engine→لا, gearbox→لا, other→نعم = "standard")
  const cascade = {
    q1: { yes: null as boolean | null, no: frame >= sec(16.3) },
    q2: { yes: null as boolean | null, no: frame >= sec(16.7) },
    q3: { yes: frame >= sec(17.1), no: null as boolean | null },
  };

  // beats
  const attachIn = frame >= sec(12.9);
  const nextPulse = frame >= sec(18.9) ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;
  const confirmPulse = frame >= sec(22.5) ? Math.sin(frame / 7) * 0.5 + 0.5 : 0;
  const clickFlash = interpolate(frame, [sec(22.85), sec(23.0), sec(23.2)], [0, 1, 0], cl);
  const modalPop = spring({ frame: frame - sec(W.success), fps: 30, config: { damping: 15, stiffness: 140 } });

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
            <IconLock size={13} color="rgba(255,255,255,0.4)" />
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

            {/* stepper — 3 steps (preferences disabled on platform) */}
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

            {/* main wizard card — grows with content like the real form */}
            <div style={{ background: "#1A1814", border: "1px solid rgba(168,139,62,0.1)", borderRadius: 20, padding: 24, minHeight: 620, position: "relative", boxShadow: "inset 0 1px 1px rgba(255,255,255,0.06)" }}>
              {/* ═══ STEP 1 — السيارة (exact fields) ═══ */}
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
                            <Typed text="تويوتا" from={1.5} fpChar={7.5} placeholder="اكتب اسم الشركة أو اختر من القائمة" size={14.5} />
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
                            <Typed text="كامري" from={3.15} fpChar={6} placeholder="اكتب نوع السيارة أو اختر من القائمة" size={14.5} />
                          </div>
                          <IconChevronDown size={14} color="rgba(255,255,255,0.35)" />
                        </div>
                      </Pop>
                    </div>
                    {/* سنة الصنع */}
                    <div>
                      <FieldLabel text="سنة الصنع" required from={0.95} />
                      <Pop from={0.95} dy={6}>
                        <div style={{ position: "relative" }}>
                          <div style={inputBox(true)}>
                            <IconCalendar size={16} color={COLORS.gold} />
                            <div style={{ flex: 1 }}>
                              <Typed text="2020" from={4.8} fpChar={4.5} placeholder="مثال: 2020" size={14.5} />
                            </div>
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

              {/* ═══ STEP 2 — القطعة (exact fields, single flow) ═══ */}
              {oPart > 0 ? (
                <div style={{ opacity: oPart, transform: slideIn(W.partIn) }}>
                  <div style={{ textAlign: "center", marginBottom: 8 }}>
                    <div style={{ fontSize: 17, fontWeight: 700, color: "#fff" }}>القطعة</div>
                    <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.6)" }}>أدخل تفاصيل القطع المطلوبة بدقة</div>
                  </div>

                  {/* request-type toggle — «قطعة واحدة» selected */}
                  <Pop from={6.3} dy={6}>
                    <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
                      <div style={{ background: "rgba(255,255,255,0.05)", padding: 3, borderRadius: 10, display: "flex", gap: 3, border: "1px solid rgba(255,255,255,0.1)" }}>
                        <div style={{ padding: "4px 16px", borderRadius: 8, background: COLORS.gold, color: "#000", fontSize: 12, fontWeight: 500, boxShadow: "0 6px 18px rgba(168,139,62,0.35)" }}>قطعة واحدة</div>
                        <div style={{ padding: "4px 16px", borderRadius: 8, color: "rgba(255,255,255,0.6)", fontSize: 12, fontWeight: 500 }}>عدة قطع (حتى 10)</div>
                      </div>
                    </div>
                  </Pop>

                  {/* shipping method — fixed for single */}
                  <Pop from={6.4} dy={6}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, marginTop: 8 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 500, color: "rgba(255,255,255,0.8)" }}>
                        طريقة الشحن <span style={{ color: "#f87171" }}>*</span>
                      </div>
                      <div style={{ padding: "8px 18px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.6)", display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, fontWeight: 500 }}>
                        <IconTruck size={14} color="rgba(255,255,255,0.6)" />
                        شحن كل قطعة لوحدها
                      </div>
                    </div>
                  </Pop>

                  {/* part card */}
                  <Pop from={6.5} dy={8}>
                    <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 14, padding: 12, marginTop: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                        <span style={{ background: COLORS.gold, color: "#000", fontSize: 10.5, fontWeight: 700, width: 18, height: 18, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center" }}>1</span>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: "#fff" }}>بيانات القطعة</span>
                      </div>

                      {/* اسم القطعة المطلوبة */}
                      <FieldLabel text="اسم القطعة المطلوبة" required gold from={6.6} />
                      <Pop from={6.6} dy={6}>
                        <div style={{ ...inputBox(true), height: 36, marginBottom: 10 }}>
                          <div style={{ flex: 1 }}>
                            <Typed text={PART_NAME} from={7.75} fpChar={4.2} placeholder={NAME_PH} size={14.5} />
                          </div>
                        </div>
                      </Pop>

                      {/* وصف تفصيلي */}
                      <FieldLabel text="وصف تفصيلي" required gold from={9.3} />
                      <Pop from={9.3} dy={6}>
                        <div style={{ background: "rgba(0,0,0,0.2)", border: `1px solid ${frame >= sec(9.2) ? COLORS.gold : "rgba(255,255,255,0.1)"}`, borderRadius: 12, padding: "8px 12px", minHeight: 36, marginBottom: 10, direction: "rtl" }}>
                          <Typed text={PART_DESC} from={10.0} fpChar={0.95} placeholder={DESC_PH} size={12.5} color="rgba(255,255,255,0.9)" />
                        </div>
                      </Pop>

                      {/* ملاحظات (اختياري) */}
                      <FieldLabel text="ملاحظات (اختياري)" gold from={12.0} />
                      <Pop from={12.0} dy={6}>
                        <div style={{ background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: "6px 12px", minHeight: 26, marginBottom: 10, direction: "rtl" }}>
                          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.22)", fontWeight: 600 }}>{NOTES_PH}</span>
                        </div>
                      </Pop>

                      {/* صور القطعة */}
                      <FieldLabel text="صور القطعة" required gold from={12.15} />
                      <Pop from={12.15} dy={6}>
                        <div style={{ display: "flex", gap: 10, marginBottom: 10, direction: "rtl" }}>
                          <div style={{ width: 54, height: 54, borderRadius: 10, border: "2px dashed rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
                            <IconUploadCloud size={16} color="rgba(255,255,255,0.2)" />
                            <span style={{ fontSize: 8.5, color: "rgba(255,255,255,0.4)" }}>رفع صورة</span>
                          </div>
                          <div style={{ width: 54, height: 54, borderRadius: 10, border: "2px dashed rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
                            <IconCamera size={16} color="rgba(255,255,255,0.2)" />
                            <span style={{ fontSize: 8.5, color: "rgba(255,255,255,0.4)" }}>تصوير مباشر</span>
                          </div>
                          {attachIn ? (
                            <div style={{ width: 54, height: 54, borderRadius: 10, background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden", position: "relative" }}>
                              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #2b2b28, #1a1a17 60%, #232320)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <IconCar size={22} color="rgba(196,169,92,0.55)" />
                              </div>
                              <div style={{ position: "absolute", bottom: 2, left: 2, fontSize: 7, fontWeight: 700, color: "#4ade80", background: "rgba(34,197,94,0.12)", borderRadius: 999, padding: "1px 4px" }}>تم الإرفاق</div>
                            </div>
                          ) : null}
                        </div>
                      </Pop>

                      {/* فيديو توضيحي (اختياري) */}
                      <FieldLabel text="فيديو توضيحي (اختياري)" gold from={12.3} />
                      <Pop from={12.3} dy={6}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, direction: "rtl" }}>
                          <IconVideo size={13} color={COLORS.gold} />
                          <div style={{ flex: 1, height: 28, borderRadius: 8, border: "2px dashed rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                            <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>اضغط لرفع فيديو</span>
                            <span style={{ fontSize: 8.5, color: "rgba(255,255,255,0.2)" }}>Max 50MB</span>
                          </div>
                        </div>
                      </Pop>

                      {/* media disclaimer — exact copy */}
                      <Pop from={14.4} dy={8}>
                        <div style={{ background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 12, padding: "8px 12px", marginBottom: 10, display: "flex", gap: 8, alignItems: "flex-start" }}>
                          <IconInfo size={13} color={COLORS.blue} />
                          <div style={{ fontSize: 10.5, color: "rgba(196,169,92,0.85)", lineHeight: 1.55, fontWeight: 700 }}>
                            <div>{DISC_1}</div>
                            <div>{DISC_2}</div>
                          </div>
                        </div>
                      </Pop>

                      {/* تصنيف نوع الشحن — exact cascade (نعم/لا) */}
                      <Pop from={15.35} dy={8}>
                        <div style={{ width: "100%", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)", borderRadius: 14, padding: 12, marginBottom: 10 }}>
                          <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(196,169,92,0.8)", letterSpacing: 1, marginBottom: 8 }}>تصنيف نوع الشحن (إلزامي)</div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            <YesNo q={Q_ENGINE} yes={cascade.q1.yes} no={cascade.q1.no} from={16.0} />
                            {cascade.q1.no ? <YesNo q={Q_GEARBOX} yes={cascade.q2.yes} no={cascade.q2.no} from={16.4} /> : null}
                            {cascade.q2.no ? <YesNo q={Q_OTHER} yes={cascade.q3.yes} no={cascade.q3.no} from={16.8} /> : null}
                          </div>
                        </div>
                      </Pop>

                      {/* warning — exact copy */}
                      <Pop from={17.75} dy={8}>
                        <div style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: 12, padding: "7px 12px", display: "flex", alignItems: "center", gap: 8 }}>
                          <IconAlertTriangle size={14} color={COLORS.amber} />
                          <div style={{ fontSize: 10.5, color: "rgba(253,230,138,0.9)", fontWeight: 500 }}>{WARNING}</div>
                        </div>
                      </Pop>
                    </div>
                  </Pop>

                  {/* nav — التالي pulse + click */}
                  <Pop from={6.7} dy={6}>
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

              {/* ═══ STEP 3 — المراجعة (exact ReviewStep layout) ═══ */}
              {oReview > 0 ? (
                <div style={{ opacity: oReview, transform: slideIn(W.reviewIn) }}>
                  {/* gold alert — exact copy */}
                  <Pop from={19.5} dy={8}>
                    <div style={{ background: "rgba(168,139,62,0.1)", border: "1px solid rgba(168,139,62,0.2)", borderRadius: 12, padding: "9px 12px", display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                      <IconInfo size={15} color={COLORS.gold400} />
                      <div style={{ fontSize: 12.5, color: "rgba(222,198,121,0.9)", fontWeight: 500 }}>يرجى مراجعة تفاصيل طلبك بدقة قبل التأكيد</div>
                    </div>
                  </Pop>

                  {/* معلومات السيارة */}
                  <SectionTitle icon={<IconCar size={15} />} text="معلومات السيارة" from={19.54} />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
                    <SummaryItem icon={<IconCar size={14} />} label="الشركة المصنعة" value="تويوتا" from={19.54} />
                    <SummaryItem icon={<IconCar size={14} />} label="النوع/الموديل" value="كامري" from={19.58} />
                    <SummaryItem icon={<IconSettings size={14} />} label="سنة الصنع" value="2020" from={19.62} />
                    <SummaryItem icon={<IconSettings size={14} />} label="رقم الهيكل (VIN)" value="غير محدد" from={19.66} />
                  </div>

                  {/* تفاصيل الطلب */}
                  <SectionTitle icon={<IconSettings size={15} />} text="تفاصيل الطلب" from={19.7} />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
                    <SummaryItem icon={<IconPackage size={14} />} label="نوع الطلب" value="قطعة واحدة" from={19.7} />
                    <SummaryItem icon={<IconTruck size={14} />} label="الشحن" value="(قطعة واحدة) شحن كل قطعة لوحدها" from={19.74} />
                  </div>

                  {/* تفاصيل القطعة */}
                  <SectionTitle icon={<IconPackage size={15} />} text="تفاصيل القطعة" from={19.78} />
                  <Pop from={19.8} dy={8}>
                    <div style={{ background: "#151310", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, padding: 12, position: "relative", marginBottom: 14 }}>
                      <span style={{ position: "absolute", top: 10, left: 12, fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.3)" }}>#1</span>
                      <div style={{ fontSize: 14.5, fontWeight: 700, color: COLORS.gold400, marginBottom: 6 }}>{PART_NAME}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, direction: "rtl" }}>
                        <span style={{ fontSize: 9.5, fontWeight: 700, color: "rgba(255,255,255,0.4)" }}>نوع الشحن</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 8, border: "1px solid rgba(168,139,62,0.3)", background: "rgba(168,139,62,0.1)", color: "rgba(222,198,121,0.95)", fontSize: 10.5, fontWeight: 700 }}>
                          <IconTruck size={11} />
                          أخرى (شحن عادي)
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)", background: "#0F0E0C", padding: 9, borderRadius: 9, direction: "rtl" }}>{PART_DESC}</div>
                    </div>
                  </Pop>

                  {/* confirm — full-width (exact platform button) */}
                  <Pop from={19.92} dy={8}>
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
                        transform: `scale(${1 + confirmPulse * 0.01 - (frame >= sec(22.85) ? 0.02 : 0)})`,
                      }}
                    >
                      <IconCheckCircle2 size={17} color="#fff" />
                      تأكيد وإرسال الطلب
                    </div>
                  </Pop>
                </div>
              ) : null}

              {/* click ripples — page-content coordinates */}
              <Ripple x={661} y={215} at={12.9} />
              <Ripple x={580} y={465} at={16.3} />
              <Ripple x={580} y={520} at={16.7} />
              <Ripple x={644} y={575} at={17.1} />
              <Ripple x={-640} y={690} at={19.25} />
              <Ripple x={0} y={272} at={22.85} />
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
              <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.8)", fontWeight: 500, textAlign: "center", lineHeight: 1.6, maxWidth: 270 }}>تم تلقي الطلب وجاري تلقي العروض من التجار المسجلين خلال 24 ساعة</div>
              {/* countdown box */}
              <div style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: "12px 16px", textAlign: "center" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(196,169,92,0.8)", marginBottom: 6 }}>الوقت المتبقي لاستلام العروض:</div>
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 12, direction: "ltr" }}>
                  {[
                    ["23", "س"],
                    ["59", "د"],
                    ["58", "ث"],
                  ].map(([v, u], i) => (
                    <React.Fragment key={u}>
                      {i > 0 ? <span style={{ fontSize: 18, color: "rgba(255,255,255,0.2)", fontWeight: 700 }}>:</span> : null}
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <span style={{ fontSize: 21, fontWeight: 700, color: COLORS.gold400, fontFamily: "ui-monospace, monospace" }}>{v}</span>
                        <span style={{ fontSize: 10, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>{u}</span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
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
              <div style={{ width: "100%", padding: "13px 0", borderRadius: 12, background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`, color: "#fff", fontSize: 16, fontWeight: 700, textAlign: "center", boxShadow: "0 4px 18px rgba(168,139,62,0.4)", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
                موافق
                <IconArrowLeft size={17} color="#fff" />
              </div>
            </div>
          </div>
          {/* موافق ripple — screen coordinates */}
          <div style={{ position: "absolute", left: 960 - 30, top: 205 + 540 - 30, width: 60, height: 60, borderRadius: 999, border: `3px solid ${COLORS.gold400}`, opacity: interpolate((frame - sec(24.9)) / 11, [0, 0.2, 1], [0, 0.9, 0], cl), transform: `scale(${interpolate((frame - sec(24.9)) / 11, [0, 1], [0.3, 1.6], cl)})`, pointerEvents: "none" }} />
        </AbsoluteFill>
      ) : null}

      {/* click flash on confirm */}
      {clickFlash > 0 ? <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 55%, rgba(196,169,92,${0.35 * clickFlash}) 0%, transparent 55%)`, pointerEvents: "none" }} /> : null}
    </AbsoluteFill>
  );
};