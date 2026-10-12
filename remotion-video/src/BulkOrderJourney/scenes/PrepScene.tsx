import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const SHOPS = [
  { name: "معرض الرياض للتشاليح", city: "الرياض", part: "مكينة كامري", done: 3.0, mid: false },
  { name: "تشليح الدمام", city: "الدمام", part: "صدام أمامي", done: 3.8, mid: true },
  { name: "ورشة الخليج", city: "جدة", part: "قير أوتوماتيك", done: 4.6, mid: false },
];

/** Prep — كل تاجر عنده بنشة خاصة: حلقة تجهيز تدور حول قطعته، وكل قطعة تختتم بختم «جاهزة» منفصلة. 2.5D. */
export const PrepScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const allDone = frame >= sec(4.6);

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26, fontFamily: FONT_STACK, direction: "rtl", perspective: 1300 }}>
      {/* عمق */}
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {[
          { x: -560, y: -160, s: 110, o: 0.08, d: 0 },
          { x: 580, y: 200, s: 95, o: 0.07, d: 2.2 },
        ].map((o, i) => (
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
              transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y + Math.sin(frame / 46 + o.d) * 12}px))`,
              filter: "blur(2px)",
            }}
          />
        ))}
      </AbsoluteFill>

      <div style={{ display: "flex", alignItems: "center", gap: 14, transform: "translateZ(60px)" }}>
        <div style={{ fontSize: 30, fontWeight: 900, color: "#fff" }}>
          كل تاجر <span style={{ color: COLORS.gold400 }}>يجهز قطعته لحالها</span>
        </div>
        <StatusPill text="PREPARATION · تحت التجهيز" color={COLORS.gold400} />
      </div>

      {/* بنشات التجهيز — كل قطعة ببنشة لوحدها */}
      <div style={{ display: "flex", gap: 30, alignItems: "center", transformStyle: "preserve-3d" }}>
        {SHOPS.map((s, i) => {
          const inP = interpolate(frame, [sec(0.35 + i * 0.22), sec(0.7 + i * 0.22)], [0, 1], cl);
          const prog = interpolate(frame, [sec(0.9), sec(s.done)], [0, 1], cl);
          const stamped = frame >= sec(s.done);
          const stampSp = spring({ frame: frame - sec(s.done), fps, config: { damping: 11, stiffness: 200 } });
          const pct = Math.round(prog * 100);
          const R = 52;
          const CIRC = 2 * Math.PI * R;

          return (
            <div
              key={s.name}
              style={{
                width: 330,
                padding: "20px 20px 18px",
                borderRadius: 20,
                background: "rgba(255,255,255,0.045)",
                border: `1px solid ${stamped ? `${COLORS.emerald}55` : "rgba(255,255,255,0.12)"}`,
                boxShadow: stamped ? `0 0 38px ${COLORS.emerald}28, 0 24px 60px rgba(0,0,0,0.5)` : "0 24px 60px rgba(0,0,0,0.5)",
                transformStyle: "preserve-3d",
                opacity: inP,
                transform: `translateZ(${s.mid ? 44 : 0}px) rotateY(${s.mid ? 0 : i === 0 ? 4 : -4}deg) translateY(${Math.sin(frame / 42 + i * 2.1) * 5 + interpolate(inP, [0, 1], [30, 0])}px) scale(${interpolate(inP, [0, 1], [0.9, 1])})`,
              }}
            >
              {/* حلقة التجهيز — دوران حول القطعة */}
              <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
                <div style={{ position: "relative", width: 124, height: 124, flexShrink: 0 }}>
                  <svg width={124} height={124} style={{ transform: `rotate(${-90 + (stamped ? 0 : frame / 2.4 % 360)}deg)` }}>
                    <circle cx={62} cy={62} r={R} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={7} />
                    <circle
                      cx={62}
                      cy={62}
                      r={R}
                      fill="none"
                      stroke={stamped ? COLORS.emerald : COLORS.gold}
                      strokeWidth={7}
                      strokeLinecap="round"
                      strokeDasharray={CIRC}
                      strokeDashoffset={CIRC * (1 - prog)}
                      style={{ filter: `drop-shadow(0 0 8px ${stamped ? "rgba(34,197,94,0.6)" : "rgba(196,169,92,0.55)"})` }}
                    />
                  </svg>
                  <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
                    {stamped ? (
                      <div style={{ transform: `scale(${interpolate(stampSp, [0, 1], [1.6, 1])})`, opacity: stampSp, fontSize: 15, fontWeight: 900, color: COLORS.emerald, fontFamily: "ui-monospace, monospace" }}>
                        ✓ 100%
                      </div>
                    ) : (
                      <React.Fragment>
                        <span style={{ fontSize: 22, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>{pct}%</span>
                        <span style={{ fontSize: 9.5, fontWeight: 800, color: "rgba(255,255,255,0.45)" }}>جاري التجهيز</span>
                      </React.Fragment>
                    )}
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 900, color: "#fff", whiteSpace: "nowrap" }}>{s.part}</div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>{s.name}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.32)" }}>{s.city}</div>
                </div>
              </div>

              {/* شريط الحالة */}
              <div style={{ marginTop: 14, padding: "8px 12px", borderRadius: 11, background: stamped ? "rgba(34,197,94,0.08)" : "rgba(255,255,255,0.03)", border: `1px solid ${stamped ? `${COLORS.emerald}44` : "rgba(255,255,255,0.07)"}`, fontSize: 11.5, fontWeight: 900, color: stamped ? COLORS.emerald : "rgba(255,255,255,0.5)", textAlign: "center" }}>
                {stamped ? "جاهزة ✓ — في طريقها لين مخزن المنصة" : "التاجر يجهز قطعته عنده"}
              </div>

              {/* ختم «جاهزة» */}
              {stamped ? (
                <div
                  style={{
                    position: "absolute",
                    top: -14,
                    left: -12,
                    padding: "6px 14px",
                    borderRadius: 9,
                    border: `2.5px solid ${COLORS.emerald}`,
                    color: COLORS.emerald,
                    fontSize: 13,
                    fontWeight: 900,
                    background: "rgba(10,20,16,0.85)",
                    boxShadow: `0 0 26px ${COLORS.emerald}44`,
                    transform: `rotate(-12deg) scale(${interpolate(stampSp, [0, 1], [2.2, 1])})`,
                    opacity: stampSp,
                  }}
                >
                  جاهزة ✓
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div style={{ fontSize: 14.5, fontWeight: 800, color: "rgba(255,255,255,0.55)", transform: "translateZ(40px)", opacity: allDone ? 1 : 0.45 }}>
        {allDone ? "كل قطعة جاهزة لحالها — وكل وحدة بسرعتها الخاصة" : "التجهيز يمشي — كل تاجر حسب وقته"}
      </div>
    </AbsoluteFill>
  );
};