import React from "react";
import { AbsoluteFill, interpolate, spring, useVideoConfig } from "remotion";
import type { CamState } from "../camera";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, TOTAL_FRAMES } from "../timeline";

/**
 * Always centers the 1280×800 stage inside the 1920×1080 composition.
 * Without this, AbsoluteFill(STAGE_*) pins to top-left of the canvas.
 */
export const CameraStage: React.FC<{ cam: CamState; children: React.ReactNode }> = ({ cam, children }) => (
  <AbsoluteFill
    style={{
      perspective: 1400,
      perspectiveOrigin: "50% 50%",
      zIndex: 10,
      overflow: "hidden",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <div
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        position: "relative",
        flexShrink: 0,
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

export const Caption: React.FC<{
  frame: number;
  text: string;
  from: number;
  duration: number;
  visible?: boolean;
}> = ({ frame, text, from, duration, visible = true }) => {
  if (!visible) return null;
  const fadeIn = interpolate(frame, [from, from + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [from + duration - 10, from + duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(fadeIn, fadeOut);
  const y = interpolate(opacity, [0, 1], [12, 0]);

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
          textShadow: "0 6px 24px rgba(0,0,0,0.65)",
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
    }}
  >
    E-TASHLEH
  </div>
);

export const GoldButton: React.FC<{
  label: string;
  ready?: boolean;
  hit?: boolean;
  fullWidth?: boolean;
  blackText?: boolean;
}> = ({ label, ready = true, hit = false, fullWidth, blackText = false }) => (
  <div
    style={{
      width: fullWidth ? "100%" : undefined,
      minHeight: 48,
      padding: "12px 18px",
      borderRadius: 12,
      background: `linear-gradient(90deg, ${COLORS.gold600}, ${COLORS.gold400})`,
      color: blackText ? "#000" : "#fff",
      fontWeight: 700,
      fontSize: 15,
      textAlign: "center",
      opacity: ready ? 1 : 0.45,
      transform: hit ? "scale(0.96)" : "scale(1)",
      boxShadow: hit ? `0 0 28px ${COLORS.goldGlow}` : `0 4px 20px rgba(168,139,62,0.3)`,
      fontFamily: FONT_STACK,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      border: blackText ? "none" : "2px solid rgba(196,169,92,0.55)",
      boxSizing: "border-box",
    }}
  >
    {label}
  </div>
);

/** Real mouse arrow cursor (same as registration promos) — tip lands exactly on the click point. */
export const MouseCursor: React.FC<{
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

export const LocalClickTarget: React.FC<{
  frame: number;
  clickAt: number;
  children: React.ReactNode;
  fromOffset?: { x: number; y: number };
  /** Tip landing point relative to the wrapper center — puts the click ON the real button. */
  target?: { x: number; y: number };
  style?: React.CSSProperties;
}> = ({ frame, clickAt, children, fromOffset = { x: 80, y: 50 }, target = { x: 0, y: 0 }, style }) => {
  const { fps } = useVideoConfig();
  const approach = 16;
  const start = clickAt - approach;
  const visible = frame >= start - 4 && frame < clickAt + 12;
  const t = spring({
    frame: Math.max(0, frame - start),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const dx = interpolate(t, [0, 1], [fromOffset.x, 0]);
  const dy = interpolate(t, [0, 1], [fromOffset.y, 0]);
  const op = interpolate(frame, [start - 2, start + 4, clickAt + 6, clickAt + 12], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pressed = frame >= clickAt && frame < clickAt + 5;
  const ripple =
    frame >= clickAt
      ? interpolate(frame, [clickAt, clickAt + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : -1;
  // Arrow tip (≈4,2 inside the 26px box) must sit exactly on the target point.
  const x = target.x - 4 + dx;
  const y = target.y - 2 + dy;

  return (
    <div style={{ position: "relative", ...style }}>
      {children}
      {visible ? (
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0, pointerEvents: "none", zIndex: 100 }}>
          <MouseCursor x={x} y={y} opacity={op} pressed={pressed} ripple={ripple} />
        </div>
      ) : null}
    </div>
  );
};

/** Check-in-circle that actually ANIMATES: pop + circle draw + check draw + glow. */
export const AnimatedCheckCircle: React.FC<{
  frame: number;
  at: number;
  size?: number;
  color?: string;
}> = ({ frame, at, size = 40, color = COLORS.emerald }) => {
  const { fps } = useVideoConfig();
  const pop = spring({ frame: Math.max(0, frame - at), fps, config: { damping: 12, stiffness: 150 } });
  const circDraw = interpolate(frame, [at + 2, at + 11], [64, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const checkDraw = interpolate(frame, [at + 9, at + 16], [10, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const glow = interpolate(frame, [at + 9, at + 16, at + 26], [0, 0.55, 0.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        width: size,
        height: size,
        margin: "0 auto",
        opacity: pop,
        transform: `scale(${0.5 + pop * 0.5})`,
        filter: glow > 0.01 ? `drop-shadow(0 0 ${10 + glow * 12}px rgba(52,211,153,${glow}))` : undefined,
      }}
    >
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" strokeDasharray={64} strokeDashoffset={circDraw} />
        <path d="m9 12 2 2 4-4" strokeDasharray={10} strokeDashoffset={checkDraw} />
      </svg>
    </div>
  );
};

/** Pop-in wrapper for shield/lock/other marks that had no animation. */
export const PopMark: React.FC<{
  frame: number;
  at: number;
  children: React.ReactNode;
}> = ({ frame, at, children }) => {
  const { fps } = useVideoConfig();
  const pop = spring({ frame: Math.max(0, frame - at), fps, config: { damping: 12, stiffness: 150 } });
  return <div style={{ opacity: pop, transform: `scale(${0.5 + pop * 0.5})` }}>{children}</div>;
};
