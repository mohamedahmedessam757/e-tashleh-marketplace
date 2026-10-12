import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconClock } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, PulseRing, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const STAMP_AT = 3.4;

/** Customs clearance — the slowest leg, made transparent: a live delay note,
 *  a scan sweep, then the اعتماد stamp and it moves on. */
export const CustomsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cleared = frame >= sec(STAMP_AT);
  const stamp = spring({ frame: frame - sec(STAMP_AT), fps, config: { damping: 11, stiffness: 190 } });
  const flash = cleared ? interpolate(frame - sec(STAMP_AT), [0, 5], [0.25, 0], cl) : 0;

  // carton waits, inches forward, then rolls out after the stamp
  const cartonY = cleared ? interpolate(frame - sec(STAMP_AT), [0, sec(2.0)], [20, -260], cl) : interpolate(frame, [sec(0.4), sec(STAMP_AT)], [70, 20], cl);

  // scanning beam sweeping across the gate
  const sweepT = ((frame % 90) / 90) * 2;
  const sweepX = -140 + (sweepT < 1 ? sweepT : 2 - sweepT) * 280;
  const note = interpolate(frame, [sec(1.0), sec(1.7)], [0, 1], cl);

  const tilt = 59 + Math.sin(frame / 47) * 1.4;
  const orbit = -5 + Math.sin(frame / 43) * 1.6;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* clearance flash */}
      <AbsoluteFill style={{ background: COLORS.emerald, opacity: flash, pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          الجمارك… <span style={{ color: cleared ? COLORS.emerald : "#fbbf24" }}>{cleared ? "اعتماد… وتكمل طريقك" : "إفراج ميسّر وما فيه تعقيد"}</span>
        </div>
        <StatusPill text={frame >= sec(4.4) ? "AT_LOCAL_WAREHOUSE · مستودع محلي" : "CUSTOMS_CLEARANCE · تخليص جمركي"} color={frame >= sec(4.4) ? COLORS.emerald : "#fbbf24"} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 40%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.88} top="62%">
          <Floor />
          <FloorGlow x={0} y={40} color={cleared ? COLORS.emerald : "#fbbf24"} r={250} opacity={cleared ? 0.3 : 0.22} />

          {/* customs gate: thick posts + beam + sign */}
          {[-170, 170].map((x) => (
            <Box3D key={x} x={x} y={-30} sx={26} sy={26} sz={250} faces={{ front: { background: "linear-gradient(180deg, #2a2318, #17130c)", border: "1px solid rgba(196,169,92,0.45)" }, left: { background: "#131009" }, right: { background: "#131009" }, top: { background: cleared ? COLORS.emerald : "rgba(196,169,92,0.4)", boxShadow: cleared ? `0 0 16px ${COLORS.emerald}` : "none" } }} />
          ))}
          <Box3D x={0} y={-30} z={246} sx={370} sy={20} sz={16} faces={{ top: { background: "#241d0f", border: "1px solid rgba(196,169,92,0.5)" }, front: { background: "#1A1814", border: "1px solid rgba(196,169,92,0.4)" } }} />
          <Box3D
            x={0}
            y={-30}
            z={178}
            sx={200}
            sy={10}
            sz={58}
            extraTransform={`rotateZ(${Math.sin(frame / 18) * 1.1}deg)`}
            faces={{
              front: { background: "rgba(36,29,15,0.95)", border: `2px solid ${cleared ? COLORS.emerald : "rgba(196,169,92,0.5)"}`, boxShadow: cleared ? `0 0 24px ${COLORS.emerald}55` : "none" },
              back: { background: "#17130c" },
              top: { background: "#241d0f" },
            }}
            content={{
              front: (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontSize: 21, fontWeight: 900, color: cleared ? COLORS.emerald : COLORS.gold400, whiteSpace: "nowrap" }}>الجمارك</span>
                </div>
              ),
            }}
          />

          {/* scan beam sweeping across the gate */}
          {!cleared ? (
            <Box3D x={sweepX} y={-30} sx={7} sy={190} sz={190} faces={{ front: { background: `linear-gradient(180deg, rgba(196,169,92,0.55), rgba(196,169,92,0.06))`, boxShadow: `0 0 18px ${COLORS.goldGlow}` }, left: { background: "rgba(196,169,92,0.12)" }, right: { background: "rgba(196,169,92,0.12)" } }} />
          ) : null}

          {cleared ? <PulseRing frame={frame - sec(STAMP_AT)} color={COLORS.emerald} period={48} r={80} max={240} x={0} y={40} /> : null}
          <Carton x={0} y={cartonY} z={10} tone={cleared ? "ok" : null} />
        </World>
      </div>

      {/* اعتماد stamp */}
      {stamp > 0.02 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 285,
            transform: `translateX(-50%) rotate(-8deg) scale(${interpolate(stamp, [0, 1], [1.7, 1])})`,
            opacity: stamp,
            padding: "12px 24px",
            borderRadius: 14,
            border: `5px solid ${COLORS.emerald}`,
            color: COLORS.emerald,
            fontSize: 27,
            fontWeight: 900,
            background: "rgba(6,30,22,0.85)",
            boxShadow: `0 0 36px ${COLORS.emerald}55`,
            whiteSpace: "nowrap",
          }}
        >
          اعتماد جمركي ✓
        </div>
      ) : null}

      {/* live delay note — customsDelayNote surfaces right in the customer's shipment page */}
      <div
        style={{
          position: "absolute",
          left: 140,
          top: 280,
          width: 380,
          padding: "16px 18px",
          borderRadius: 16,
          background: "rgba(36,29,15,0.92)",
          border: "1px solid rgba(251,191,36,0.55)",
          opacity: note * (cleared ? interpolate(frame - sec(STAMP_AT), [0, sec(0.6)], [1, 0], cl) : 1),
          boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconClock size={16} color="#fbbf24" />
          <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: "0.1em", color: "#fbbf24", fontFamily: "ui-monospace, monospace" }}>CUSTOMS_CLEARANCE</span>
        </div>
        <div style={{ marginTop: 8, fontSize: 15, fontWeight: 900, color: "#fff" }}>صار تأخير جمركي؟</div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.65)" }}>ينكتب لك السبب بنفس صفحة شحنتك — لحظة بلحظة، وبلا مفاجآت</div>
      </div>

      <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, textAlign: "center", fontSize: 16, fontWeight: 800, color: "rgba(255,255,255,0.55)", opacity: interpolate(frame, [sec(4.8), sec(5.4)], [0, 1], cl) }}>
        وبعد الاعتماد… الشحنة تكمل طريقها لمستودع منطقتك
      </div>
    </AbsoluteFill>
  );
};