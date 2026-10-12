import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { IconCheckCircle2, IconPackage } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { IconShield } from "../../OrderGuarantee/components/Icons";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const ROWS = [
  { part: "مكينة كامري", merchant: "معرض الرياض للتشاليح", price: 4500 },
  { part: "صدام أمامي", merchant: "تشليح الدمام", price: 850 },
  { part: "قير أوتوماتيك", merchant: "ورشة الخليج", price: 2300 },
];

const APPEAR_T = [0.5, 0.85, 1.2];      // دخول كروت الدفع — كل قطعة لحالها
const PAY_T = [2.2, 2.75, 3.3];         // ضغطة الدفع لكل قطعة — منفصلة
const FLIP_T = [4.0, 4.3, 4.6];         // انقلاب الكارت لخزنة escrow خاصة فيها
const FLIP_HALF = 0.225;

/** Pay — كل قطعة ليها دفعة لحالها (3 دفعات منفصلة — مش مبلغ مجمع)،
 *  وكل دفعة تنحفظ في خزنة escrow خاصة بالقطعة — ولا تاجر يستلم غير بعد التأكيد. 2.5D. */
export const PayScene: React.FC = () => {
  const frame = useCurrentFrame();

  /** طبقة عمق */
  const orbs = [
    { x: -600, y: -200, s: 120, o: 0.09, d: 0 },
    { x: 620, y: 240, s: 100, o: 0.07, d: 2.6 },
    { x: 480, y: -280, s: 80, o: 0.06, d: 4.4 },
  ];

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26, fontFamily: FONT_STACK, direction: "rtl", perspective: 1300 }}>
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {orbs.map((o, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: o.s,
              height: o.s,
              borderRadius: 999,
              background: `radial-gradient(circle, rgba(196,169,92,${o.o}) 0%, transparent 70%)`,
              transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y + Math.sin(frame / 48 + o.d) * 12}px))`,
              filter: "blur(2px)",
            }}
          />
        ))}
      </AbsoluteFill>

      <div style={{ fontSize: 30, fontWeight: 900, color: "#fff", transform: "translateZ(60px)" }}>
        كل قطعة — لها <span style={{ color: COLORS.gold400 }}>دفعة لحالها</span>
      </div>

      {/* ═══ 3 كروت دفع منفصلة — كل قطعة تندفع وتنحفظ لوحدها ═══ */}
      <div style={{ display: "flex", gap: 26, alignItems: "stretch", transformStyle: "preserve-3d" }}>
        {ROWS.map((r, i) => {
          const inP = interpolate(frame, [sec(APPEAR_T[i]), sec(APPEAR_T[i] + 0.35)], [0, 1], cl);
          const paid = frame >= sec(PAY_T[i]);
          const payP = interpolate(frame, [sec(PAY_T[i]), sec(PAY_T[i] + 0.22)], [0, 1], cl);
          const btnPulse = !paid && frame >= sec(PAY_T[i] - 0.9) ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;
          /** ring ذهبي حول الكارت لحظة الدفع */
          const ring = interpolate(frame, [sec(PAY_T[i]), sec(PAY_T[i] + 0.5)], [0.85, 0], cl);
          /** انقلاب scaleX — النص يتبدل في المنتصف */
          const flipIn = interpolate(frame, [sec(FLIP_T[i]), sec(FLIP_T[i] + FLIP_HALF)], [1, 0], cl);
          const flipOut = interpolate(frame, [sec(FLIP_T[i] + FLIP_HALF), sec(FLIP_T[i] + FLIP_HALF * 2)], [0, 1], cl);
          const scaleX = frame < sec(FLIP_T[i] + FLIP_HALF) ? flipIn : flipOut;
          const showBack = frame >= sec(FLIP_T[i] + FLIP_HALF);
          const locked = frame >= sec(FLIP_T[i] + FLIP_HALF * 2);
          const mid = i === 1;

          return (
            <div
              key={r.part}
              style={{
                width: 330,
                padding: "18px 18px 16px",
                borderRadius: 18,
                background: "rgba(255,255,255,0.045)",
                border: `1px solid ${locked ? `${COLORS.emerald}66` : paid ? `${COLORS.gold}55` : "rgba(255,255,255,0.12)"}`,
                boxShadow: locked
                  ? `0 0 40px ${COLORS.emerald}30, 0 24px 60px rgba(0,0,0,0.5)`
                  : ring > 0
                    ? `0 0 ${28 + ring * 34}px rgba(196,169,92,${0.16 + ring * 0.3}), 0 24px 60px rgba(0,0,0,0.5)`
                    : "0 24px 60px rgba(0,0,0,0.5)",
                direction: "rtl",
                transformStyle: "preserve-3d",
                opacity: inP,
                transform: `translateZ(${mid ? 46 : 0}px) rotateY(${mid ? 0 : i === 0 ? 4 : -4}deg) translateY(${Math.sin(frame / 44 + i * 2.0) * 5 + interpolate(inP, [0, 1], [26, 0])}px) scale(${interpolate(inP, [0, 1], [0.9, 1])}) scaleX(${Math.max(scaleX, 0.001)})`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 10 }}>
                <div style={{ width: 38, height: 38, borderRadius: 11, background: "rgba(196,169,92,0.1)", border: "1px solid rgba(196,169,92,0.35)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <IconPackage size={16} color={COLORS.cyan} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 900, color: "#fff", whiteSpace: "nowrap" }}>{r.part}</div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.4)" }}>{r.merchant}</div>
                </div>
              </div>

              {!showBack ? (
                /* ── الوجه: الدفع المنفصل لهذه القطعة ── */
                <React.Fragment>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 13px", borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", marginBottom: 10 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.5)" }}>دفعة هذه القطعة</span>
                    <span style={{ fontSize: 17, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>{r.price.toLocaleString("en-US")} AED</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <div
                      style={{
                        padding: "9px 30px",
                        borderRadius: 11,
                        background: paid ? `linear-gradient(90deg, ${COLORS.emerald}, ${COLORS.emerald400})` : `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`,
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 900,
                        boxShadow: paid ? `0 4px 18px ${COLORS.emerald}45` : `0 4px 18px rgba(168,139,62,${0.28 + btnPulse * 0.25})`,
                        transform: `scale(${paid ? interpolate(payP, [0, 1], [0.93, 1]) : 1 + btnPulse * 0.03})`,
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                      }}
                    >
                      {paid ? <IconCheckCircle2 size={14} color="#fff" /> : null}
                      {paid ? "تم دفعها ✓" : "ادفع لحالها"}
                    </div>
                  </div>
                </React.Fragment>
              ) : (
                /* ── الظهر: خزنة escrow خاصة بالقطعة ── */
                <React.Fragment>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 13px", borderRadius: 12, background: "rgba(34,197,94,0.07)", border: `1px solid ${locked ? `${COLORS.emerald}55` : "rgba(34,197,94,0.25)"}`, marginBottom: 9 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <IconShield size={17} color={locked ? COLORS.emerald : "rgba(34,197,94,0.6)"} />
                      <span style={{ fontSize: 11.5, fontWeight: 900, color: locked ? COLORS.emerald : "rgba(34,197,94,0.75)" }}>
                        {locked ? "محفوظة لحالها ✓" : "جاري الحفظ…"}
                      </span>
                    </div>
                    <span style={{ fontSize: 16, fontWeight: 900, color: "#fff", fontFamily: "ui-monospace, monospace", direction: "ltr" }}>{r.price.toLocaleString("en-US")} AED</span>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.5)", lineHeight: 1.6, opacity: interpolate(frame, [sec(FLIP_T[i] + FLIP_HALF * 2 + 0.15), sec(FLIP_T[i] + FLIP_HALF * 2 + 0.5)], [0, 1], cl) }}>
                    فلوسها عند المنصة — التاجر ما ياخذها غير لما توصلك وتختار
                  </div>
                  {locked ? (
                    <div style={{ position: "absolute", top: 10, left: 12, opacity: interpolate(frame, [sec(FLIP_T[i] + FLIP_HALF * 2), sec(FLIP_T[i] + FLIP_HALF * 2 + 0.25)], [0, 1], cl), transform: `scale(${interpolate(frame, [sec(FLIP_T[i] + FLIP_HALF * 2), sec(FLIP_T[i] + FLIP_HALF * 2 + 0.25)], [0.4, 1], cl)})` }}>
                      <IconCheckCircle2 size={19} color={COLORS.emerald} />
                    </div>
                  ) : null}
                </React.Fragment>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 12, opacity: frame >= sec(6.2) ? 1 : 0, transform: "translateZ(80px)" }}>
        <StatusPill text="AWAITING_PAYMENT ✓ تم الدفع" color={COLORS.emerald} opacity={interpolate(frame, [sec(6.2), sec(6.6)], [0, 1], cl)} />
        {frame >= sec(6.7) ? <StatusPill text="PREPARATION · بدأ التجهيز" color={COLORS.gold400} opacity={interpolate(frame, [sec(6.7), sec(7.1)], [0, 1], cl)} /> : null}
      </div>
    </AbsoluteFill>
  );
};