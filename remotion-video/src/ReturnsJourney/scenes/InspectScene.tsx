import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck, IconCheckCircle2 } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { CartonLabel, cardboardFaces } from "../../BulkOrderJourney/components/Crate3D";
import { Floor, FloorGlow, PulseRing, World } from "../../ShippingJourney/components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const CHECKS = ["المقاس مضبوط", "القطعة زي الوصف", "الطلب محمي بضمان المنصة"];
const CONFIRM_AT = 4.4;

/** Inspect — the carton's lid swings open in real 3D and the order rises into the light:
 *  you check it in your own time. المقاس؟ القطعة؟ — والقرار قرارك. */
export const InspectScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const CX = 0;
  const CY = 60;

  // lid swings open over the back hinge, then rests open
  const lidP = interpolate(frame, [sec(0.7), sec(2.0)], [0, 128], { ...cl, easing: Easing.out(Easing.cubic) });
  // the product rises into the light
  const riseP = interpolate(frame, [sec(1.9), sec(3.2)], [0, 1], { ...cl, easing: Easing.inOut(Easing.sin) });
  const prodZ = interpolate(riseP, [0, 1], [6, 96]);
  const prodSpin = frame * 2.2;
  const confirmed = frame >= sec(CONFIRM_AT);

  const holo = spring({ frame: frame - sec(3.3), fps, config: { damping: 13, stiffness: 140 } });
  const card = spring({ frame: frame - sec(0.5), fps, config: { damping: 14, stiffness: 120 } });

  const tilt = 60 + Math.sin(frame / 51) * 1.3;
  const orbit = -4 + Math.sin(frame / 44) * 1.6;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          افتح وأفحص… <span style={{ color: confirmed ? COLORS.emerald : COLORS.gold400 }}>{confirmed ? "وخذ القرار" : "براحتك وبوقتك"}</span>
        </div>
        <StatusPill text="RETURN_WINDOW · فترة الفحص" color={COLORS.cyan} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.98} top="62%">
          <Floor />
          <FloorGlow x={CX} y={CY} color={COLORS.gold} r={240} opacity={0.2 + riseP * 0.14} />

          {/* real shipping carton — same cardboard as the bulk-order crate, labeled مكينة كامري */}
          <GroundDecal x={CX} y={CY} w={164} h={134} z={5} style={{ background: "radial-gradient(ellipse, #17110a 0%, #2a1f10 70%)", borderRadius: 6 }} />
          {/* front wall — tape band + shipping label */}
          <Box3D
            x={CX}
            y={CY + 71}
            sx={180}
            sy={8}
            sz={64}
            faces={cardboardFaces(false)}
            content={{
              front: (
                <div style={{ position: "absolute", inset: 0 }}>
                  <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 12, background: "rgba(196,169,92,0.5)" }} />
                  <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "5px 12px", borderRadius: 6, background: "rgba(250,246,236,0.95)", boxShadow: "0 2px 6px rgba(0,0,0,0.3)" }}>
                    <span style={{ fontSize: 13, fontWeight: 900, color: "#1a1408" }}>مكينة كامري</span>
                    <span style={{ fontSize: 9, fontWeight: 900, color: "#6b5a3a", fontFamily: "ui-monospace, monospace", direction: "ltr" }}>SA-7741 · 1 PC</span>
                  </div>
                </div>
              ),
            }}
          />
          <Box3D x={CX} y={CY - 71} sx={180} sy={8} sz={64} faces={cardboardFaces(false)} />
          <Box3D x={CX - 86} y={CY} sx={8} sy={142} sz={64} faces={cardboardFaces(false)} />
          <Box3D x={CX + 86} y={CY} sx={8} sy={142} sz={64} faces={cardboardFaces(false)} />

          {/* lid — hinged at the back edge, swings up and rests open */}
          <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(${CX}px, ${CY - 75}px, 66px) rotateX(${lidP}deg)` }}>
            <Box3D
              x={0}
              y={79}
              z={-7}
              sx={184}
              sy={158}
              sz={14}
              faces={{ ...cardboardFaces(confirmed), bottom: { background: "#b08b52", border: "1px solid rgba(0,0,0,0.25)" } }}
              content={{
                top: <CartonLabel label="مكينة كامري" code="SA-7741" ok={confirmed} />,
              }}
            />
          </div>

          {/* the order rises into the light */}
          <Box3D
            x={CX}
            y={CY}
            z={prodZ}
            sx={96}
            sy={74}
            sz={70}
            extraTransform={`rotateZ(${prodSpin}deg)`}
            faces={{
              top: { background: "linear-gradient(135deg, #e8d9b0, #b9a06a)", border: "2px solid rgba(196,169,92,0.85)", boxShadow: `0 0 26px ${COLORS.goldGlow}` },
              front: { background: "linear-gradient(180deg, #d4b072, #96743e)", border: "1px solid rgba(196,169,92,0.75)" },
              back: { background: "linear-gradient(180deg, #c4a468, #8a6c3c)", border: "1px solid rgba(196,169,92,0.6)" },
              left: { background: "#a98a52", border: "1px solid rgba(196,169,92,0.6)" },
              right: { background: "#a98a52", border: "1px solid rgba(196,169,92,0.6)" },
            }}
            content={{
              top: (
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontSize: 15, fontWeight: 900, color: "#3a2c10", fontFamily: "ui-monospace, monospace", letterSpacing: "0.08em" }}>SA-7741</span>
                </div>
              ),
            }}
          />
          <PulseRing frame={frame} color={COLORS.gold400} period={54} r={70} max={130} x={CX} y={CY} />

          {/* hologram verdict above the product */}
          <Billboard x={CX} y={CY} z={prodZ + 150} tilt={tilt} orbit={orbit}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "9px 16px",
                borderRadius: 12,
                background: "rgba(10,26,18,0.9)",
                border: `1px solid ${COLORS.emerald}`,
                boxShadow: `0 0 24px ${COLORS.emerald}55`,
                opacity: Math.min(1, holo * 1.3),
                transform: `translateX(-50%) scale(${interpolate(holo, [0, 1], [0.7, 1])})`,
                transformOrigin: "50% 100%",
                whiteSpace: "nowrap",
              }}
            >
              <IconCheckCircle2 size={16} color={COLORS.emerald} />
              <span style={{ fontSize: 14, fontWeight: 900, color: "#fff" }}>طلبي واصل سليم</span>
            </div>
          </Billboard>
        </World>
      </div>

      {/* the inspection checklist — your call, your tap */}
      {card > 0.02 ? (
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 225,
            width: 320,
            padding: 18,
            borderRadius: 22,
            background: "rgba(21,19,16,0.94)",
            border: "1px solid rgba(196,169,92,0.5)",
            boxShadow: `0 0 26px ${COLORS.goldGlow}, 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: card * (confirmed ? 0.92 : 1),
            transform: `translateY(${interpolate(card, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.12em", color: "rgba(196,169,92,0.9)", fontFamily: "ui-monospace, monospace" }}>فحص الاستلام</div>
          <div style={{ marginTop: 6, fontSize: 15, fontWeight: 900, color: "#fff" }}>تأكد من طلبك</div>
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            {CHECKS.map((label, i) => {
              const pop = spring({ frame: frame - sec(1.4 + i * 0.5), fps, config: { damping: 13, stiffness: 150 } });
              return (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 9, opacity: Math.min(1, pop * 1.3), transform: `translateX(${interpolate(pop, [0, 1], [14, 0])}px)` }}>
                  <div style={{ width: 22, height: 22, borderRadius: 999, background: COLORS.emerald, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 10px ${COLORS.emerald}55`, transform: `scale(${interpolate(pop, [0, 1], [0.5, 1])})` }}>
                    <IconCheck size={12} color="#04281c" strokeWidth={3.4} />
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 800, color: "rgba(255,255,255,0.88)" }}>{label}</span>
                </div>
              );
            })}
          </div>
          <div
            style={{
              marginTop: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "12px 0",
              borderRadius: 12,
              background: confirmed ? COLORS.emerald : `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`,
              color: confirmed ? "#04281c" : "#241c08",
              fontSize: 15,
              fontWeight: 900,
              boxShadow: confirmed ? `0 0 24px ${COLORS.emerald}66` : `0 8px 22px ${COLORS.goldGlow}`,
            }}
          >
            {confirmed ? <IconCheckCircle2 size={16} color="#04281c" /> : null}
            {confirmed ? "تم — الطلب تمام" : "تمام؟ أختم الفحص"}
          </div>
        </div>
      ) : null}

      {/* إذا فيه ملاحظة — المسار موصّلك */}
      <div
        style={{
          position: "absolute",
          left: 130,
          bottom: 160,
          width: 400,
          padding: "16px 18px",
          borderRadius: 16,
          background: "rgba(36,29,15,0.92)",
          border: "1px solid rgba(251,191,36,0.55)",
          opacity: interpolate(frame, [sec(3.4), sec(4.0)], [0, 1], cl),
          boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>وش لو ما عجبك؟</div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.65)" }}>إرجاع بضغطة… أو نزاع تحكم فيه المنصة — كل هذا خلال مهلة 24 ساعة وفلوسك محفوظة</div>
      </div>
    </AbsoluteFill>
  );
};