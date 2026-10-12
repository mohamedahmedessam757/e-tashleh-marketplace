import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { GlassRimLight, GoldGlowOrb, glassPanelStyle } from "../fx/glassPanel";
import { COLORS, FONT_STACK } from "../timeline";

/** Pixel-faithful port of Frontend AuthLayout.tsx */
export const AuthShell: React.FC<{
  title?: string;
  children: React.ReactNode;
  enterFrom?: "bottom" | "scale" | "none";
  width?: number;
}> = ({ children, enterFrom = "bottom", width = 460 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 95, mass: 0.7 } });
  const opacity = interpolate(frame, [0, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const transform =
    enterFrom === "bottom"
      ? `translateY(${interpolate(enter, [0, 1], [56, 0])}px) scale(${0.94 + enter * 0.06})`
      : enterFrom === "scale"
        ? `scale(${0.82 + enter * 0.18}) rotateX(${interpolate(enter, [0, 1], [12, 0])}deg)`
        : "none";

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: COLORS.panel,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "36px 40px",
        direction: "rtl",
        fontFamily: FONT_STACK,
        overflow: "hidden",
      }}
    >
      <GoldGlowOrb x="78%" y="-18%" size={520} />
      <GoldGlowOrb x="-18%" y="72%" size={420} />

      <div style={{ width: "100%", maxWidth: width, opacity, transform, transformStyle: "preserve-3d" }}>
        {/* Top bar: Back · Logo · spacer — mirrors AuthLayout */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "rgba(255,255,255,0.6)",
              fontSize: 14,
              fontWeight: 500,
              padding: "8px 14px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.04)",
            }}
          >
            <span style={{ fontSize: 16 }}>→</span>
            <span>عودة</span>
          </div>

          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              background: "rgba(255,255,255,0.1)",
              border: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backdropFilter: "blur(12px)",
              boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            }}
          >
            <Img
              src={staticFile("logo.webp")}
              style={{ width: 32, height: 32, objectFit: "contain", filter: "brightness(0) invert(1)" }}
            />
          </div>

          <div style={{ width: 72 }} />
        </div>

        {/* Glass card */}
        <div style={{ ...glassPanelStyle, padding: "28px 26px", borderRadius: 24 }}>
          <GlassRimLight />
          {children}
        </div>

        <div
          style={{
            textAlign: "center",
            marginTop: 18,
            fontSize: 10,
            color: "rgba(255,255,255,0.3)",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            fontFamily: "monospace",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px #22c55e" }} />
          Secure 256-bit SSL Connection
        </div>
      </div>
    </div>
  );
};
