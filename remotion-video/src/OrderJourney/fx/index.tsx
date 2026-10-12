import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { COLORS, SCENES, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Ambient backdrop — drifting light pools + faint diagonal motion bands. */
export const FrameBackground: React.FC<{ frame: number }> = ({ frame }) => {
  const t = frame / 30;
  const wobble = Math.sin(t * 0.35) * 0.5 + 0.5;
  return (
    <AbsoluteFill style={{ background: COLORS.shell, zIndex: 0 }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at ${36 + wobble * 14}% 26%, rgba(59,130,246,${0.08 + wobble * 0.04}) 0%, transparent 48%),
            radial-gradient(ellipse at ${72 - wobble * 10}% 78%, rgba(168,139,62,${0.14 - wobble * 0.05}) 0%, transparent 44%),
            radial-gradient(ellipse at ${50 - wobble * 8}% 10%, rgba(34,197,94,${0.06 + wobble * 0.04}) 0%, transparent 40%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.05,
          background: `repeating-linear-gradient(115deg, transparent 0px, transparent 120px, rgba(255,255,255,0.5) 121px, transparent 122px)`,
          transform: `translateX(${(frame * 2) % 300}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      zIndex: 40,
      pointerEvents: "none",
      background: "radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,0.6) 100%)",
    }}
  />
);

/** Deterministic floating dust — parallax depth layer. */
const PARTICLES = Array.from({ length: 26 }, (_, i) => {
  const s = Math.sin(i * 127.1) * 43758.5453;
  const r1 = s - Math.floor(s);
  const s2 = Math.sin(i * 311.7) * 12543.21;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 74.7) * 9631.13;
  const r3 = s3 - Math.floor(s3);
  return {
    x: r1 * 1920,
    speed: 0.4 + r2 * 1.1,
    size: 2 + r3 * 4,
    opacity: 0.08 + r2 * 0.16,
    gold: r3 > 0.5,
    drift: (r1 - 0.5) * 60,
  };
});

export const Particles: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ zIndex: 12, pointerEvents: "none", overflow: "hidden" }}>
    {PARTICLES.map((p, i) => {
      const y = 1080 - ((p.speed * frame * 2 + p.x) % 1400);
      const x = p.x + Math.sin(frame / (30 + i * 7)) * p.drift;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: p.size,
            height: p.size,
            borderRadius: 999,
            background: p.gold ? COLORS.gold400 : COLORS.emerald400,
            opacity: p.opacity,
            boxShadow: `0 0 ${p.size * 3}px ${p.gold ? COLORS.goldGlow : "rgba(34,197,94,0.3)"}`,
          }}
        />
      );
    })}
  </AbsoluteFill>
);

/** Whip transition — slanted light band sweeps on every scene cut. */
const CUTS = Object.values(SCENES).map((s) => s.from);

export const WhipBand: React.FC<{ frame: number }> = ({ frame }) => {
  for (const cut of CUTS) {
    const t = (frame - cut + 4) / 14;
    if (t >= 0 && t <= 1) {
      const x = interpolate(t, [0, 1], [-40, 140]);
      const op = interpolate(t, [0, 0.15, 0.8, 1], [0, 0.9, 0.5, 0], { ...cl, easing: Easing.out(Easing.cubic) });
      return (
        <AbsoluteFill style={{ zIndex: 42, pointerEvents: "none", overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              top: -200,
              bottom: -200,
              left: `${x}%`,
              width: 220,
              transform: "rotate(12deg)",
              background: `linear-gradient(90deg, transparent, rgba(196,169,92,0.16), rgba(255,255,255,0.3), rgba(59,130,246,0.16), transparent)`,
              opacity: op,
            }}
          />
        </AbsoluteFill>
      );
    }
  }
  return null;
};

/** Beat flashes — verification success + delivery slam. */
const BEATS = [
  { at: SCENES.verify.from + sec(4.9), color: "rgba(34,197,94,0.5)" },
  { at: SCENES.delivered.from + sec(0.4), color: "rgba(196,169,92,0.4)" },
] as const;

export const FXLayer: React.FC<{ frame: number }> = ({ frame }) => {
  for (const beat of BEATS) {
    const t = (frame - beat.at) / 20;
    if (t >= 0 && t <= 1) {
      const op = interpolate(t, [0, 0.18, 0.7, 1], [0, 0.55, 0.4, 0]);
      return (
        <AbsoluteFill
          style={{
            zIndex: 45,
            pointerEvents: "none",
            background: `radial-gradient(circle at 50% 46%, ${beat.color} 0%, transparent 60%)`,
            opacity: op,
          }}
        />
      );
    }
  }
  return null;
};