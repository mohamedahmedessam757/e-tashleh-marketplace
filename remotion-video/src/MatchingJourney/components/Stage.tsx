import React from "react";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { COLORS } from "../timeline";

/** Carton the customer is tracking. `tone` is null while it is still being checked. */
export const Carton: React.FC<{
  x?: number;
  y?: number;
  z?: number;
  tone?: "ok" | "bad" | null;
  spin?: number;
  label?: string;
}> = ({ x = 0, y = 0, z = 0, tone = null, spin = 0, label = "مكينة كامري" }) => {
  const edge = tone === "ok" ? COLORS.emerald : tone === "bad" ? "#fbbf24" : "rgba(196,169,92,0.7)";
  const face = (dark: string) => ({
    background: `linear-gradient(180deg, #c9a46a, ${dark})`,
    border: `2px solid ${edge}`,
    boxShadow: tone ? `0 0 22px ${edge}` : "none",
  });
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d" }}>
      {/* soft contact shadow */}
      <GroundDecal x={x} y={y} w={190} h={150} style={{ borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,0.5) 0%, transparent 70%)", opacity: 0.65 }} />
      <Box3D
        x={x}
        y={y}
        z={z}
        sx={168}
        sy={128}
        sz={110}
        extraTransform={`rotateZ(${spin}deg)`}
        faces={{
          top: { background: "linear-gradient(135deg, #e6c98a, #b8924e)", border: `2px solid ${edge}` },
          front: face("#8d6c3e"),
          back: face("#7a5c34"),
          left: face("#86643a"),
          right: face("#7d5d36"),
        }}
        content={{
          top: (
            <div style={{ position: "absolute", inset: 8, borderRadius: 8, background: "rgba(250,246,236,0.95)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
              <div style={{ fontSize: 16, fontWeight: 900, color: "#1a1408" }}>{label}</div>
              <div style={{ fontSize: 11, fontWeight: 900, color: tone === "ok" ? "#047857" : tone === "bad" ? "#92400e" : "#6b5a3a", fontFamily: "ui-monospace, monospace" }}>
                {tone === "ok" ? "MATCH ✓" : tone === "bad" ? "REVIEW" : "SA-4418"}
              </div>
            </div>
          ),
          front: (
            <div style={{ position: "absolute", inset: 0 }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 12, background: "rgba(196,169,92,0.55)" }} />
              {/* packing straps */}
              <div style={{ position: "absolute", top: 0, bottom: 0, left: 26, width: 12, background: "rgba(120,92,50,0.5)" }} />
              <div style={{ position: "absolute", top: 0, bottom: 0, right: 26, width: 12, background: "rgba(120,92,50,0.5)" }} />
            </div>
          ),
        }}
      />
    </div>
  );
};

/** Soft round glow halo lying on the floor under a point of interest. */
export const FloorGlow: React.FC<{ x?: number; y?: number; r?: number; color?: string; opacity?: number }> = ({
  x = 0,
  y = 0,
  r = 220,
  color = COLORS.cyan,
  opacity = 0.35,
}) => (
  <GroundDecal
    x={x}
    y={y}
    w={r * 2}
    h={r * 2}
    style={{ borderRadius: "50%", background: `radial-gradient(circle, ${color}55 0%, ${color}22 40%, transparent 72%)`, opacity }}
  />
);

/** Concentric pulse rings — used at verdicts and gates. */
export const PulseRing: React.FC<{ frame: number; period?: number; color?: string; r?: number; max?: number }> = ({
  frame,
  period = 55,
  color = COLORS.cyan,
  r = 130,
  max = 300,
}) => {
  const t = ((frame % period) + period) % period;
  const p = t / period;
  const size = r + (max - r) * p;
  return (
    <GroundDecal
      x={0}
      y={0}
      w={size * 2}
      h={size * 2}
      style={{
        borderRadius: "50%",
        border: `2px solid ${color}`,
        opacity: 0.55 * (1 - p),
        boxShadow: `0 0 18px ${color}66`,
      }}
    />
  );
};

export const World: React.FC<{
  tilt: number;
  orbit: number;
  scale?: number;
  top?: string;
  children: React.ReactNode;
}> = ({ tilt, orbit, scale = 0.86, top = "58%", children }) => (
  <div style={{ position: "absolute", left: "50%", top, width: 0, height: 0, transformStyle: "preserve-3d", transform: `scale3d(${scale}, ${scale}, ${scale}) rotateX(${tilt}deg) rotateZ(${orbit}deg)` }}>
    {children}
  </div>
);

/** Ground plane: warm radial light pool over a faint tech grid — depth without noise. */
export const Floor: React.FC = () => (
  <>
    <div
      style={{
        position: "absolute",
        left: -900,
        top: -700,
        width: 1800,
        height: 1400,
        transform: "translateZ(0px)",
        background:
          "radial-gradient(ellipse at 50% 45%, rgba(48,62,86,0.7) 0%, rgba(14,19,30,0.3) 55%, transparent 74%)",
      }}
    />
    <div
      style={{
        position: "absolute",
        left: -900,
        top: -700,
        width: 1800,
        height: 1400,
        transform: "translateZ(1px)",
        background:
          "repeating-linear-gradient(0deg, rgba(120,150,190,0.07) 0 1px, transparent 1px 90px), repeating-linear-gradient(90deg, rgba(120,150,190,0.07) 0 1px, transparent 1px 90px)",
        maskImage: "radial-gradient(ellipse at 50% 45%, #000 0%, transparent 70%)",
        WebkitMaskImage: "radial-gradient(ellipse at 50% 45%, #000 0%, transparent 70%)",
      }}
    />
  </>
);