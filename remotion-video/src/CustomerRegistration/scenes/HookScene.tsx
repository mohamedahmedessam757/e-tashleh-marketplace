import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { GoldGlowOrb } from "../fx/glassPanel";
import { COLORS, FONT_STACK, sec } from "../timeline";

const WORDS = ["سجّل", "في", "دقائق"];

/** Hook: 3D logo plate + kinetic type — no fake dashboard behind the logo. */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hero = spring({ frame, fps, config: { damping: 12, stiffness: 90 } });
  const rotateY = interpolate(frame, [0, sec(3.8)], [18, -8], { extrapolateRight: "clamp" });
  const rotateX = interpolate(frame, [0, sec(3.8)], [8, 2], { extrapolateRight: "clamp" });
  const subOp = interpolate(frame, [sec(1.4), sec(2.1)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const counterOp = interpolate(frame, [sec(2.2), sec(2.8)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: COLORS.shell,
        justifyContent: "center",
        alignItems: "center",
        perspective: 1400,
        overflow: "hidden",
      }}
    >
      <GoldGlowOrb x="50%" y="10%" size={700} />

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, zIndex: 2, transformStyle: "preserve-3d" }}>
        <div
          style={{
            width: 180,
            height: 180,
            borderRadius: 28,
            background: "#050504",
            border: "1px solid rgba(168,139,62,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 0 90px rgba(168,139,62,0.35), 0 30px 60px rgba(0,0,0,0.5)",
            transform: `scale(${0.82 + hero * 0.18}) rotateY(${rotateY}deg) rotateX(${rotateX}deg)`,
            overflow: "hidden",
          }}
        >
          <Img src={staticFile("logo-full.webp")} style={{ width: 150, height: 150, objectFit: "contain" }} />
        </div>

        <div style={{ display: "flex", gap: 14, direction: "rtl", fontFamily: FONT_STACK }}>
          {WORDS.map((word, i) => {
            const wordSpring = spring({ frame: frame - 10 - i * 7, fps, config: { damping: 12, stiffness: 130 } });
            return (
              <span
                key={word}
                style={{
                  fontSize: 48,
                  fontWeight: 800,
                  color: "#fff",
                  opacity: wordSpring,
                  transform: `translateY(${interpolate(wordSpring, [0, 1], [40, 0])}px) scale(${0.8 + wordSpring * 0.2})`,
                  textShadow: "0 8px 40px rgba(168,139,62,0.35)",
                }}
              >
                {word}
              </span>
            );
          })}
        </div>

        <div
          style={{
            fontSize: 16,
            fontWeight: 500,
            color: COLORS.gold400,
            opacity: subOp,
            fontFamily: FONT_STACK,
            direction: "rtl",
          }}
        >
          قطع غيار أصلية — بثقة منذ ٢٠٠٥
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            opacity: counterOp,
            transform: `translateY(${interpolate(counterOp, [0, 1], [16, 0])}px)`,
            direction: "rtl",
            fontFamily: FONT_STACK,
          }}
        >
          {["اختر", "سجّل", "فعّل"].map((label, i) => (
            <div
              key={label}
              style={{
                padding: "8px 16px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.06)",
                border: `1px solid ${i === 0 ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
                fontSize: 13,
                fontWeight: 700,
                color: i === 0 ? COLORS.gold400 : "rgba(255,255,255,0.7)",
              }}
            >
              {i + 1} · {label}
            </div>
          ))}
        </div>
      </div>

      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (frame / 40 + i / 6) * Math.PI * 2;
        const r = 210 + (i % 3) * 20;
        const op = interpolate(frame, [sec(0.4), sec(1.2), sec(3.6)], [0, 0.7, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `calc(50% + ${Math.cos(a) * r}px)`,
              top: `calc(48% + ${Math.sin(a) * r * 0.55}px)`,
              width: 5,
              height: 5,
              borderRadius: "50%",
              background: COLORS.gold400,
              opacity: op,
              boxShadow: `0 0 12px ${COLORS.goldGlow}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
