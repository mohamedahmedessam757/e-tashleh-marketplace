import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import type { CamState } from "../camera";
import { COLORS, FONT_STACK, HEIGHT, TOTAL_FRAMES, WIDTH } from "../timeline";

/** Full-bleed camera — entire 1920×1080 is the stage. */
export const CameraStage: React.FC<{ cam: CamState; children: React.ReactNode }> = ({ cam, children }) => (
  <AbsoluteFill
    style={{
      perspective: 1800,
      perspectiveOrigin: "50% 45%",
      zIndex: 10,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        position: "absolute",
        left: 0,
        top: 0,
        transformStyle: "preserve-3d",
        transformOrigin: "50% 50%",
        transform: `translate(${-cam.x}px, ${-cam.y}px) scale(${cam.scale}) rotateX(${cam.rx}deg) rotateY(${cam.ry}deg)`,
      }}
    >
      {children}
    </div>
  </AbsoluteFill>
);

export const GlassPanel: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  goldBorder?: boolean;
}> = ({ children, style, goldBorder }) => (
  <div
    style={{
      background: "rgba(255,255,255,0.05)",
      backdropFilter: "blur(18px)",
      WebkitBackdropFilter: "blur(18px)",
      border: goldBorder ? "1px solid rgba(168,139,62,0.35)" : "1px solid rgba(255,255,255,0.1)",
      borderRadius: 16,
      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
      ...style,
    }}
  >
    {children}
  </div>
);

export const Caption: React.FC<{
  frame: number;
  text: string;
  from: number;
  duration: number;
  visible?: boolean;
}> = ({ frame, text, from, duration, visible = true }) => {
  if (!visible) return null;
  const fadeIn = interpolate(frame, [from, from + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [from + duration - 8, from + duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(fadeIn, fadeOut);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 52,
        display: "flex",
        justifyContent: "center",
        opacity,
        zIndex: 65,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontSize: 20,
          fontWeight: 600,
          color: "#fff",
          textShadow: "0 6px 24px rgba(0,0,0,0.7)",
          fontFamily: FONT_STACK,
          direction: "rtl",
        }}
      >
        {text}
      </div>
    </div>
  );
};

export const ProgressBar: React.FC<{ frame: number }> = ({ frame }) => (
  <div
    style={{
      position: "absolute",
      left: "50%",
      bottom: 20,
      transform: "translateX(-50%)",
      width: 220,
      height: 2,
      background: "rgba(255,255,255,0.08)",
      borderRadius: 2,
      overflow: "hidden",
      zIndex: 50,
    }}
  >
    <div
      style={{
        width: `${Math.min(100, Math.max(0, (frame / Math.max(1, TOTAL_FRAMES - 1)) * 100))}%`,
        height: "100%",
        background: COLORS.gold,
        boxShadow: `0 0 10px ${COLORS.goldGlow}`,
      }}
    />
  </div>
);

export const BrandTag: React.FC = () => (
  <div
    style={{
      position: "absolute",
      top: 18,
      right: 24,
      zIndex: 50,
      fontSize: 12,
      letterSpacing: "0.12em",
      color: "rgba(255,255,255,0.22)",
      fontWeight: 600,
      fontFamily: FONT_STACK,
    }}
  >
    E-TASHLEH · LOYALTY
  </div>
);
