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
          "radial-gradient(ellipse at 50% 40%, rgba(168,139,62,0.22) 0%, transparent 48%), radial-gradient(ellipse at 80% 80%, rgba(52,211,153,0.06) 0%, transparent 35%)",
      }}
    />
  </AbsoluteFill>
);

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      zIndex: 40,
      pointerEvents: "none",
      background: "radial-gradient(ellipse at center, transparent 38%, rgba(0,0,0,0.65) 100%)",
    }}
  />
);

/**
 * ScaleSlam — hard viral enter (NOT SoftFade / GoldMorph / Ribbon).
 * Snaps in from oversized scale with near-instant opacity.
 */
export const ScaleSlam: React.FC<{ sequenceDuration: number; children: React.ReactNode }> = ({
  sequenceDuration,
  children,
}) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const exit = interpolate(frame, [sequenceDuration - 6, sequenceDuration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(enter, 1 - exit);
  const scale = interpolate(enter, [0, 1], [1.22, 1]) * interpolate(exit, [0, 1], [1, 0.96]);

  return (
    <AbsoluteFill style={{ opacity, transform: `scale(${scale})`, transformOrigin: "50% 45%" }}>
      {children}
    </AbsoluteFill>
  );
};

export const FXLayer: React.FC<{ frame: number }> = ({ frame }) => {
  // Digit flash when hitting each climb step
  const climbLocal = frame - SCENES.climb.from;
  if (climbLocal >= 0 && climbLocal < SCENES.climb.duration) {
    const step = sec(2.0);
    const within = climbLocal % step;
    if (within < 14 && climbLocal > 4) {
      const t = within / 14;
      const op = interpolate(t, [0, 0.25, 1], [0, 0.7, 0]);
      return (
        <AbsoluteFill
          style={{
            zIndex: 45,
            pointerEvents: "none",
            background: `radial-gradient(circle at 50% 45%, ${COLORS.goldGlow} 0%, transparent 55%)`,
            opacity: op,
          }}
        />
      );
    }
  }

  // Final 6% shockwave on CTA
  const ctaFlash = SCENES.cta.from + sec(0.8);
  const ct = (frame - ctaFlash) / 16;
  if (ct >= 0 && ct <= 1) {
    const op = interpolate(ct, [0, 0.2, 1], [0, 0.5, 0]);
    return (
      <AbsoluteFill
        style={{
          zIndex: 45,
          pointerEvents: "none",
          background: `radial-gradient(circle at 50% 40%, ${COLORS.goldGlow} 0%, transparent 60%)`,
          opacity: op,
        }}
      />
    );
  }

  return null;
};
