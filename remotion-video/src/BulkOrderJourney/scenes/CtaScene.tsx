import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck } from "../../OrderJourney/components/Icons";
import { Billboard, Box3D, GroundDecal } from "../components/Box3D";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Real customer-visible FSM for grouped orders, in order. */
const STEPS: { ar: string; en: string }[] = [
  { ar: "جمع العروض", en: "COLLECTING_OFFERS" },
  { ar: "اختيار الأفضل", en: "AWAITING_SELECTION" },
  { ar: "الدفع", en: "AWAITING_PAYMENT" },
  { ar: "التجهيز", en: "PREPARATION" },
  { ar: "الفحص", en: "VERIFICATION" },
  { ar: "التجميع", en: "READY_FOR_SHIPPING" },
  { ar: "الشحن", en: "SHIPPED" },
  { ar: "التسليم", en: "DELIVERED" },
  { ar: "اكتمل", en: "COMPLETED" },
];

const PULSE_FROM = sec(0.5);
const STEP_GAP = 0.27;
const PULSE_TO = PULSE_FROM + sec(STEP_GAP * (STEPS.length - 1));
const CARD_IN = sec(3.0);
const CLICK_AT = sec(4.25);

/** S-curve layout in world space — first step on the right (RTL reading order). */
const NODES = STEPS.map((_, i) => ({ x: 600 - i * 150, y: Math.sin(i * 0.85) * 95 }));

const pointOnPath = (p: number) => {
  const seg = Math.min(NODES.length - 2, Math.max(0, Math.floor(p)));
  const k = Math.min(1, Math.max(0, p - seg));
  const a = NODES[seg];
  const b = NODES[seg + 1];
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
};

const TITLE_WORDS = [
  { w: "شغل", gold: false },
  { w: "كثير…", gold: false },
  { w: "طلب", gold: true },
  { w: "واحد", gold: true },
  { w: "يكفي", gold: true },
];

/** CTA — مسار الحالات كجزيرة 3D: نبضة ضوء تمشي على 9 منصات وتنوّرها وحدة وحدة،
 *  وبعدها كرت 3D بسماكة حقيقية ينقلب ويطلع، ومؤشر يضغط «ابدأ طلبك المجمع». */
export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pathP = interpolate(frame, [PULSE_FROM, PULSE_TO], [0, NODES.length - 1], cl);
  const pulse = pointOnPath(pathP);
  const tilt = interpolate(frame, [0, PULSE_TO, sec(5.6)], [64, 58, 54], cl);
  const orbit = interpolate(frame, [0, PULSE_TO, sec(5.6)], [-14, 6, 10], { ...cl, easing: Easing.inOut(Easing.sin) });

  const cardSp = spring({ frame: frame - CARD_IN, fps, config: { damping: 14, stiffness: 110 } });
  const cursorP = interpolate(frame, [sec(3.6), CLICK_AT], [0, 1], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const pressT = frame - CLICK_AT;
  const press = pressT >= 0 && pressT < 8 ? Math.sin((pressT / 8) * Math.PI) : 0;
  const ripple = interpolate(pressT, [0, 20], [0, 1], cl);
  const clicked = pressT >= 0;
  const btnPulse = clicked ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* العنوان — كلمة كلمة */}
      <div style={{ textAlign: "center", zIndex: 10 }}>
        <div style={{ display: "flex", gap: 14, justifyContent: "center", fontSize: 54, fontWeight: 900, letterSpacing: "-0.02em" }}>
          {TITLE_WORDS.map((t, i) => {
            const sp = spring({ frame: frame - 3 - i * 3, fps, config: { damping: 14, stiffness: 160 } });
            return (
              <span key={t.w} style={{ display: "inline-block", color: t.gold ? COLORS.gold400 : "#fff", opacity: sp, transform: `translateY(${interpolate(sp, [0, 1], [40, 0])}px) rotateX(${interpolate(sp, [0, 1], [70, 0])}deg)`, filter: `blur(${interpolate(sp, [0, 1], [8, 0])}px)`, textShadow: t.gold ? `0 0 30px ${COLORS.goldGlow}` : "none" }}>
                {t.w}
              </span>
            );
          })}
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: "rgba(255,255,255,0.55)", marginTop: 8, opacity: interpolate(frame, [sec(0.4), sec(0.8)], [0, 1], cl) }}>
          من 2 لين 10 قطع — كل قطعة لها عرضها ودفعتها وفحصها… وتوصلك كلها بشحنة وحدة
        </div>
      </div>

      {/* جزيرة المسار 3D */}
      <div style={{ position: "relative", width: 1600, height: 380, perspective: 1300, perspectiveOrigin: "50% 20%" }}>
        <div style={{ position: "absolute", left: "50%", top: "52%", width: 0, height: 0, transformStyle: "preserve-3d", transform: `scale3d(0.82, 0.82, 0.82) rotateX(${tilt}deg) rotateZ(${orbit}deg)` }}>
          {/* قاعدة الجزيرة */}
          <Box3D
            x={0}
            y={0}
            z={-40}
            sx={1500}
            sy={420}
            sz={40}
            faces={{
              top: { borderRadius: 30, background: "radial-gradient(ellipse at 50% 50%, rgba(196,169,92,0.07), rgba(15,14,12,0.9) 70%)", border: "1px solid rgba(196,169,92,0.25)" },
              front: { background: "linear-gradient(180deg, rgba(196,169,92,0.35), rgba(20,18,14,0.95))" },
              left: { background: "linear-gradient(180deg, rgba(196,169,92,0.25), rgba(20,18,14,0.95))" },
              right: { background: "linear-gradient(180deg, rgba(196,169,92,0.25), rgba(20,18,14,0.95))" },
            }}
          />

          {/* وصلات المسار */}
          {NODES.slice(0, -1).map((a, i) => {
            const b = NODES[i + 1];
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
            const fill = Math.min(1, Math.max(0, pathP - i));
            return (
              <div key={i} style={{ position: "absolute", left: 0, top: -3, width: len, height: 6, transformOrigin: "0 50%", transform: `translate3d(${a.x}px, ${a.y}px, 2px) rotateZ(${ang}deg)`, background: "rgba(255,255,255,0.08)", borderRadius: 3 }}>
                <div style={{ width: `${fill * 100}%`, height: "100%", borderRadius: 3, background: `linear-gradient(90deg, ${COLORS.gold400}, ${COLORS.cyan})`, boxShadow: `0 0 14px ${COLORS.cyan}` }} />
              </div>
            );
          })}

          {/* المنصات */}
          {NODES.map((n, i) => {
            const litAt = PULSE_FROM + sec(STEP_GAP * i);
            const pop = spring({ frame: frame - litAt, fps, config: { damping: 9, stiffness: 220 } });
            const lit = frame >= litAt;
            const last = i === NODES.length - 1;
            const accent = last ? COLORS.emerald : COLORS.gold400;
            return (
              <React.Fragment key={STEPS[i].en}>
                {lit ? <GroundDecal x={n.x} y={n.y} z={1} w={170} h={170} style={{ borderRadius: "50%", background: `radial-gradient(circle, ${last ? "rgba(34,197,94,0.35)" : "rgba(196,169,92,0.32)"} 0%, transparent 70%)` }} /> : null}
                <Box3D
                  x={n.x}
                  y={n.y}
                  z={pop * 22}
                  sx={92}
                  sy={92}
                  sz={20}
                  faces={{
                    top: { borderRadius: 14, background: lit ? `linear-gradient(135deg, ${accent}, ${last ? "#047857" : "#7a6128"})` : "linear-gradient(135deg, #24211c, #171512)", border: `2px solid ${lit ? accent : "rgba(255,255,255,0.12)"}`, boxShadow: lit ? `0 0 30px ${last ? "rgba(34,197,94,0.6)" : COLORS.goldGlow}` : "none" },
                    front: { background: lit ? "linear-gradient(180deg, #5c4a1f, #2a2210)" : "#141210" },
                    left: { background: lit ? "#3d3115" : "#100e0c" },
                    right: { background: lit ? "#3d3115" : "#100e0c" },
                  }}
                  content={{
                    top: (
                      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {lit ? <IconCheck size={36} strokeWidth={3.5} color="#fff" /> : <span style={{ fontSize: 30, fontWeight: 900, color: "rgba(255,255,255,0.25)" }}>{i + 1}</span>}
                      </div>
                    ),
                  }}
                />
                <Billboard x={n.x} y={n.y} z={70 + pop * 22} tilt={tilt} orbit={orbit} scale={1.4}>
                  <div style={{ textAlign: "center", opacity: lit ? 1 : 0.35, transform: `translateY(${(1 - Math.min(1, pop)) * 10}px)` }}>
                    <div style={{ fontSize: 14, fontWeight: 900, color: lit ? "#fff" : "rgba(255,255,255,0.5)" }}>{STEPS[i].ar}</div>
                    <div style={{ fontSize: 8.5, fontWeight: 800, color: "rgba(255,255,255,0.35)", fontFamily: "ui-monospace, monospace" }}>{STEPS[i].en}</div>
                  </div>
                </Billboard>
              </React.Fragment>
            );
          })}

          {/* نبضة الضوء اللي تمشي على المسار */}
          {frame >= PULSE_FROM - 4 && frame <= PULSE_TO + 10 ? (
            <Billboard x={pulse.x} y={pulse.y} z={34} tilt={tilt} orbit={orbit}>
              <div style={{ width: 30, height: 30, borderRadius: 999, background: "radial-gradient(circle, #fff 0%, rgba(196,169,92,0.9) 35%, transparent 70%)", boxShadow: `0 0 40px ${COLORS.cyan}, 0 0 80px rgba(196,169,92,0.5)`, transform: "translateY(15px)" }} />
            </Billboard>
          ) : null}
        </div>
      </div>

      {/* كرت الـCTA — 3D بسماكة حقيقية */}
      <div style={{ position: "relative", perspective: 1200, marginTop: -10, height: 120, zIndex: 10, opacity: Math.min(1, cardSp * 3) }}>
        <div style={{ position: "relative", transformStyle: "preserve-3d", transform: `rotateX(${interpolate(cardSp, [0, 1], [-85, 8])}deg) translateY(${interpolate(cardSp, [0, 1], [60, 0])}px)` }}>
          {/* طبقات السماكة */}
          {[6, 5, 4, 3, 2, 1].map((d) => (
            <div key={d} style={{ position: "absolute", inset: 0, borderRadius: 22, transform: `translateZ(${-d * 3}px)`, background: `rgba(${80 - d * 6},${64 - d * 5},${28 - d * 2},1)`, border: "1px solid rgba(196,169,92,0.3)" }} />
          ))}
          <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 26, padding: "20px 30px", borderRadius: 22, background: "linear-gradient(160deg, #1f1b14, #14120e)", border: "1.5px solid rgba(196,169,92,0.55)", boxShadow: `0 30px 70px rgba(0,0,0,0.6), 0 0 ${40 + btnPulse * 20}px ${COLORS.goldGlow}` }}>
            <span style={{ fontSize: 20, fontWeight: 900, color: "rgba(255,255,255,0.9)" }}>جاهز تريّح راسك؟</span>
            <div style={{ position: "relative", padding: "15px 38px", borderRadius: 14, background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`, color: "#fff", fontSize: 18, fontWeight: 900, boxShadow: `0 ${8 - press * 6}px 0 #6b5420, 0 10px 30px rgba(168,139,62,${0.35 + btnPulse * 0.25})`, transform: `translateY(${press * 6}px)`, overflow: "hidden" }}>
              ابدأ طلبك المجمع الحين
              {clicked && ripple < 1 ? <div style={{ position: "absolute", left: "50%", top: "50%", width: 300, height: 300, marginLeft: -150, marginTop: -150, borderRadius: "50%", background: "rgba(255,255,255,0.35)", transform: `scale(${ripple})`, opacity: 1 - ripple }} /> : null}
            </div>
            <span style={{ fontSize: 17, fontWeight: 900, color: COLORS.cyan, fontFamily: "ui-monospace, monospace", direction: "ltr", textShadow: clicked ? `0 0 18px ${COLORS.cyan}` : "none" }}>e-tashleh.net</span>
          </div>
        </div>

        {/* المؤشر */}
        {frame >= sec(3.6) ? (
          <svg width={34} height={34} viewBox="0 0 24 24" style={{ position: "absolute", left: interpolate(cursorP, [0, 1], [620, 300]), top: interpolate(cursorP, [0, 1], [190, 52]) + press * 3, transform: `scale(${1 - press * 0.15})`, filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.6))", zIndex: 12 }}>
            <path d="M4 2 L4 19 L8.5 14.8 L11.6 21.5 L14.4 20.2 L11.3 13.6 L17.5 13.6 Z" fill="#fff" stroke="#111" strokeWidth={1.3} strokeLinejoin="round" />
          </svg>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};