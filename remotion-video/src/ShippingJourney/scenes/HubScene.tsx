import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconBell, IconCheckCircle2 } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const GATE1_Y = 330; // فحص الجودة
const GATE2_Y = 90; // تغليف وتجهيز

/** Ticker rows — the real statuses, ticking over as the carton passes each gate. */
const ROWS = [
  { mono: "RECEIVED_AT_HUB", ar: "وصلت المركز", at: 0.0 },
  { mono: "QUALITY_CHECK_PASSED", ar: "فحص الجودة", at: 1.9 },
  { mono: "PACKAGED_FOR_SHIPPING", ar: "تغليف وتجهيز", at: 3.9 },
] as const;

/** Inside the hub — one belt, two quality gates, and a live status ticker beside it. */
export const HubScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cartonY = interpolate(frame, [sec(0.5), sec(6.0)], [480, -170], cl);
  const passed1 = cartonY < GATE1_Y + 24;
  const passed2 = cartonY < GATE2_Y + 24;
  const flash1 = interpolate(frame, [sec(1.8), sec(1.8 + 0.45)], [0.55, 0], cl);
  const flash2 = interpolate(frame, [sec(3.8), sec(3.8 + 0.45)], [0.55, 0], cl);

  const tilt = 60 + Math.sin(frame / 49) * 1.4;
  const orbit = -6 + Math.sin(frame / 45) * 1.6;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          في مركز الشحن… <span style={{ color: COLORS.gold400 }}>قبل ما تتحرك</span>
        </div>
        <StatusPill text={passed2 ? "PACKAGED_FOR_SHIPPING · تغليف وتجهيز" : passed1 ? "QUALITY_CHECK_PASSED · فحص الجودة" : "RECEIVED_AT_HUB · وصلت المركز"} color={passed2 ? COLORS.emerald : COLORS.cyan} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 38%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.84} top="62%">
          <Floor />
          <FloorGlow x={0} y={120} color={COLORS.gold} r={300} opacity={0.2} />

          {/* conveyor belt */}
          <Box3D
            x={0}
            y={120}
            sx={150}
            sy={940}
            sz={12}
            faces={{
              top: {
                background: `repeating-linear-gradient(0deg, rgba(196,169,92,0.22) 0 24px, rgba(20,17,12,0.9) 24px 64px)`,
                backgroundPosition: `0px ${frame * 7}px`,
                border: "1px solid rgba(196,169,92,0.4)",
              },
              left: { background: "#17130c" },
              right: { background: "#17130c" },
              front: { background: "#1f1a12" },
            }}
          />
          {/* belt rails */}
          {[-92, 92].map((x) => (
            <Box3D key={x} x={x} y={120} sx={12} sy={940} sz={26} faces={{ top: { background: "rgba(196,169,92,0.35)" }, front: { background: "#241d0f" } }} />
          ))}

          {/* quality gate */}
          {[GATE1_Y, GATE2_Y].map((gy, gi) => {
            const passed = gi === 0 ? passed1 : passed2;
            const flash = gi === 0 ? flash1 : flash2;
            const label = gi === 0 ? "فحص الجودة ✓" : "تغليف وتجهيز ✓";
            return (
              <React.Fragment key={gy}>
                {[-120, 120].map((x) => (
                  <Box3D key={x} x={x} y={gy} sx={20} sy={20} sz={210} faces={{ front: { background: "linear-gradient(180deg, #2a2318, #17130c)", border: "1px solid rgba(196,169,92,0.4)" }, left: { background: "#131009" }, right: { background: "#131009" }, top: { background: passed ? COLORS.emerald : "rgba(196,169,92,0.4)", boxShadow: passed ? `0 0 14px ${COLORS.emerald}` : "none" } }} />
                ))}
                <Box3D x={0} y={gy} z={206} sx={260} sy={16} sz={14} faces={{ top: { background: "#241d0f", border: "1px solid rgba(196,169,92,0.5)" }, front: { background: "#1A1814", border: "1px solid rgba(196,169,92,0.4)" } }} />
                {/* hanging sign */}
                <Box3D
                  x={0}
                  y={gy}
                  z={148}
                  sx={190}
                  sy={9}
                  sz={52}
                  extraTransform={`rotateZ(${Math.sin(frame / 19 + gi) * 1.1}deg)`}
                  faces={{
                    front: { background: "rgba(8,30,16,0.95)", border: `2px solid ${passed ? COLORS.emerald : "rgba(196,169,92,0.45)"}`, boxShadow: passed ? `0 0 22px ${COLORS.emerald}55` : flash > 0 ? `0 0 ${flash * 60}px ${COLORS.emerald}` : "none" },
                    back: { background: "#062416" },
                    top: { background: "#08301d" },
                  }}
                  content={{
                    front: (
                      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 18, fontWeight: 900, color: passed ? COLORS.emerald : "rgba(255,255,255,0.55)", whiteSpace: "nowrap" }}>{label}</span>
                      </div>
                    ),
                  }}
                />
                {/* gate beam flash when the carton crosses */}
                {flash > 0 ? <GroundDecal x={0} y={gy} w={300} h={70} style={{ borderRadius: 12, background: COLORS.emerald, opacity: flash * 0.35 }} /> : null}
              </React.Fragment>
            );
          })}

          <Carton x={0} y={cartonY} z={26} tone={passed2 ? "ok" : null} />
        </World>
      </div>

      {/* live status ticker */}
      <div style={{ position: "absolute", left: 140, top: 280, width: 380, padding: "18px 20px", borderRadius: 18, background: "rgba(21,19,16,0.92)", border: "1px solid rgba(196,169,92,0.4)", boxShadow: "0 24px 50px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: "0.14em", color: "rgba(196,169,92,0.9)", marginBottom: 12 }}>SHIPMENT STATUS · لايف</div>
        {ROWS.map((r) => {
          const lit = frame >= sec(r.at);
          const pop = spring({ frame: frame - sec(r.at), fps, config: { damping: 13, stiffness: 150 } });
          return (
            <div key={r.mono} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, marginBottom: 8, background: lit ? "rgba(8,30,16,0.7)" : "rgba(255,255,255,0.03)", border: `1px solid ${lit ? COLORS.emerald : "rgba(255,255,255,0.08)"}`, opacity: lit ? Math.min(1, pop + 0.4) : 0.55, transform: `translateX(${interpolate(pop, [0, 1], [10, 0])}px)` }}>
              {lit ? (
                <IconCheckCircle2 size={17} color={COLORS.emerald} />
              ) : (
                <div style={{ width: 17, height: 17, borderRadius: 999, border: "2px solid rgba(255,255,255,0.25)" }} />
              )}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 800, fontFamily: "ui-monospace, monospace", color: lit ? COLORS.emerald : "rgba(255,255,255,0.45)", letterSpacing: "0.06em" }}>{r.mono}</div>
                <div style={{ fontSize: 15, fontWeight: 900, color: lit ? "#fff" : "rgba(255,255,255,0.6)" }}>{r.ar}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* إشعار لحظي — ينبثق مع كل تحديث حالة على التيكر */}
      {(() => {
        const active = [...ROWS].reverse().find((r) => frame >= sec(r.at) && frame < sec(r.at + 2.2));
        if (!active) return null;
        const pop = spring({ frame: frame - sec(active.at), fps, config: { damping: 13, stiffness: 160 } });
        return (
          <div
            style={{
              position: "absolute",
              right: 140,
              top: 280,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "13px 17px",
              borderRadius: 14,
              background: "rgba(21,19,16,0.94)",
              border: "1px solid rgba(196,169,92,0.55)",
              boxShadow: "0 18px 40px rgba(0,0,0,0.55)",
              opacity: Math.min(1, pop * 1.4),
              transform: `translateY(${interpolate(pop, [0, 1], [-18, 0])}px)`,
            }}
          >
            <div style={{ width: 30, height: 30, borderRadius: 999, background: "rgba(34,197,94,0.14)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <IconBell size={15} color={COLORS.emerald} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: COLORS.emerald, fontFamily: "ui-monospace, monospace", letterSpacing: "0.08em" }}>تحديث جديد</div>
              <div style={{ fontSize: 15, fontWeight: 900, color: "#fff", whiteSpace: "nowrap" }}>{active.ar} ✓</div>
            </div>
          </div>
        );
      })()}

      <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, textAlign: "center", fontSize: 16, fontWeight: 800, color: "rgba(255,255,255,0.55)", opacity: interpolate(frame, [sec(4.6), sec(5.2)], [0, 1], cl) }}>
        فحص، تغليف، تجهيز — كلها قبل ما توصل لشركة الشحن
      </div>
    </AbsoluteFill>
  );
};