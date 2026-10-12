import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CamState } from "../camera";
import { COLORS, FONT_STACK, HEIGHT, TOTAL_FRAMES, WIDTH } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const CameraStage: React.FC<{ cam: CamState; children: React.ReactNode }> = ({ cam, children }) => (
  <AbsoluteFill
    style={{
      perspective: 1800,
      perspectiveOrigin: "50% 46%",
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

/**
 * SceneShell — every scene slides in on a spring (alternating direction for
 * montage rhythm) and hands off with a quick exit slide during the overlap.
 */
export const SceneShell: React.FC<{ duration: number; dir?: 1 | -1; children: React.ReactNode }> = ({
  duration,
  dir = -1,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - 1, fps, config: { damping: 17, stiffness: 120 } });
  const enterX = interpolate(enter, [0, 1], [dir * 90, 0], cl);
  const exitT = interpolate(frame, [duration - 9, duration - 1], [0, 1], cl);
  const opacity = Math.min(enter, 1 - exitT * 0.85);
  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `translateX(${enterX - exitT * dir * 60}px)`,
        willChange: "transform, opacity",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const GlassPanel: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  goldBorder?: boolean;
  emeraldBorder?: boolean;
}> = ({ children, style, goldBorder, emeraldBorder }) => (
  <div
    style={{
      background: "rgba(255,255,255,0.05)",
      backdropFilter: "blur(18px)",
      WebkitBackdropFilter: "blur(18px)",
      border: goldBorder
        ? "1px solid rgba(168,139,62,0.35)"
        : emeraldBorder
          ? "1px solid rgba(16,185,129,0.3)"
          : "1px solid rgba(255,255,255,0.1)",
      borderRadius: 16,
      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
      ...style,
    }}
  >
    {children}
  </div>
);

/** Kinetic scene kicker — small gold chip above big titles. */
export const Kicker: React.FC<{ text: string; opacity?: number }> = ({ text, opacity = 1 }) => (
  <div
    style={{
      opacity,
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      padding: "7px 14px",
      borderRadius: 999,
      background: "rgba(168,139,62,0.12)",
      border: "1px solid rgba(168,139,62,0.4)",
      fontSize: 12,
      fontWeight: 900,
      color: COLORS.gold400,
      letterSpacing: "0.16em",
      fontFamily: FONT_STACK,
    }}
  >
    {text}
  </div>
);

export const TimeUnit: React.FC<{ value: string | number; label: string; accent?: boolean; size?: number }> = ({
  value,
  label,
  accent,
  size = 28,
}) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 44 }}>
    <span
      style={{
        fontSize: size,
        fontWeight: 900,
        lineHeight: 1,
        color: accent ? COLORS.emerald : "#fff",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      }}
    >
      {value}
    </span>
    <span
      style={{
        fontSize: 9,
        fontWeight: 900,
        color: "rgba(255,255,255,0.4)",
        letterSpacing: "0.12em",
        marginTop: 5,
      }}
    >
      {label}
    </span>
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
  const fadeIn = interpolate(frame, [from, from + 8], [0, 1], cl);
  const fadeOut = interpolate(frame, [from + duration - 8, from + duration], [1, 0], cl);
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
          fontSize: 21,
          fontWeight: 700,
          color: "#fff",
          textShadow: "0 6px 24px rgba(0,0,0,0.75)",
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
        background: COLORS.emerald400,
        boxShadow: "0 0 10px rgba(16,185,129,0.45)",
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
    E-TASHLEH · WARRANTY
  </div>
);