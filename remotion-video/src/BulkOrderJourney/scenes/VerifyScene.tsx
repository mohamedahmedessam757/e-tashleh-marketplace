import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { IconCar, IconCheck, IconPackage, IconSettings } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type PodDef = {
  label: string;
  icon: React.ReactNode;
  scan: number;      // لحظة الفحص
  flagAt?: number;   // لحظة عدم المطابقة
  out?: number;      // خروج القطعة من الغرفة
  back?: number;     // رجوعها بعد التبديل
  rescan?: number;   // إعادة الفحص
};

const PODS: PodDef[] = [
  { label: "مكينة كامري", icon: <IconSettings size={24} />, scan: 1.35 },
  { label: "صدام أمامي", icon: <IconCar size={24} />, scan: 2.35, flagAt: 2.7, out: 3.1, back: 4.4, rescan: 5.0 },
  { label: "قير أوتوماتيك", icon: <IconPackage size={24} />, scan: 3.65 },
];

const allGreen = (frame: number) => frame >= sec(5.6);

/** Verify — كل قطعة بغرفة فحص زجاجية لحالها: شعاع يمسحها من فوق لتحت،
 *  والمطابقة تختتم بختم أخضر — والقطعة غير المطابقة تطلع وتنبدل وتنمسح مرة ثانية. 2.5D. */
export const VerifyScene: React.FC = () => {
  const frame = useCurrentFrame();

  const status = allGreen(frame)
    ? { text: "VERIFICATION_SUCCESS · كل القطع مطابقة ✓", color: COLORS.emerald }
    : PODS.some((p) => p.flagAt != null && frame >= sec(p.flagAt) && (p.back == null || frame < sec(p.back)))
      ? { text: "NON_MATCHING · قطعة غير مطابقة — إرجاع للتاجر", color: "#fbbf24" }
      : { text: "VERIFICATION · فحص كل قطعة لوحدها", color: COLORS.cyan };

  const stripIn = interpolate(frame, [sec(5.6), sec(6.1)], [0, 1], cl);

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, fontFamily: FONT_STACK, direction: "rtl", perspective: 1300 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, transform: "translateZ(60px)" }}>
        <div style={{ fontSize: 30, fontWeight: 900, color: "#fff" }}>
          فحص <span style={{ color: COLORS.cyan }}>كل قطعة لوحدها</span> قبل أي شحن
        </div>
        <StatusPill text={status.text} color={status.color} />
      </div>

      {/* غرف الفحص الزجاجية */}
      <div style={{ position: "relative", width: 1560, height: 360, display: "flex", justifyContent: "center", gap: 40, transformStyle: "preserve-3d" }}>

        {PODS.map((p, i) => {
          const inP = interpolate(frame, [sec(0.35 + i * 0.2), sec(0.75 + i * 0.2)], [0, 1], cl);
          const scanning = frame >= sec(p.scan) - 6 && frame <= sec(p.scan) + 12;
          const scanY = interpolate(frame, [sec(p.scan) - 6, sec(p.scan) + 10], [30, 170], cl);
          const flagged = p.flagAt != null && frame >= sec(p.flagAt) && (p.back == null || frame < sec(p.back));
          const gone = p.out != null && frame >= sec(p.out) && (p.back == null || frame < sec(p.back) - 8);
          const backP = p.back != null ? interpolate(frame, [sec(p.back), sec(p.back + 0.4)], [0, 1], cl) : 0;
          const rescan = p.rescan != null && frame >= sec(p.rescan) - 6 && frame <= sec(p.rescan) + 12;
          const rescanY = p.rescan != null ? interpolate(frame, [sec(p.rescan) - 6, sec(p.rescan) + 10], [30, 170], cl) : 0;
          const passed = frame >= sec((p.rescan ?? p.scan) + 0.4);
          const shake = flagged ? Math.sin(frame / 2.2) * 3 : 0;
          const iconBob = Math.sin(frame / 26 + i * 2.0) * 5;
          const mid = i === 1;

          const beamActive = scanning || rescan;
          const beamY = scanning ? scanY : rescanY;

          return (
            <div
              key={p.label}
              style={{
                width: 330,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
                transformStyle: "preserve-3d",
                opacity: inP,
                transform: `translateZ(${mid ? 46 : 0}px) rotateY(${mid ? 0 : i === 0 ? 4 : -4}deg) translateY(${interpolate(inP, [0, 1], [30, 0])}px)`,
              }}
            >
              {/* تاغ القطعة */}
              <div style={{ fontSize: 14, fontWeight: 900, color: "#fff" }}>{p.label}</div>

              {/* الغرفة الزجاجية */}
              <div
                style={{
                  position: "relative",
                  width: 190,
                  height: 210,
                  borderRadius: 16,
                  background: "linear-gradient(180deg, rgba(196,169,92,0.07), rgba(0,0,0,0.3))",
                  border: `1.5px solid ${flagged ? "rgba(251,191,36,0.6)" : passed ? `${COLORS.emerald}66` : "rgba(196,169,92,0.45)"}`,
                  boxShadow: flagged
                    ? "0 0 34px rgba(251,191,36,0.3), 0 20px 50px rgba(0,0,0,0.5)"
                    : passed
                      ? `0 0 34px ${COLORS.emerald}30, 0 20px 50px rgba(0,0,0,0.5)`
                      : "0 0 30px rgba(196,169,92,0.18), 0 20px 50px rgba(0,0,0,0.5)",
                  overflow: "hidden",
                }}
              >
                {/* شبكة داخلية */}
                <div style={{ position: "absolute", inset: 0, opacity: 0.08, background: "repeating-linear-gradient(0deg, rgba(148,163,184,0.6) 0 1px, transparent 1px 22px), repeating-linear-gradient(90deg, rgba(148,163,184,0.6) 0 1px, transparent 1px 22px)" }} />

                {/* القطعة العائمة */}
                {!gone ? (
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: 96,
                      transform: `translate(-50%, calc(-50% + ${iconBob + (backP > 0 && backP < 1 ? interpolate(backP, [0, 1], [-40, 0]) : 0)}px)) rotate(${shake}deg) scale(${backP > 0 ? interpolate(backP, [0, 1], [0.8, 1]) : 1})`,
                      opacity: backP > 0 ? backP : 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 84,
                      height: 68,
                      borderRadius: 13,
                      background: "linear-gradient(180deg, rgba(255,255,255,0.1), rgba(0,0,0,0.3))",
                      border: `1px solid ${flagged ? "rgba(251,191,36,0.6)" : "rgba(196,169,92,0.5)"}`,
                      color: flagged ? "#fbbf24" : COLORS.gold400,
                      boxShadow: "0 12px 26px rgba(0,0,0,0.45)",
                    }}
                  >
                    {p.icon}
                  </div>
                ) : null}

                {/* شعاع الفحص */}
                {beamActive ? (
                  <React.Fragment>
                    <div style={{ position: "absolute", left: 0, right: 0, top: beamY, height: 3, background: `linear-gradient(90deg, transparent, ${COLORS.cyan}, transparent)`, boxShadow: `0 0 14px rgba(196,169,92,0.8)` }} />
                    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: beamY, background: `linear-gradient(180deg, rgba(196,169,92,${0.10 * (1 - beamY / 170)}), transparent)` }} />
                  </React.Fragment>
                ) : null}

                {/* شارة الحالة داخل الغرفة */}
                <div
                  style={{
                    position: "absolute",
                    bottom: 9,
                    left: "50%",
                    transform: "translateX(-50%)",
                    whiteSpace: "nowrap",
                    padding: "3px 10px",
                    borderRadius: 999,
                    fontSize: 10.5,
                    fontWeight: 900,
                    color: flagged ? "#fbbf24" : passed ? COLORS.emerald : "rgba(255,255,255,0.5)",
                    background: flagged ? "rgba(251,191,36,0.1)" : passed ? "rgba(34,197,94,0.1)" : "rgba(255,255,255,0.05)",
                    border: `1px solid ${flagged ? "rgba(251,191,36,0.5)" : passed ? `${COLORS.emerald}55` : "rgba(255,255,255,0.12)"}`,
                  }}
                >
                  {flagged ? "غير مطابقة ✕" : passed ? "مطابقة ✓" : scanning || rescan ? "جاري الفحص…" : "بالانتظار"}
                </div>
              </div>

              {/* شرح الغرفة */}
              <div style={{ fontSize: 10.5, fontWeight: 800, color: "rgba(255,255,255,0.4)", textAlign: "center", lineHeight: 1.5 }}>
                {flagged ? "ترجع للتاجر يبدّلها — والباقي كمّال" : passed ? "عدّت الفحص لحالها" : "غرفة فحص مستقلة"}
              </div>

              {/* سهم الرجوع — اتجاهه معكوس (↪) عشان يوضح إنها راجعة للتاجر */}
              {flagged && !gone ? (
                <div style={{ position: "absolute", top: 70, left: -34, fontSize: 22, color: "#fbbf24", fontWeight: 900, opacity: 0.9, transform: "scaleX(-1)" }}>↩</div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* شريط الإجمالي */}
      {allGreen(frame) ? (
        <div style={{ opacity: stripIn, transform: `translateY(${interpolate(stripIn, [0, 1], [14, 0])}px) translateZ(50px)`, display: "inline-flex", alignItems: "center", gap: 12, padding: "12px 24px", borderRadius: 14, background: "rgba(34,197,94,0.1)", border: `1.5px solid ${COLORS.emerald}`, boxShadow: `0 0 36px ${COLORS.emerald}33` }}>
          <IconCheck size={17} strokeWidth={3} color={COLORS.emerald} />
          <span style={{ fontSize: 15, fontWeight: 900, color: COLORS.emerald }}>3/3 مطابقة — كل قطعة عدّت فحصها لوحدها</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};