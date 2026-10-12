import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_STACK, TIERS } from "../timeline";

type RateHeroProps = {
  percent: number;
  size?: number;
  glow?: boolean;
  subtitle?: string;
  tierLabel?: string;
};

/** The viral hero — climbing cashback %. */
export const RateHero: React.FC<RateHeroProps> = ({
  percent,
  size = 220,
  glow = true,
  subtitle,
  tierLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame, fps, config: { damping: 11, stiffness: 140 } });
  const pulse = 1 + Math.sin(frame / 9) * 0.012;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
        transform: `scale(${interpolate(slam, [0, 1], [0.7, 1]) * pulse})`,
        fontFamily: FONT_STACK,
        direction: "rtl",
        zIndex: 20,
      }}
    >
      {tierLabel ? (
        <div
          style={{
            fontSize: 13,
            fontWeight: 900,
            letterSpacing: "0.18em",
            color: COLORS.gold400,
            textTransform: "uppercase",
          }}
        >
          {tierLabel}
        </div>
      ) : null}
      <div
        style={{
          fontSize: size,
          fontWeight: 900,
          lineHeight: 0.9,
          letterSpacing: "-0.06em",
          color: "#fff",
          textShadow: glow
            ? `0 0 60px ${COLORS.goldGlow}, 0 20px 60px rgba(0,0,0,0.55)`
            : "0 12px 40px rgba(0,0,0,0.5)",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        {percent}
        <span style={{ fontSize: size * 0.45, color: COLORS.gold400 }}>%</span>
      </div>
      {subtitle ? (
        <div style={{ fontSize: 16, fontWeight: 600, color: "rgba(255,255,255,0.45)", maxWidth: 420, textAlign: "center" }}>
          {subtitle}
        </div>
      ) : null}
    </div>
  );
};

/** Liquid gold fill bar — PhonePe-style accumulation. */
export const GoldLiquidBar: React.FC<{ progress: number; width?: number | string }> = ({
  progress,
  width = "100%",
}) => (
  <div
    style={{
      width,
      height: 8,
      borderRadius: 999,
      background: "rgba(255,255,255,0.08)",
      overflow: "hidden",
      position: "relative",
      direction: "ltr",
    }}
  >
    <div
      style={{
        width: `${Math.max(0, Math.min(100, progress))}%`,
        height: "100%",
        borderRadius: 999,
        background: `linear-gradient(90deg, ${COLORS.blue}, ${COLORS.gold}, ${COLORS.gold400})`,
        boxShadow: `0 0 18px ${COLORS.goldGlow}`,
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(180deg, rgba(255,255,255,0.35) 0%, transparent 55%)",
        }}
      />
    </div>
  </div>
);

export const TierChip: React.FC<{
  tier: (typeof TIERS)[number];
  active: boolean;
  style?: React.CSSProperties;
}> = ({ tier, active, style }) => (
  <div
    style={{
      padding: "10px 14px",
      borderRadius: 14,
      background: active ? `${tier.accent}22` : "rgba(255,255,255,0.04)",
      border: `1px solid ${active ? tier.accent + "88" : "rgba(255,255,255,0.1)"}`,
      backdropFilter: "blur(12px)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 2,
      minWidth: 88,
      boxShadow: active ? `0 0 24px ${tier.accent}44` : undefined,
      ...style,
    }}
  >
    <span style={{ fontSize: 11, fontWeight: 900, color: active ? "#fff" : "rgba(255,255,255,0.35)" }}>{tier.label}</span>
    <span style={{ fontSize: 18, fontWeight: 900, color: active ? COLORS.gold400 : "rgba(255,255,255,0.25)" }}>
      {tier.profit}%
    </span>
  </div>
);
