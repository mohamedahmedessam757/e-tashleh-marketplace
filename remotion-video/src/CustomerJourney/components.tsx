import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { CamState } from "./camera";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, TOTAL_FRAMES } from "./timeline";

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

export const Caption: React.FC<{ frame: number; text: string; from: number; duration: number }> = ({
  frame,
  text,
  from,
  duration,
}) => {
  const fadeIn = interpolate(frame, [from, from + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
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
          letterSpacing: "-0.01em",
          fontFamily: FONT_STACK,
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
      textTransform: "uppercase",
      color: "rgba(255,255,255,0.25)",
      fontWeight: 600,
      fontFamily: FONT_STACK,
    }}
  >
    E-Tashleh · Customer journey
  </div>
);

export const AppShell: React.FC<{ children: React.ReactNode; show?: boolean }> = ({ children, show = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 16, stiffness: 80 } });
  const opacity = show ? interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;

  return (
    <div
    style={{
        position: "absolute",
        inset: 0,
      background: COLORS.shell,
      color: "#ffffff",
        borderRadius: 20,
        border: "1px solid rgba(255,255,255,0.06)",
        overflow: "hidden",
        boxShadow: "0 40px 100px rgba(0,0,0,0.55)",
        opacity,
        transform: `scale(${0.96 + pop * 0.04})`,
        fontFamily: FONT_STACK,
    }}
  >
      <header
        style={{
          height: 72,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 28px",
          borderBottom: "1px solid rgba(255,255,255,0.05)",
          background: "rgba(15,14,12,0.95)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: "#050504",
              border: `1px solid rgba(168,139,62,0.5)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              padding: 4,
              boxShadow: "0 0 22px rgba(168,139,62,0.3)",
            }}
          >
            <Img src={staticFile("logo-full.webp")} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: "0.06em", color: "#fff" }}>
              E-TASHLEH
            </div>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", color: COLORS.gold400, textTransform: "uppercase" }}>
              Used Auto Parts
            </div>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "6px 10px 6px 14px",
            background: COLORS.card,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 999,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.75)" }}>
            Ahmed Al-Rashid
          </span>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.06em",
              padding: "4px 8px",
              borderRadius: 8,
              background: "rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.6)",
            }}
          >
            CUSTOMER
          </span>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: `linear-gradient(135deg, ${COLORS.gold600}, ${COLORS.gold400})`,
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                right: 0,
                bottom: 0,
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#22c55e",
                border: `2px solid ${COLORS.card}`,
              }}
            />
          </div>
        </div>
      </header>
      <div style={{ position: "relative", height: 728, padding: "28px 36px", overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
};

export const Panel: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      position: "absolute",
      left: 36,
      right: 36,
      top: 28,
      bottom: 28,
      ...style,
    }}
  >
    {children}
  </div>
);

/**
 * Stage-local cursor (sibling of AppShell inside CameraStage).
 * Ripple: HTML .ripple.animate — scale 0.4→2, fade out over 0.45s.
 */
export const Cursor: React.FC<{
  x: number;
  y: number;
  opacity?: number;
  pressed?: boolean;
  /** 0–1 while animating; omit or <0 to hide */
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
        willChange: "transform",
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

export const GoldButton: React.FC<{
  label: string;
  ready?: boolean;
  hit?: boolean;
  style?: React.CSSProperties;
}> = ({ label, ready = true, hit = false, style }) => {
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
        padding: "12px 28px",
        borderRadius: 12,
        background: `linear-gradient(90deg, ${COLORS.gold600}, ${COLORS.gold400})`,
        color: "#fff",
        fontWeight: 700,
        fontSize: 14,
        opacity: ready ? 1 : 0.5,
        transform: hit ? "scale(0.94)" : "scale(1)",
        boxShadow: hit
          ? `0 0 36px ${COLORS.goldGlow}`
          : `0 ${4 + pulse * 2}px ${20 + pulse * 12}px rgba(168,139,62,${0.3 + pulse * 0.25})`,
        fontFamily: FONT_STACK,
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

export const TypedInput: React.FC<{
  label: string;
  value: string;
  focus?: boolean;
  icon: "car" | "gear" | "doc";
  wide?: boolean;
}> = ({ label, value, focus = false, icon, wide = false }) => {
  const frame = useCurrentFrame();
  const caretVisible = focus && frame % 30 < 15;
  const iconPath = {
    car: (
      <>
        <path d="M5 17h14v2H5z" />
        <path d="M7 17l1.2-4.5A2 2 0 0 1 10.1 11h3.8a2 2 0 0 1 1.9 1.5L17 17" />
        <circle cx="8" cy="17" r="1.3" />
        <circle cx="16" cy="17" r="1.3" />
      </>
    ),
    gear: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
      </>
    ),
    doc: (
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
      </>
    ),
  }[icon];

  return (
    <div style={{ gridColumn: wide ? "1 / -1" : undefined }}>
      <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "rgba(255,255,255,0.8)", marginBottom: 6, lineHeight: "16px" }}>
        {label} <span style={{ color: "#f87171" }}>*</span>
      </label>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: "rgba(255,255,255,0.05)",
          border: `1px solid ${focus ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
          boxShadow: focus ? `0 0 0 1px ${COLORS.gold}` : "none",
          borderRadius: 12,
          padding: "12px 14px",
          minHeight: 48,
        }}
      >
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke={COLORS.gold} strokeWidth={1.8} style={{ flexShrink: 0 }}>
          {iconPath}
        </svg>
        <div style={{ fontSize: 15, color: "rgba(255,255,255,0.9)", flex: 1, minHeight: 20 }}>{value}</div>
        <div style={{ width: 2, height: 18, background: COLORS.gold400, opacity: caretVisible ? 1 : 0 }} />
      </div>
    </div>
  );
};

export const PageTitle: React.FC<{ title: React.ReactNode; subtitle: string; style?: React.CSSProperties }> = ({
  title,
  subtitle,
  style,
}) => (
  <div style={style}>
    <div style={{ fontSize: 28, fontWeight: 700, color: "#fff", marginBottom: 6, lineHeight: "34px" }}>{title}</div>
    <div style={{ fontSize: 15, color: "rgba(255,255,255,0.8)", fontWeight: 500, marginBottom: 28, lineHeight: "18px" }}>{subtitle}</div>
  </div>
);
