import React from "react";
import { COLORS } from "../timeline";

/** Glass morphism panel matching Frontend AuthLayout. */
export const glassPanelStyle: React.CSSProperties = {
  background: `${COLORS.panel}cc`,
  backdropFilter: "blur(24px)",
  WebkitBackdropFilter: "blur(24px)",
  border: `1px solid ${COLORS.border}`,
  borderRadius: 24,
  boxShadow: "0 25px 50px rgba(0,0,0,0.45)",
  position: "relative",
  overflow: "hidden",
};

export const GlassRimLight: React.FC = () => (
  <div
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 1,
      background: `linear-gradient(90deg, transparent, ${COLORS.gold500}80, transparent)`,
      opacity: 0.5,
      pointerEvents: "none",
    }}
  />
);

export const GoldGlowOrb: React.FC<{ x?: string; y?: string; size?: number }> = ({
  x = "10%",
  y = "-10%",
  size = 500,
}) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: size,
      height: size,
      borderRadius: "50%",
      background: `${COLORS.gold500}1a`,
      filter: "blur(100px)",
      pointerEvents: "none",
    }}
  />
);
