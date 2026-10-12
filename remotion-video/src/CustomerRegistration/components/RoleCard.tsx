import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_STACK } from "../timeline";

/** Exact RoleSelectionScreen button recreation */
export const RoleCard: React.FC<{
  title: string;
  subtitle?: string;
  variant: "customer" | "merchant" | "wholesale" | "earn";
  highlighted?: boolean;
  delay?: number;
}> = ({ title, subtitle, variant, highlighted = false, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 100 } });
  const pulse = highlighted ? Math.sin(frame / 7) * 0.5 + 0.5 : 0;

  const styles: Record<string, { bg: string; border: string; shadow: string }> = {
    customer: {
      bg: "linear-gradient(135deg, rgba(156, 138, 90, 0.9), rgba(138, 120, 75, 0.8))",
      border: "rgba(156, 138, 90, 0.5)",
      shadow: "rgba(156, 138, 90, 0.2)",
    },
    merchant: {
      bg: "linear-gradient(135deg, rgba(232, 122, 45, 0.9), rgba(200, 100, 35, 0.8))",
      border: "rgba(232, 122, 45, 0.5)",
      shadow: "rgba(232, 122, 45, 0.2)",
    },
    wholesale: {
      bg: "linear-gradient(135deg, rgba(46, 150, 94, 0.9), rgba(35, 120, 75, 0.8))",
      border: "rgba(46, 150, 94, 0.5)",
      shadow: "rgba(46, 150, 94, 0.2)",
    },
    earn: {
      bg: "linear-gradient(135deg, #ef4444, #b91c1c)",
      border: "rgba(255,255,255,0.2)",
      shadow: "rgba(239, 68, 68, 0.3)",
    },
  };
  const s = styles[variant];
  const isEarn = variant === "earn";

  return (
    <div
      style={{
        width: "100%",
        padding: isEarn ? 20 : 16,
        borderRadius: 12,
        background: s.bg,
        border: `1px solid ${s.border}`,
        boxShadow: highlighted
          ? `0 ${8 + pulse * 6}px ${28 + pulse * 16}px ${s.shadow}`
          : `0 4px 20px ${s.shadow}`,
        transform: `translateY(${interpolate(enter, [0, 1], [28, 0])}px) scale(${highlighted ? 1.03 + pulse * 0.015 : 0.97 + enter * 0.03})`,
        opacity: interpolate(enter, [0, 1], [0, 1]),
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 12,
        fontFamily: FONT_STACK,
        direction: "rtl",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {highlighted ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.22) 50%, transparent 65%)",
            transform: `translateX(${interpolate((frame * 3) % 100, [0, 100], [-120, 220])}%)`,
          }}
        />
      ) : null}

      <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative", zIndex: 1 }}>
        <div
          style={{
            width: isEarn ? 48 : 40,
            height: isEarn ? 48 : 40,
            borderRadius: "50%",
            background: isEarn ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)",
            border: isEarn ? "1px solid rgba(255,255,255,0.3)" : "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <RoleIcon variant={variant} />
        </div>
        <div>
          <div style={{ fontSize: isEarn ? 18 : 16, fontWeight: isEarn ? 900 : 700, color: "#fff", fontStyle: isEarn ? "italic" : "normal" }}>
            {title}
          </div>
          {subtitle ? (
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.8)", fontWeight: 700, marginTop: 2 }}>{subtitle}</div>
          ) : null}
        </div>
      </div>
      <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 18, position: "relative", zIndex: 1 }}>←</div>
    </div>
  );
};

const RoleIcon: React.FC<{ variant: string }> = ({ variant }) => {
  if (variant === "customer") {
    return (
      <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="#fff" strokeWidth={2}>
        <circle cx="12" cy="8" r="4" />
        <path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      </svg>
    );
  }
  if (variant === "merchant") {
    return (
      <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="#fff" strokeWidth={2}>
        <path d="M3 9l1-4h16l1 4" />
        <path d="M4 9v10h16V9" />
        <path d="M9 19v-6h6v6" />
      </svg>
    );
  }
  if (variant === "wholesale") {
    return (
      <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="#fff" strokeWidth={2}>
        <circle cx="9" cy="20" r="1.5" />
        <circle cx="18" cy="20" r="1.5" />
        <path d="M3 4h2l2.5 12h11l2-8H7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="#fff" strokeWidth={2}>
      <path d="M3 17l6-6 4 4 7-7" />
      <path d="M14 8h6v6" />
    </svg>
  );
};

export const RoleSelectionLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      background: COLORS.panel,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: 36,
      direction: "rtl",
      fontFamily: FONT_STACK,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        position: "absolute",
        top: "-10%",
        right: "-5%",
        width: 500,
        height: 500,
        borderRadius: "50%",
        background: "rgba(168,139,62,0.05)",
        filter: "blur(100px)",
        pointerEvents: "none",
      }}
    />
    <div
      style={{
        position: "absolute",
        bottom: "-10%",
        left: "-5%",
        width: 500,
        height: 500,
        borderRadius: "50%",
        background: "rgba(255,255,255,0.05)",
        filter: "blur(100px)",
        pointerEvents: "none",
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 0.03,
        backgroundImage:
          "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
        backgroundSize: "40px 40px",
        pointerEvents: "none",
      }}
    />
    <div style={{ width: "100%", maxWidth: 420, position: "relative", zIndex: 1 }}>{children}</div>
  </div>
);
