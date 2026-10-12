import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLORS, FONT_STACK } from "../timeline";

export const LogoScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hero = spring({ frame, fps, config: { damping: 14, stiffness: 80 } });
  const titleOp = interpolate(frame, [18, 32], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const subOp = interpolate(frame, [32, 44], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const logoOp = interpolate(hero, [0, 1], [0.35, 1]);

  return (
    <AbsoluteFill
      style={{
        background: COLORS.shell,
        justifyContent: "center",
        alignItems: "center",
        gap: 14,
      }}
    >
      <div
        style={{
          width: 280,
          height: 280,
          borderRadius: 32,
          background: "#050504",
          border: "1px solid rgba(168,139,62,0.4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 0 80px rgba(168,139,62,0.28)",
          transform: `scale(${0.88 + hero * 0.12})`,
          opacity: logoOp,
          overflow: "hidden",
          padding: 0,
        }}
      >
        <Img
          src={staticFile("logo-full.webp")}
          style={{ width: 240, height: 240, objectFit: "contain" }}
        />
      </div>
      <div
        style={{
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: "0.12em",
          color: "rgba(255,255,255,0.92)",
          opacity: titleOp,
          fontFamily: FONT_STACK,
        }}
      >
        E-TASHLEH
      </div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: COLORS.gold400,
          opacity: subOp,
          fontFamily: FONT_STACK,
        }}
      >
        Trusted Partner Since 2005
      </div>
    </AbsoluteFill>
  );
};
