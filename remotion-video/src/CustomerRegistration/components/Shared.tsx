import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { CamState } from "../camera";
import { resolveLocalClick } from "../cursor";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, TOTAL_FRAMES } from "../timeline";

export const CameraStage: React.FC<{ cam: CamState; children: React.ReactNode }> = ({ cam, children }) => (
  <AbsoluteFill
    style={{
      perspective: 1400,
      perspectiveOrigin: "50% 45%",
      zIndex: 10,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        marginLeft: -STAGE_WIDTH / 2,
        marginTop: -STAGE_HEIGHT / 2,
        transformStyle: "preserve-3d",
        transformOrigin: "50% 50%",
        transform: `translate(${-cam.x}px, ${-cam.y}px) scale(${cam.scale}) rotateX(${cam.rx}deg) rotateY(${cam.ry}deg)`,
        willChange: "transform",
      }}
    >
      {children}
    </div>
  </AbsoluteFill>
);

export const Caption: React.FC<{ frame: number; text: string; from: number; duration: number; visible?: boolean }> = ({
  frame,
  text,
  from,
  duration,
  visible = true,
}) => {
  if (!visible) return null;
  const fadeIn = interpolate(frame, [from, from + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [from + duration - 12, from + duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(fadeIn, fadeOut);
  const y = interpolate(opacity, [0, 1], [10, 0]);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 56,
        display: "flex",
        justifyContent: "center",
        opacity,
        transform: `translateY(${y}px)`,
        zIndex: 65,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontSize: 22,
          fontWeight: 600,
          color: "#fff",
          textShadow: "0 6px 24px rgba(0,0,0,0.6)",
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
      bottom: 22,
      transform: "translateX(-50%)",
      width: 240,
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
      color: "rgba(255,255,255,0.25)",
      fontWeight: 600,
      fontFamily: FONT_STACK,
      direction: "rtl",
    }}
  >
    إي تشليح · تسجيل العملاء
  </div>
);

export const Cursor: React.FC<{
  x: number;
  y: number;
  opacity?: number;
  pressed?: boolean;
  ripple?: number;
}> = ({ x, y, opacity = 1, pressed = false, ripple = -1 }) => {
  const rippleScale = ripple >= 0 ? 0.4 + ripple * 1.6 : 0;
  const rippleOpacity = ripple >= 0 ? 1 - ripple : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 26,
        height: 26,
        transform: `translate(${x}px, ${y}px) scale(${pressed ? 0.86 : 1})`,
        opacity,
        zIndex: 100,
        filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.5))",
        pointerEvents: "none",
      }}
    >
      <svg viewBox="0 0 24 24" width="26" height="26" fill="#fff">
        <path d="M4 2L20 10.5L11.5 13L9 22L4 2Z" stroke="#0F0E0C" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
      {ripple >= 0 ? (
        <div
          style={{
            position: "absolute",
            width: 40,
            height: 40,
            border: `2px solid ${COLORS.gold400}`,
            borderRadius: "50%",
            top: -6,
            left: -10,
            opacity: rippleOpacity,
            transform: `scale(${rippleScale})`,
          }}
        />
      ) : null}
    </div>
  );
};

/**
 * Wraps a clickable UI element and drives the cursor relative to its center,
 * so clicks always land on the real target regardless of nested layouts.
 */
export const LocalClickTarget: React.FC<{
  frame: number;
  clickAt: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
  fromOffset?: { x: number; y: number };
}> = ({ frame, clickAt, children, style, fromOffset }) => {
  const motion = resolveLocalClick(frame, clickAt, fromOffset);
  return (
    <div style={{ position: "relative", ...style }}>
      {children}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 0,
          height: 0,
          pointerEvents: "none",
          zIndex: 100,
        }}
      >
        <Cursor
          x={motion.x}
          y={motion.y}
          opacity={motion.opacity}
          pressed={motion.pressed}
          ripple={motion.ripple}
        />
      </div>
    </div>
  );
};

export const GoldButton: React.FC<{
  label: string;
  ready?: boolean;
  hit?: boolean;
  style?: React.CSSProperties;
  fullWidth?: boolean;
}> = ({ label, ready = true, hit = false, style, fullWidth }) => {
  const frame = useCurrentFrame();
  const pulse = ready ? Math.sin(frame / 8) * 0.5 + 0.5 : 0;
  const shimmer = ((frame * 3) % 210) / 210;

  return (
    <div
      style={{
        position: "relative",
        overflow: "hidden",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "14px 28px",
        borderRadius: 12,
        width: fullWidth ? "100%" : undefined,
        background: `linear-gradient(90deg, ${COLORS.gold600}, ${COLORS.gold400})`,
        color: "#fff",
        fontWeight: 700,
        fontSize: 15,
        opacity: ready ? 1 : 0.5,
        transform: hit ? "scale(0.94)" : "scale(1)",
        boxShadow: hit
          ? `0 0 36px ${COLORS.goldGlow}`
          : `0 ${4 + pulse * 2}px ${20 + pulse * 12}px rgba(168,139,62,${0.3 + pulse * 0.25})`,
        fontFamily: FONT_STACK,
        direction: "rtl",
        ...style,
      }}
    >
      {ready ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.38) 50%, transparent 65%)",
            transform: `translateX(${interpolate(shimmer, [0, 1], [-140, 140])}%)`,
          }}
        />
      ) : null}
      <span style={{ position: "relative" }}>{label}</span>
    </div>
  );
};

export const StageShell: React.FC<{ children: React.ReactNode; bg?: string }> = ({ children, bg = COLORS.shell }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 16, stiffness: 80 } });
  const opacity = interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: bg,
        color: "#fff",
        borderRadius: 20,
        border: "1px solid rgba(255,255,255,0.06)",
        overflow: "hidden",
        boxShadow: "0 40px 100px rgba(0,0,0,0.55)",
        opacity,
        transform: `scale(${0.96 + pop * 0.04})`,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      {children}
    </div>
  );
};
