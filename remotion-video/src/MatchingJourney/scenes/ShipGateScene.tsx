import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { IconTruck } from "../../OrderGuarantee/components/Icons";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const LANE_X = -40;
const GATE_Y = 40;

/** Shipping checkpoint: a real gate — two posts, a sign, a boom barrier —
 *  and it opens only for a matched part. */
export const ShipGateScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const open = spring({ frame: frame - sec(1.6), fps, config: { damping: 12, stiffness: 95 } });
  const pass = interpolate(frame, [sec(2.3), sec(4.3)], [0, 1], cl);
  const barAngle = interpolate(open, [0, 1], [0, -85]);
  const tilt = 60 + Math.sin(frame / 47) * 1.6;
  const orbit = -5 + Math.sin(frame / 45) * 1.4;
  const shipped = pass > 0.85;
  const truckIn = interpolate(pass, [0.3, 0.9], [0.3, 1], cl);
  const signSway = Math.sin(frame / 17) * 1.2;
  const cartonY = interpolate(pass, [0, 1], [260, -320]);

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          بوابة الشحن… <span style={{ color: COLORS.emerald }}>ما يعدي غير المطابق بس</span>
        </div>
        <StatusPill text={shipped ? "SHIPPED · انشحنت" : "READY_FOR_SHIPPING · عند البوابة"} color={shipped ? COLORS.emerald : COLORS.cyan} />
      </div>
      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 36%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.8} top="62%">
          <Floor />
          <FloorGlow color={COLORS.emerald} r={260} opacity={0.22} />
          <FloorGlow x={LANE_X} y={GATE_Y} color={COLORS.gold} r={170} opacity={0.16} />
          <FloorGlow x={LANE_X} y={-560} color={COLORS.emerald} r={210} opacity={0.18 * truckIn} />

          {/* shipping lane running through the gate */}
          <GroundDecal
            x={LANE_X}
            y={-80}
            w={130}
            h={1000}
            style={{
              background: "linear-gradient(180deg, transparent, rgba(34,197,94,0.10) 30%, rgba(34,197,94,0.10) 70%, transparent)",
              borderLeft: "2px dashed rgba(34,197,94,0.35)",
              borderRight: "2px dashed rgba(34,197,94,0.35)",
            }}
          />
          {/* stop line just before the gate */}
          <GroundDecal x={LANE_X} y={140} w={280} h={14} style={{ borderRadius: 8, background: COLORS.emerald, opacity: 0.45 }} />

          {/* gate posts */}
          {[-150, 150].map((x) => (
            <Box3D
              key={x}
              x={x}
              y={GATE_Y}
              sx={22}
              sy={22}
              sz={240}
              faces={{
                front: { background: "linear-gradient(180deg, #2a2318, #17130c)", border: "1px solid rgba(196,169,92,0.4)" },
                back: { background: "#17130c" },
                left: { background: "#131009" },
                right: { background: "#131009" },
                top: { background: COLORS.emerald, boxShadow: `0 0 16px ${COLORS.emerald}` },
              }}
            />
          ))}
          {/* top beam */}
          <Box3D
            x={0}
            y={GATE_Y}
            z={238}
            sx={340}
            sy={18}
            sz={16}
            faces={{
              top: { background: "#241d0f", border: "1px solid rgba(196,169,92,0.5)" },
              front: { background: "#1A1814", border: "1px solid rgba(196,169,92,0.4)" },
              left: { background: "#151310" },
              right: { background: "#151310" },
            }}
          />
          {/* hanging sign */}
          <Box3D
            x={0}
            y={GATE_Y}
            z={170}
            sx={180}
            sy={10}
            sz={60}
            extraTransform={`rotateZ(${signSway}deg)`}
            faces={{
              front: { background: "rgba(8,30,16,0.95)", border: `2px solid ${COLORS.emerald}`, boxShadow: `0 0 20px rgba(34,197,94,0.25)` },
              back: { background: "#062416" },
              left: { background: "#051c11" },
              right: { background: "#051c11" },
              top: { background: "#08301d" },
            }}
            content={{
              front: (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", direction: "rtl" }}>
                  <span style={{ fontSize: 21, fontWeight: 900, color: COLORS.emerald, whiteSpace: "nowrap" }}>✓ للمطابق فقط</span>
                </div>
              ),
            }}
          />
          {/* boom barrier — lifts once the part is cleared */}
          <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(-150px, ${GATE_Y}px, 118px) rotateY(${barAngle}deg)` }}>
            <Box3D
              x={150}
              y={0}
              sx={300}
              sy={10}
              sz={14}
              faces={{
                front: { background: "repeating-linear-gradient(90deg, #fbbf24 0 42px, #241d0f 42px 84px)", boxShadow: `0 0 14px rgba(251,191,36,0.35)` },
                top: { background: "#fbbf24" },
                left: { background: "#241d0f" },
                right: { background: "#fbbf24" },
              }}
            />
          </div>

          {/* blocked carton waits on its own lane, before the stop line — قطعة مختلفة عن طلب العميل */}
          <Carton x={-270} y={250} tone="bad" label="مكينة هوندا" />
          {/* matched carton clears the gate */}
          <Carton x={LANE_X} y={cartonY} z={10} tone="ok" />
          {pass > 0.05 && pass < 0.95
            ? [0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: LANE_X - 70 + i * 30,
                    top: cartonY + 150 + i * 18,
                    width: 46,
                    height: 4,
                    borderRadius: 4,
                    background: `linear-gradient(90deg, transparent, ${COLORS.emerald})`,
                    opacity: 0.6 * Math.sin(pass * Math.PI),
                  }}
                />
              ))
            : null}

          {/* truck waiting beyond the gate */}
          <GroundDecal x={LANE_X} y={-560} w={380} h={430} style={{ borderRadius: "50%", background: "radial-gradient(ellipse, rgba(0,0,0,0.5) 0%, transparent 70%)", opacity: 0.55 * truckIn }} />
          <Box3D
            x={LANE_X}
            y={-640}
            sx={185}
            sy={250}
            sz={115}
            opacity={truckIn}
            faces={{
              top: { background: "#332914", border: "1px solid rgba(196,169,92,0.6)" },
              front: { background: "#2a2318", border: "1px solid rgba(196,169,92,0.5)" },
              back: { background: "#1c170f", border: "1px solid rgba(196,169,92,0.35)" },
              left: { background: "#1d1812", border: "1px solid rgba(196,169,92,0.35)" },
              right: { background: "#1d1812", border: "1px solid rgba(196,169,92,0.35)" },
            }}
          />
          <Box3D
            x={LANE_X}
            y={-480}
            sx={100}
            sy={95}
            sz={85}
            opacity={truckIn}
            faces={{
              front: { background: "#332914", border: "1px solid rgba(196,169,92,0.6)" },
              top: { background: "#3d3118", border: "1px solid rgba(196,169,92,0.5)" },
              left: { background: "#1d1812" },
              right: { background: "#1d1812" },
            }}
            content={{
              front: (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <IconTruck size={34} color={COLORS.gold} />
                </div>
              ),
            }}
          />
        </World>
      </div>
      {/* verdict chips — centered so camera pans never clip them */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 150, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", borderRadius: 12, background: "rgba(36,29,15,0.92)", border: "1px solid #fbbf24", boxShadow: pass > 0.05 ? "none" : "0 0 18px rgba(251,191,36,0.2)" }}>
          <span style={{ fontWeight: 900, color: "#fbbf24", whiteSpace: "nowrap" }}>غير مطابقة — تقف عند البوابة</span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "12px 16px",
            borderRadius: 12,
            background: "rgba(8,30,16,0.92)",
            border: `1px solid ${COLORS.emerald}`,
            opacity: interpolate(pass, [0.45, 0.75], [0, 1], cl),
            boxShadow: shipped ? `0 0 20px ${COLORS.emerald}33` : "none",
          }}
        >
          <IconCheck size={16} color={COLORS.emerald} />
          <span style={{ fontWeight: 900, color: COLORS.emerald, whiteSpace: "nowrap" }}>مطابقة — تعدّي للشحن</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};