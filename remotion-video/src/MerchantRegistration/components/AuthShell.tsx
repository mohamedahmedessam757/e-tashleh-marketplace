import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { GlassRimLight, GoldGlowOrb, glassPanelStyle } from "../fx/glassPanel";
import { COLORS, FONT_STACK } from "../timeline";

/** Mirrors Frontend AuthLayout: back + logo + lang slot, gold hairline card, SSL footer. */
export const AuthShell: React.FC<{
  children: React.ReactNode;
  enterFrom?: "bottom" | "scale" | "none";
  width?: number;
  /** Register screens use wide card (max-w-4xl spirit) */
  wide?: boolean;
}> = ({ children, enterFrom = "none", width, wide = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 95, mass: 0.7 } });
  const opacity = enterFrom === "none" ? 1 : interpolate(frame, [0, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const maxW = width ?? (wide ? 720 : 480);
  const transform =
    enterFrom === "bottom"
      ? `translateY(${interpolate(enter, [0, 1], [40, 0])}px)`
      : enterFrom === "scale"
        ? `scale(${0.94 + enter * 0.06})`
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
        padding: "24px 32px",
        direction: "rtl",
        fontFamily: FONT_STACK,
        overflow: "hidden",
      }}
    >
      <GoldGlowOrb x="78%" y="-18%" size={480} />
      <GoldGlowOrb x="-18%" y="72%" size={400} color="rgba(232,122,45,0.1)" />

      <div style={{ width: "100%", maxWidth: maxW, opacity, transform }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "rgba(255,255,255,0.6)",
              fontSize: 14,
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
              backdropFilter: "blur(8px)",
            }}
          >
            <Img
              src={staticFile("logo.webp")}
              style={{ width: 32, height: 32, objectFit: "contain", filter: "brightness(0) invert(1)" }}
            />
          </div>
          {/* Language toggle placeholder — matches AuthLayout third slot */}
          <div
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.12)",
              fontSize: 11,
              fontWeight: 700,
              color: "rgba(255,255,255,0.55)",
              letterSpacing: "0.06em",
            }}
          >
            AR
          </div>
        </div>

        <div
          style={{
            ...glassPanelStyle,
            background: "rgba(26,24,20,0.8)",
            padding: wide ? "22px 24px" : "22px 20px",
            borderRadius: 24,
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Gold top hairline — AuthLayout */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 2,
              background: "linear-gradient(90deg, transparent, rgba(168,139,62,0.5), transparent)",
              opacity: 0.7,
            }}
          />
          <GlassRimLight />
          {children}
        </div>

        <div
          style={{
            textAlign: "center",
            marginTop: 14,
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
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
          Secure 256-bit SSL Connection
        </div>
      </div>
    </div>
  );
};
