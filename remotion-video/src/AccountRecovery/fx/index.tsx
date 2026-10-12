import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { COLORS, SCENES, sec } from "../timeline";

export const FrameBackground: React.FC = () => (
  <AbsoluteFill style={{ background: COLORS.shell, zIndex: 0 }}>
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "radial-gradient(ellipse at 25% 15%, rgba(168,139,62,0.16) 0%, transparent 42%), radial-gradient(ellipse at 80% 70%, rgba(249,115,22,0.07) 0%, transparent 38%), radial-gradient(ellipse at 50% 100%, rgba(255,255,255,0.03) 0%, transparent 40%)",
      }}
    />
    {/* soft grid — NeuraFlow / SaaS presence vibe, not registration scanner */}
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 0.04,
        backgroundImage:
          "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
        backgroundSize: "64px 64px",
        maskImage: "radial-gradient(ellipse at center, black 20%, transparent 75%)",
      }}
    />
  </AbsoluteFill>
);

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      zIndex: 40,
      pointerEvents: "none",
      background: "radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,0.62) 100%)",
    }}
  />
);

/** Floating glass enter — scale+lift+blur, NOT soft-fade clone of registration. */
export const GlassLift: React.FC<{ sequenceDuration: number; children: React.ReactNode }> = ({
  sequenceDuration,
  children,
}) => {
  const frame = useCurrentFrame();
  const inN = 16;
  const outN = 12;
  const enter = interpolate(frame, [0, inN], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exit = interpolate(frame, [sequenceDuration - outN, sequenceDuration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(enter, 1 - exit * 0.9);
  const y = interpolate(enter, [0, 1], [24, 0]) + interpolate(exit, [0, 1], [0, -12]);
  const scale = interpolate(enter, [0, 1], [0.96, 1]) * interpolate(exit, [0, 1], [1, 1.02]);
  const blur = interpolate(enter, [0, 1], [8, 0]) + interpolate(exit, [0, 1], [0, 5]);

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `translateY(${y}px) scale(${scale})`,
        filter: blur > 0.25 ? `blur(${blur}px)` : undefined,
        transformOrigin: "50% 50%",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Light sweep across frame — premium SaaS polish */
export const LightSweep: React.FC<{ at: number; frame: number }> = ({ at, frame }) => {
  const t = (frame - at) / 22;
  if (t < 0 || t > 1) return null;
  const x = interpolate(t, [0, 1], [-40, 140]);
  const op = interpolate(t, [0, 0.2, 0.8, 1], [0, 0.35, 0.25, 0]);
  return (
    <AbsoluteFill style={{ zIndex: 48, pointerEvents: "none", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          top: "-20%",
          left: `${x}%`,
          width: "18%",
          height: "140%",
          background: "linear-gradient(90deg, transparent, rgba(255,245,210,0.35), transparent)",
          transform: "skewX(-18deg)",
          opacity: op,
        }}
      />
    </AbsoluteFill>
  );
};

export const PathBadge: React.FC<{ label: string; frame: number; from: number; color?: string }> = ({
  label,
  frame,
  from,
  color = COLORS.gold400,
}) => {
  const t = interpolate(frame, [from, from + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (frame < from) return null;
  return (
    <div
      style={{
        position: "absolute",
        top: 36,
        left: "50%",
        transform: `translateX(-50%) translateY(${interpolate(t, [0, 1], [-12, 0])}px)`,
        opacity: t,
        zIndex: 50,
        padding: "8px 18px",
        borderRadius: 999,
        background: "rgba(26,24,20,0.75)",
        border: `1px solid ${color}`,
        color,
        fontSize: 14,
        fontWeight: 700,
        backdropFilter: "blur(12px)",
        letterSpacing: "0.02em",
        direction: "rtl",
        boxShadow: `0 8px 32px rgba(0,0,0,0.4)`,
      }}
    >
      {label}
    </div>
  );
};

export const FXLayer: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    <LightSweep at={SCENES.hook.from + sec(0.4)} frame={frame} />
    <LightSweep at={SCENES.decision.from + sec(0.2)} frame={frame} />
    <LightSweep at={SCENES.path1.from} frame={frame} />
    <LightSweep at={SCENES.pick2.from} frame={frame} />
    <LightSweep at={SCENES.path2.from} frame={frame} />
    <LightSweep at={SCENES.pick3.from} frame={frame} />
    <LightSweep at={SCENES.path3.from} frame={frame} />
    <LightSweep at={SCENES.cta.from} frame={frame} />
  </>
);
