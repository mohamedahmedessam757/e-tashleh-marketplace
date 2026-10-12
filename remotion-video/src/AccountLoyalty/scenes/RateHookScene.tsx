import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { RateHero } from "../components/RateHero";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

/**
 * Human-made hook — the birth of the rate:
 * void → a gold ring draws itself → particle burst → «2%» slams into existence.
 */
const RING_R = 78;
const RING_C = 2 * Math.PI * RING_R;

export const RateHookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const label = spring({ frame: frame - sec(0.15), fps, config: { damping: 14, stiffness: 100 } });
  const ringDraw = interpolate(frame, [sec(0.1), sec(0.95)], [RING_C, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ringFade = interpolate(frame, [sec(0.95), sec(1.25)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const born = frame >= sec(0.95);
  const flash = interpolate(frame, [sec(0.9), sec(1.0), sec(1.4)], [0, 0.5, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const hint = interpolate(frame, [sec(2.2), sec(2.8)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const hintBob = Math.sin(Math.max(0, frame - sec(2.2)) / 6) * 4;

  // deterministic particle burst at the birth moment
  const particles = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 110 + (i % 4) * 26;
    const t = interpolate(frame, [sec(0.95), sec(1.7)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const ease = 1 - Math.pow(1 - t, 3);
    return {
      x: Math.cos(angle) * dist * ease,
      y: Math.sin(angle) * dist * ease,
      size: 3 + (i % 3) * 2,
      opacity: (1 - t) * 0.9,
      gold: i % 2 === 0,
    };
  });

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_STACK,
        direction: "rtl",
        gap: 28,
      }}
    >
      {/* birth flash */}
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 50% 46%, rgba(255,233,176,${flash * 0.5}), transparent 55%)`, pointerEvents: "none" }} />

      <div
        style={{
          opacity: label,
          transform: `translateY(${interpolate(label, [0, 1], [20, 0])}px)`,
          fontSize: 18,
          fontWeight: 800,
          letterSpacing: "0.28em",
          color: "rgba(255,255,255,0.4)",
          textTransform: "uppercase",
        }}
      >
        نسبة الكاش باك
      </div>

      <div style={{ position: "relative", width: 480, height: 320, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* self-drawing gold ring — the incubator */}
        {frame < sec(1.25) ? (
          <svg
            width={RING_R * 2 + 8}
            height={RING_R * 2 + 8}
            style={{ position: "absolute", opacity: ringFade, transform: "rotate(-90deg)", filter: `drop-shadow(0 0 18px ${COLORS.goldGlow})` }}
          >
            <circle cx={RING_R + 4} cy={RING_R + 4} r={RING_R} fill="none" stroke={COLORS.gold400} strokeWidth={2.5} strokeDasharray={RING_C} strokeDashoffset={ringDraw} strokeLinecap="round" />
          </svg>
        ) : null}

        {/* particle burst */}
        {frame >= sec(0.95) && frame < sec(1.75)
          ? particles.map((p, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  width: p.size,
                  height: p.size,
                  borderRadius: 999,
                  background: p.gold ? COLORS.gold400 : "#fff",
                  opacity: p.opacity,
                  transform: `translate(calc(-50% + ${p.x}px), calc(-50% + ${p.y}px))`,
                  boxShadow: p.gold ? `0 0 10px ${COLORS.goldGlow}` : "0 0 8px rgba(255,255,255,0.6)",
                }}
              />
            ))
          : null}

        {born ? (
          <RateHero percent={2} size={240} subtitle="من عمولة المنصة — مش من إجمالي الطلب" tierLabel="أساسي" />
        ) : (
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 999,
              background: COLORS.gold400,
              opacity: interpolate(frame, [0, sec(0.4), sec(0.95)], [0.2, 0.9, 1], { extrapolateRight: "clamp" }),
              boxShadow: `0 0 ${20 + Math.sin(frame / 3) * 10}px ${COLORS.goldGlow}`,
              transform: `scale(${interpolate(frame, [0, sec(0.95)], [0.6, 1.15], { extrapolateRight: "clamp" })})`,
            }}
          />
        )}
      </div>

      <div
        style={{
          opacity: hint,
          transform: `translateY(${hintBob}px)`,
          fontSize: 15,
          color: COLORS.gold400,
          fontWeight: 700,
        }}
      >
        ابدأ التسلق ↓
      </div>
    </AbsoluteFill>
  );
};