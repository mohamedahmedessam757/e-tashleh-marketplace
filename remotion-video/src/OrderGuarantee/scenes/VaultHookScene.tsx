import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Kicker } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const COINS = Array.from({ length: 9 }, (_, i) => {
  const s = Math.sin(i * 91.3) * 43758.5453;
  const r1 = s - Math.floor(s);
  const s2 = Math.sin(i * 47.7) * 12543.21;
  const r2 = s2 - Math.floor(s2);
  return { x: 260 + r1 * 1400, delay: r2 * 60, size: 14 + r1 * 16 };
});

/** Hook — kinetic giant type slam + coin rain falling into the frame. */
export const VaultHookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame: frame - 4, fps, config: { damping: 11, stiffness: 160 } });
  const subIn = interpolate(frame, [22, 34], [0, 1], cl);
  const scale = interpolate(slam, [0, 1], [2.2, 1]);
  const ringR = interpolate(frame, [8, 40], [0, 1], cl);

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
        gap: 24,
      }}
    >
      {/* coin rain behind the title */}
      {COINS.map((c, i) => {
        const p = ((frame + c.delay) % 110) / 110;
        if (p > 0.9) return null;
        const y = interpolate(p, [0, 0.9], [-120, 1250], cl);
        const op = interpolate(p, [0, 0.1, 0.75, 0.9], [0, 1, 1, 0], cl);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: c.x,
              top: y,
              width: c.size,
              height: c.size,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 30%, #ffe9b0, ${COLORS.gold400})`,
              boxShadow: `0 0 22px ${COLORS.goldGlow}`,
              opacity: op * 0.85,
            }}
          />
        );
      })}

      <Kicker text="E-TASHLEH · نظام الحماية" opacity={interpolate(frame, [10, 22], [0, 1], cl)} />

      <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* expanding pulse ring on the slam */}
        <div
          style={{
            position: "absolute",
            width: 520,
            height: 520,
            borderRadius: 999,
            border: "2px solid rgba(168,139,62,0.5)",
            transform: `scale(${0.4 + ringR * 1.2})`,
            opacity: (1 - ringR) * 0.8,
          }}
        />
        <div
          style={{
            fontSize: 150,
            fontWeight: 900,
            color: "#fff",
            letterSpacing: "-0.02em",
            transform: `scale(${scale})`,
            textShadow: `0 20px 80px rgba(0,0,0,0.6), 0 0 60px ${COLORS.goldGlow}`,
            background: "linear-gradient(180deg, #fff 30%, #C4A95C 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          الضمان
        </div>
      </div>

      <div
        style={{
          opacity: subIn,
          transform: `translateY(${interpolate(subIn, [0, 1], [18, 0])}px)`,
          fontSize: 22,
          color: "rgba(255,255,255,0.6)",
          textAlign: "center",
          lineHeight: 1.6,
          maxWidth: 760,
        }}
      >
        حماية للعميل والتاجر — من لحظة الدفع… لحد تحرير الضمان
      </div>
    </AbsoluteFill>
  );
};