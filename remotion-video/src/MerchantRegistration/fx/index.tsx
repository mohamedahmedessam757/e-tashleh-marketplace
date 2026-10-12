import React from "react";
import { AbsoluteFill } from "remotion";
import { COLORS } from "../timeline";

export const FrameBackground: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `
        radial-gradient(ellipse 55% 40% at 70% 20%, rgba(232,122,45,0.1), transparent 55%),
        radial-gradient(ellipse 45% 35% at 20% 80%, rgba(168,139,62,0.07), transparent 50%),
        ${COLORS.shell}
      `,
      zIndex: 0,
    }}
  />
);

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      zIndex: 60,
      pointerEvents: "none",
      background: "radial-gradient(ellipse 78% 72% at 50% 45%, transparent 42%, rgba(0,0,0,0.55) 100%)",
    }}
  />
);

/** No cut overlays — continuity comes from SoftFade + camera only. */
export const FXLayer: React.FC<{ frame: number }> = () => null;
