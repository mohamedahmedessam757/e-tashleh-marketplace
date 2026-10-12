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
          "radial-gradient(ellipse at 20% 20%, rgba(168,139,62,0.14) 0%, transparent 45%), radial-gradient(ellipse at 80% 70%, rgba(168,139,62,0.12) 0%, transparent 40%), radial-gradient(ellipse at 50% 100%, rgba(124,58,237,0.06) 0%, transparent 35%)",
      }}
    />
  </AbsoluteFill>
);

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      zIndex: 40,
      pointerEvents: "none",
      background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.58) 100%)",
    }}
  />
);

/** Ribbon wipe enter — distinct from SoftFade / GlassLift. */
export const RibbonEnter: React.FC<{ sequenceDuration: number; children: React.ReactNode }> = ({
  sequenceDuration,
  children,
}) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exit = interpolate(frame, [sequenceDuration - 12, sequenceDuration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(enter, 1 - exit * 0.9);
  const x = interpolate(enter, [0, 1], [40, 0]) + interpolate(exit, [0, 1], [0, -28]);
  const blur = interpolate(enter, [0, 1], [10, 0]) + interpolate(exit, [0, 1], [0, 6]);

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `translateX(${x}px)`,
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        transformOrigin: "50% 50%",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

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

export const FXLayer: React.FC<{ frame: number }> = ({ frame }) => {
  // Kinetic percent pop on earn scene
  const earnAt = SCENES.earn.from + sec(1.2);
  const t = (frame - earnAt) / 20;
  const pct = t >= 0 && t <= 1 ? (
    <AbsoluteFill
      style={{
        zIndex: 52,
        pointerEvents: "none",
        justifyContent: "center",
        alignItems: "center",
        opacity: interpolate(t, [0, 0.2, 0.75, 1], [0, 1, 1, 0]),
      }}
    >
      <div
        style={{
          fontSize: 72,
          fontWeight: 900,
          color: COLORS.gold400,
          transform: `scale(${interpolate(t, [0, 0.35, 1], [0.6, 1.15, 1.25])})`,
          textShadow: "0 12px 40px rgba(0,0,0,0.55)",
          fontFamily: "ui-monospace, monospace",
        }}
      >
        1%
      </div>
    </AbsoluteFill>
  ) : null;
  return (
    <>
      <LightSweep at={SCENES.hook.from + sec(0.4)} frame={frame} />
      <LightSweep at={SCENES.customerHub.from} frame={frame} />
      <LightSweep at={SCENES.shareJoin.from} frame={frame} />
      <LightSweep at={SCENES.earn.from} frame={frame} />
      <LightSweep at={SCENES.history.from} frame={frame} />
      <LightSweep at={SCENES.merchant.from} frame={frame} />
      <LightSweep at={SCENES.cta.from} frame={frame} />
      {pct}
    </>
  );
};
