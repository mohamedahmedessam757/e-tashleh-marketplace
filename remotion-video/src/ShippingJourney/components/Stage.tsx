import React from "react";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { COLORS } from "../timeline";

/** Carton the customer is tracking. `tone` is null while it is still being processed.
 *  NOTE: never render this with opacity < 1 — a translucent ancestor flattens preserve-3d. */
export const Carton: React.FC<{
  x?: number;
  y?: number;
  z?: number;
  tone?: "ok" | "bad" | null;
  spin?: number;
  label?: string;
  /** Uniform size multiplier — 1 fits a truck trailer, ~0.6 fits inside it. */
  scale?: number;
}> = ({ x = 0, y = 0, z = 0, tone = null, spin = 0, label = "مكينة كامري", scale = 1 }) => {
  const edge = tone === "ok" ? COLORS.emerald : tone === "bad" ? "#fbbf24" : "rgba(196,169,92,0.7)";
  const face = (dark: string) => ({
    background: `linear-gradient(180deg, #c9a46a, ${dark})`,
    border: `2px solid ${edge}`,
    boxShadow: tone ? `0 0 22px ${edge}` : "none",
  });
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d" }}>
      {/* soft contact shadow */}
      <GroundDecal x={x} y={y} w={190 * scale} h={150 * scale} style={{ borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,0.5) 0%, transparent 70%)", opacity: 0.65 }} />
      <Box3D
        x={x}
        y={y}
        z={z}
        sx={168 * scale}
        sy={128 * scale}
        sz={110 * scale}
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
              <div style={{ fontSize: Math.max(12, 16 * scale), fontWeight: 900, color: "#1a1408" }}>{label}</div>
              <div style={{ fontSize: Math.max(9, 11 * scale), fontWeight: 900, color: tone === "ok" ? "#047857" : tone === "bad" ? "#92400e" : "#6b5a3a", fontFamily: "ui-monospace, monospace" }}>
                {tone === "ok" ? "SHIP ✓" : tone === "bad" ? "HOLD" : "SA-7741"}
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

/** Concentric pulse rings — used at verdicts, arrivals and gates. */
export const PulseRing: React.FC<{ frame: number; period?: number; color?: string; r?: number; max?: number; x?: number; y?: number }> = ({
  frame,
  period = 55,
  color = COLORS.cyan,
  r = 130,
  max = 300,
  x = 0,
  y = 0,
}) => {
  const t = ((frame % period) + period) % period;
  const p = t / period;
  const size = r + (max - r) * p;
  return (
    <GroundDecal
      x={x}
      y={y}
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
        background: "radial-gradient(ellipse at 50% 45%, rgba(48,62,86,0.7) 0%, rgba(14,19,30,0.3) 55%, transparent 74%)",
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

/** Truck tire with real thickness — stacked discs fake the rubber depth, polished hub on the outer face. */
const Tire: React.FC<{ x: number; y: number; r: number; spin: number }> = ({ x, y, r, spin }) => {
  const side = Math.sign(x);
  const half = 12; // half of the tire thickness along the axle
  // dark rubber with raised tread blocks around the perimeter
  const tread =
    "conic-gradient(from 4deg, #0e0e11 0 38deg, #23232b 38deg 48deg, #0e0e11 48deg 128deg, #23232b 128deg 138deg, #0e0e11 138deg 218deg, #23232b 218deg 228deg, #0e0e11 228deg 308deg, #23232b 308deg 318deg, #0e0e11 318deg)";
  const disc = (cx: number, bg: string): React.CSSProperties => ({
    position: "absolute",
    left: -r,
    top: -r,
    width: r * 2,
    height: r * 2,
    borderRadius: "50%",
    transform: `translate3d(${cx}px, ${y}px, ${r}px) rotateY(90deg) rotateZ(${spin}deg)`,
    background: bg,
    border: "3px solid #060608",
  });
  return (
    <React.Fragment>
      {/* rubber body — three stacked discs give the tire visible thickness */}
      {[-0.55, 0, 0.55].map((o) => (
        <div key={o} style={disc(x + o * side * half, tread)} />
      ))}
      {/* outer sidewall — rubber shoulder, polished gold rim, bright hub cap */}
      <div style={disc(x + side * half, "radial-gradient(circle, #E9D9A8 0 8%, #C4A95C 8% 24%, #6e5a33 24% 28%, #191a20 28% 44%, transparent 45%), " + tread)} />
      {/* inner sidewall — simpler, mostly hidden by the body */}
      <div style={disc(x - side * half, "radial-gradient(circle, #C4A95C 0 20%, #6e5a33 20% 26%, #131419 26% 45%, transparent 46%), " + tread)} />
    </React.Fragment>
  );
};

/** Branded carrier van — front (cab) faces local +y. `angle` rotates it in the ground plane (deg).
 *  `scale` sizes the whole van uniformly (used bigger in the carrier scene).
 *  NOTE: never render this with opacity < 1 — a translucent ancestor flattens preserve-3d. */
export const Van: React.FC<{ x: number; y: number; z?: number; angle?: number; wheelSpin?: number; scale?: number }> = ({ x, y, z = 0, angle = 0, wheelSpin = 0, scale = 1 }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(${x}px, ${y}px, ${z}px) rotateZ(${angle}deg) scale3d(${scale}, ${scale}, ${scale})` }}>
    <GroundDecal x={0} y={10} w={340} h={475} style={{ borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,0.55) 0%, transparent 70%)", opacity: 0.6 }} />

    {/* chassis rails — the undercarriage that grounds the body */}
    <Box3D x={0} y={-55} z={0} sx={100} sy={290} sz={16} faces={{ top: { background: "#14110c" }, front: { background: "#0d0b08" }, back: { background: "#0d0b08" }, left: { background: "#0d0b08" }, right: { background: "#0d0b08" } }} />

    {/* cab back wall — bulkhead behind the glasshouse */}
    <Box3D x={0} y={52} z={5} sx={136} sy={12} sz={100} faces={{ front: { background: "#1a160f" }, back: { background: "#14110b" }, left: { background: "#17130c" }, right: { background: "#17130c" } }} />

    {/* trailer — ribbed bronze freight box with livery */}
    <Box3D
      x={0}
      y={-70}
      z={22}
      sx={175}
      sy={235}
      sz={118}
      faces={{
        top: { background: "linear-gradient(90deg, #3d331c, #463a20)", border: "1px solid rgba(196,169,92,0.6)" },
        front: { background: "linear-gradient(180deg, #342b18, #221c10)", border: "1px solid rgba(196,169,92,0.55)" },
        back: { background: "#241d10", border: "1px solid rgba(196,169,92,0.4)" },
        left: { background: "linear-gradient(180deg, #3a3020, #1d180e)", border: "1px solid rgba(196,169,92,0.45)" },
        right: { background: "linear-gradient(180deg, #3a3020, #1d180e)", border: "1px solid rgba(196,169,92,0.45)" },
      }}
      content={{
        left: (
          <div style={{ position: "absolute", inset: 0, transform: "rotate(180deg)" }}>
            <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg, rgba(0,0,0,0.28) 0 3px, transparent 3px 30px)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, top: 8, height: 4, background: "rgba(196,169,92,0.3)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 30, height: 9, background: "rgba(196,169,92,0.5)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 16, background: "rgba(0,0,0,0.5)" }} />
            <span style={{ position: "absolute", left: "50%", top: "46%", transform: "translate(-50%,-50%)", fontSize: 22, fontWeight: 900, color: COLORS.gold400, letterSpacing: "0.08em", fontFamily: "ui-monospace, monospace", whiteSpace: "nowrap", textShadow: "0 2px 8px rgba(0,0,0,0.65)" }}>e-tashleh · SHIP</span>
            {/* rear-axle wheel arches */}
            <div style={{ position: "absolute", left: "calc(54.5% - 38px)", bottom: 0, width: 76, height: 42, borderRadius: "50% 50% 0 0", background: "#0c0a07" }} />
            <div style={{ position: "absolute", left: "calc(31% - 38px)", bottom: 0, width: 76, height: 42, borderRadius: "50% 50% 0 0", background: "#0c0a07" }} />
          </div>
        ),
        right: (
          <div style={{ position: "absolute", inset: 0 }}>
            <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg, rgba(0,0,0,0.28) 0 3px, transparent 3px 30px)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, top: 8, height: 4, background: "rgba(196,169,92,0.3)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 30, height: 9, background: "rgba(196,169,92,0.5)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 16, background: "rgba(0,0,0,0.5)" }} />
            <span style={{ position: "absolute", left: "50%", top: "46%", transform: "translate(-50%,-50%)", fontSize: 22, fontWeight: 900, color: COLORS.gold400, letterSpacing: "0.08em", fontFamily: "ui-monospace, monospace", whiteSpace: "nowrap", textShadow: "0 2px 8px rgba(0,0,0,0.65)" }}>e-tashleh · SHIP</span>
            {/* rear-axle wheel arches */}
            <div style={{ position: "absolute", left: "calc(54.5% - 38px)", bottom: 0, width: 76, height: 42, borderRadius: "50% 50% 0 0", background: "#0c0a07" }} />
            <div style={{ position: "absolute", left: "calc(31% - 38px)", bottom: 0, width: 76, height: 42, borderRadius: "50% 50% 0 0", background: "#0c0a07" }} />
          </div>
        ),
        back: (
          <React.Fragment>
            {/* double rear doors with hinges + handles */}
            {[0, 1].map((d) => (
              <div
                key={d}
                style={{
                  position: "absolute",
                  top: 10,
                  bottom: 30,
                  left: d === 0 ? "7%" : "51%",
                  width: "42%",
                  border: "1px solid rgba(196,169,92,0.45)",
                  borderRadius: 3,
                  background: "linear-gradient(180deg, #332a18, #221b10)",
                  boxShadow: "inset 0 0 14px rgba(0,0,0,0.4)",
                }}
              >
                <div style={{ position: "absolute", inset: 5, background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 2px, transparent 2px 16px)" }} />
                {/* hinges on the outer edge */}
                {[10, "42%", "74%"].map((h) => (
                  <div key={String(h)} style={{ position: "absolute", top: h, [d === 0 ? "left" : "right"]: 3, width: 6, height: 12, borderRadius: 2, background: "rgba(196,169,92,0.6)" }} />
                ))}
                {/* handle beside the center seam */}
                <div style={{ position: "absolute", left: "50%", top: "40%", transform: `translateX(${d === 0 ? "-160%" : "60%"})`, width: 5, height: 26, borderRadius: 3, background: "rgba(228,204,150,0.75)", boxShadow: "0 0 6px rgba(196,169,92,0.5)" }} />
              </div>
            ))}
            {/* center seam */}
            <div style={{ position: "absolute", left: "50%", top: 8, bottom: 8, width: 3, transform: "translateX(-50%)", background: "rgba(0,0,0,0.55)" }} />
            {/* bright taillights */}
            {[26, 133].map((l) => (
              <div key={l} style={{ position: "absolute", left: l, bottom: 13, width: 20, height: 13, borderRadius: 3, background: "#ef4444", boxShadow: "0 0 16px rgba(239,68,68,0.85)" }}>
                <div style={{ position: "absolute", left: 3, top: 3, right: 3, bottom: 4, borderRadius: 2, background: "rgba(255,220,220,0.55)" }} />
              </div>
            ))}
            {/* mud flaps */}
            <div style={{ position: "absolute", left: "12%", bottom: 0, width: "15%", height: 13, background: "#0a0806", borderRadius: "2px 2px 0 0" }} />
            <div style={{ position: "absolute", right: "12%", bottom: 0, width: "15%", height: 13, background: "#0a0806", borderRadius: "2px 2px 0 0" }} />
            {/* plate + fleet tag */}
            <div style={{ position: "absolute", left: "50%", bottom: 11, transform: "translateX(-50%)", width: 46, height: 14, borderRadius: 2, background: "#e8e0cc", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 9, fontWeight: 900, color: "#1a1408", fontFamily: "ui-monospace, monospace", letterSpacing: "0.08em", direction: "ltr" }}>SA 7741</span>
            </div>
            <div style={{ position: "absolute", left: "50%", top: 3, transform: "translateX(-50%)", fontSize: 9, fontWeight: 900, color: "rgba(228,204,150,0.6)", fontFamily: "ui-monospace, monospace", direction: "ltr", letterSpacing: "0.1em" }}>e-tashleh · SHIP</div>
          </React.Fragment>
        ),
      }}
    />

    {/* cab — charcoal glasshouse, gold trim */}
    <Box3D
      x={0}
      y={105}
      z={10}
      sx={125}
      sy={95}
      sz={95}
      faces={{
        front: { background: "linear-gradient(180deg, #322c24, #211d16)", border: "1px solid rgba(196,169,92,0.55)" },
        top: { background: "#26221a", border: "1px solid rgba(196,169,92,0.45)" },
        left: { background: "linear-gradient(180deg, #26221a, #17130d)", border: "1px solid rgba(196,169,92,0.3)" },
        right: { background: "linear-gradient(180deg, #26221a, #17130d)", border: "1px solid rgba(196,169,92,0.3)" },
      }}
      content={{
        front: (
          <div style={{ position: "absolute", inset: 0 }}>
            {/* windshield with a reflection streak */}
            <div style={{ position: "absolute", inset: "8px 10px 48% 10px", borderRadius: 9, overflow: "hidden", background: "linear-gradient(180deg, rgba(175,205,225,0.45), rgba(16,22,30,0.92))", border: "1px solid rgba(196,169,92,0.35)" }}>
              <div style={{ position: "absolute", top: -20, left: "18%", width: 16, height: "150%", transform: "rotate(24deg)", background: "rgba(255,255,255,0.14)" }} />
            </div>
            {/* gold trim line under the glass */}
            <div style={{ position: "absolute", left: 10, right: 10, top: "54%", height: 4, borderRadius: 3, background: "rgba(196,169,92,0.4)" }} />
            {/* grille */}
            <div style={{ position: "absolute", left: "26%", right: "26%", bottom: "15%", height: 11, borderRadius: 3, background: "repeating-linear-gradient(90deg, #0f0d0a 0 4px, #1e1a12 4px 8px)", border: "1px solid rgba(196,169,92,0.3)" }} />
            {/* headlights */}
            <div style={{ position: "absolute", left: "7%", bottom: "17%", width: "16%", height: "12%", borderRadius: 4, background: "linear-gradient(180deg, rgba(255,244,214,0.95), rgba(228,204,150,0.65))", boxShadow: "0 0 12px rgba(255,240,200,0.55)" }} />
            <div style={{ position: "absolute", right: "7%", bottom: "17%", width: "16%", height: "12%", borderRadius: 4, background: "linear-gradient(180deg, rgba(255,244,214,0.95), rgba(228,204,150,0.65))", boxShadow: "0 0 12px rgba(255,240,200,0.55)" }} />
          </div>
        ),
        top: (
          <div style={{ position: "absolute", inset: 0 }}>
            {/* roof marker lights */}
            {[16, 46, 76].map((l) => (
              <div key={l} style={{ position: "absolute", left: `${l}%`, bottom: 4, width: 9, height: 5, borderRadius: 2, background: "#fbbf24", boxShadow: "0 0 8px rgba(251,191,36,0.8)", opacity: 0.9 }} />
            ))}
          </div>
        ),
        left: (
          <div style={{ position: "absolute", inset: 0 }}>
            <div style={{ position: "absolute", left: "50%", top: 9, transform: "translateX(-50%)", width: 70, height: 32, borderRadius: 6, background: "linear-gradient(180deg, rgba(165,195,215,0.4), rgba(14,18,24,0.92))", border: "1px solid rgba(196,169,92,0.3)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 8, height: 4, background: "rgba(196,169,92,0.3)" }} />
            {/* door handle + front-wheel arch */}
            <div style={{ position: "absolute", left: "50%", top: "48%", transform: "translateX(-50%)", width: 14, height: 5, borderRadius: 3, background: "rgba(228,204,150,0.6)" }} />
            <div style={{ position: "absolute", left: "calc(50% - 35px)", bottom: 0, width: 70, height: 42, borderRadius: "50% 50% 0 0", background: "#0c0a07" }} />
          </div>
        ),
        right: (
          <div style={{ position: "absolute", inset: 0 }}>
            <div style={{ position: "absolute", left: "50%", top: 9, transform: "translateX(-50%)", width: 70, height: 32, borderRadius: 6, background: "linear-gradient(180deg, rgba(165,195,215,0.4), rgba(14,18,24,0.92))", border: "1px solid rgba(196,169,92,0.3)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 8, height: 4, background: "rgba(196,169,92,0.3)" }} />
            {/* door handle + front-wheel arch */}
            <div style={{ position: "absolute", left: "50%", top: "48%", transform: "translateX(-50%)", width: 14, height: 5, borderRadius: 3, background: "rgba(228,204,150,0.6)" }} />
            <div style={{ position: "absolute", left: "calc(50% - 35px)", bottom: 0, width: 70, height: 42, borderRadius: "50% 50% 0 0", background: "#0c0a07" }} />
          </div>
        ),
      }}
    />

    {/* front bumper with plate */}
    <Box3D
      x={0}
      y={150}
      z={0}
      sx={132}
      sy={16}
      sz={22}
      faces={{ front: { background: "linear-gradient(180deg, #1c1813, #12100b)", border: "1px solid rgba(196,169,92,0.4)" }, top: { background: "#14110c" }, left: { background: "#0d0b08" }, right: { background: "#0d0b08" } }}
      content={{
        front: (
          <div style={{ position: "absolute", inset: 0 }}>
            <div style={{ position: "absolute", left: "50%", top: 4, transform: "translateX(-50%)", width: 46, height: 13, borderRadius: 2, background: "#e8e0cc", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 9, fontWeight: 900, color: "#1a1408", fontFamily: "ui-monospace, monospace", letterSpacing: "0.08em", direction: "ltr" }}>SA 7741</span>
            </div>
          </div>
        ),
      }}
    />

    {/* rear bumper with reflectors */}
    <Box3D
      x={0}
      y={-194}
      z={0}
      sx={150}
      sy={14}
      sz={18}
      faces={{ back: { background: "linear-gradient(180deg, #1c1813, #12100b)", border: "1px solid rgba(196,169,92,0.35)" }, top: { background: "#14110c" }, left: { background: "#0d0b08" }, right: { background: "#0d0b08" } }}
      content={{
        back: (
          <div style={{ position: "absolute", inset: 0 }}>
            <div style={{ position: "absolute", left: 8, bottom: 3, width: 22, height: 5, borderRadius: 2, background: "#ef4444", boxShadow: "0 0 8px rgba(239,68,68,0.6)" }} />
            <div style={{ position: "absolute", right: 8, bottom: 3, width: 22, height: 5, borderRadius: 2, background: "#ef4444", boxShadow: "0 0 8px rgba(239,68,68,0.6)" }} />
          </div>
        ),
      }}
    />

    {/* side mirrors on the A-pillars */}
    {[72, -72].map((mx) => (
      <Box3D key={mx} x={mx} y={140} z={58} sx={5} sy={16} sz={26} faces={{ front: { background: "#26221a" }, left: { background: "#14110c" }, right: { background: "#14110c" } }} />
    ))}

    {/* wheels — dual rear axles proud of the trailer, front axle tucked under the cab */}
    {([
      [-115, 98],
      [-60, 98],
      [105, 58],
    ] as const).map(([wy, wx]) => <Tire key={`${wx}-${wy}`} x={wx} y={wy} r={30} spin={wheelSpin} />)}
  </div>
);