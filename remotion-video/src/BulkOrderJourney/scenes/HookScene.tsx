import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCar, IconCheck, IconPackage } from "../../OrderJourney/components/Icons";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const WORDS = [
  { text: "مكينة؟", color: COLORS.cyan, t: 0.2 },
  { text: "صدام؟", color: COLORS.gold400, t: 0.55 },
  { text: "قير؟", color: COLORS.emerald, t: 0.9 },
];

const SINGLES = [
  { part: "مكينة كامري", x: -560, y: -170, rot: -7, t: 1.55 },
  { part: "صدام أمامي", x: -180, y: -215, rot: 4, t: 1.65 },
  { part: "قير أوتوماتيك", x: 200, y: -205, rot: -5, t: 1.75 },
  { part: "طرمبة ماء", x: 520, y: -160, rot: 6, t: 1.85 },
  { part: "مساعدات", x: -20, y: -60, rot: -3, t: 1.95 },
];

/** Hook — rapid-fire problem → chaos of five separate orders → snap into ONE bulk order. */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const collapse = interpolate(frame, [sec(3.0), sec(3.5)], [0, 1], cl);
  const bulkPop = spring({ frame: frame - sec(3.3), fps, config: { damping: 13, stiffness: 130 } });
  const chaosJitter = Math.sin(frame / 4) * 3;

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* Beat A — rapid-fire words */}
      <div style={{ position: "absolute", top: 330, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 34, opacity: collapse >= 1 ? 0 : 1 }}>
        {WORDS.map((w) => {
          const p = spring({ frame: frame - sec(w.t), fps, config: { damping: 12, stiffness: 170 } });
          const fade = interpolate(frame, [sec(w.t + 1.3), sec(w.t + 1.7)], [1, 0], cl);
          return (
            <div
              key={w.text}
              style={{
                fontSize: 84,
                fontWeight: 900,
                color: w.color,
                letterSpacing: "-0.02em",
                textShadow: `0 0 60px ${w.color}55`,
                opacity: fade,
                transform: `scale(${interpolate(p, [0, 1], [1.6, 1])}) translateY(${interpolate(p, [0, 1], [40, 0])}px)`,
              }}
            >
              {w.text}
            </div>
          );
        })}
      </div>

      {/* Beat B — five separate orders, chaos */}
      {collapse < 1
        ? SINGLES.map((s, i) => {
            const p = spring({ frame: frame - sec(s.t), fps, config: { damping: 14, stiffness: 130 } });
            const cx = interpolate(collapse, [0, 1], [s.x, 0]);
            const cy = interpolate(collapse, [0, 1], [s.y + 60, 0]);
            return (
              <div
                key={s.part}
                style={{
                  position: "absolute",
                  left: 960 + cx - 130,
                  top: 560 + cy - 55,
                  opacity: interpolate(p, [0, 1], [0, collapse >= 1 ? 0 : 1], cl),
                  transform: `rotate(${interpolate(collapse, [0, 1], [s.rot + chaosJitter, s.rot * 4])}deg) scale(${interpolate(collapse, [0, 1], [1, 0.1])})`,
                  width: 260,
                  padding: "14px 16px",
                  borderRadius: 14,
                  background: "rgba(251,191,36,0.07)",
                  border: "1.5px solid rgba(251,191,36,0.5)",
                  direction: "rtl",
                  zIndex: 5,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 900, color: "rgba(253,230,138,0.65)", marginBottom: 4 }}>طلب مفرد #{i + 1}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <IconPackage size={13} color={COLORS.amber} />
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: "#fff", whiteSpace: "nowrap" }}>{s.part}</span>
                </div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: "rgba(255,255,255,0.4)", marginTop: 4 }}>
                  {["دفعة لحالها", "بوليصة لحالها", "انتظار لحاله", "فحص لحاله", "تقييم لحاله"][i]}
                </div>
              </div>
            );
          })
        : null}

      {/* pain line */}
      <div
        style={{
          position: "absolute",
          top: 700,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 24,
          fontWeight: 900,
          color: "rgba(253,230,138,0.9)",
          opacity: interpolate(frame, [sec(2.2), sec(2.6), sec(3.0), sec(3.3)], [0, 1, 1, 0], cl),
        }}
      >
        خمسة طلبات… خمس دفعات… خمس انتظارات 😵
      </div>

      {/* Beat C — ONE bulk order */}
      {bulkPop > 0.001 ? (
        <div style={{ position: "absolute", top: 400, opacity: Math.min(1, bulkPop * 1.6), transform: `scale(${interpolate(bulkPop, [0, 1], [0.7, 1])})` }}>
          <div
            style={{
              width: 640,
              padding: "26px 30px",
              borderRadius: 22,
              background: "rgba(168,139,62,0.12)",
              border: `2px solid ${COLORS.gold}`,
              boxShadow: `0 0 90px ${COLORS.goldGlow}, 0 40px 90px rgba(0,0,0,0.6)`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 13,
              direction: "rtl",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 54, height: 54, borderRadius: 999, background: COLORS.gold, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 30px ${COLORS.goldGlow}` }}>
                <IconCheck size={28} strokeWidth={3.5} color="#000" />
              </div>
              <div style={{ fontSize: 34, fontWeight: 900, color: "#fff" }}>
                طلب <span style={{ color: COLORS.gold400 }}>مجمع واحد</span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "8px 16px", borderRadius: 12, background: "rgba(196,169,92,0.1)", border: "1px solid rgba(196,169,92,0.4)" }}>
              <IconCar size={16} color={COLORS.cyan} />
              <span style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>تويوتا كامري 2020</span>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              {["2 – 10 قطع", "شحنة وحدة", "فحص وحدة", "تتبع وحدة"].map((chip, i) => (
                <span key={chip} style={{ padding: "7px 14px", borderRadius: 999, fontSize: 12.5, fontWeight: 800, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: i === 0 ? COLORS.gold400 : "rgba(255,255,255,0.7)" }}>
                  {chip}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};