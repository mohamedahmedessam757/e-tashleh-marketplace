import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCamera, IconCheck, IconVideo } from "../../OrderJourney/components/Icons";
import { IconWallet } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Floor, FloorGlow, PulseRing, World } from "../../ShippingJourney/components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const VERDICT_AT = 5.0;
const BEAM_Z = 233; // pivot height
const BEAM_HALF = 280; // half beam length
const PAN_DROP = 116; // beam end -> pan base gap

/** Evidence — two photos + a video clip fly in and settle on the customer's pan. */
const EVIDENCE = [
  { from: 2.0, ox: -34, oy: 12, rot: -12, video: false },
  { from: 2.5, ox: 30, oy: -14, rot: 9, video: false },
  { from: 3.0, ox: -2, oy: 34, rot: -5, video: true },
];

/** Suspension chain — an angled thin rod from `from` to `to`, hanging under its own weight. */
const Chain: React.FC<{ from: [number, number, number]; to: [number, number, number] }> = ({ from, to }) => {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const L = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const beta = (Math.asin(dz / L) * 180) / Math.PI;
  const gamma = (Math.atan2(-dx, dy) * 180) / Math.PI;
  return (
    <Box3D
      x={from[0] + dx / 2}
      y={from[1] + dy / 2}
      z={from[2] + dz / 2 - 1.25}
      sx={2.5}
      sy={L}
      sz={2.5}
      extraTransform={`rotateZ(${gamma}deg) rotateX(${beta}deg)`}
      faces={{ front: { background: "#b8963f" }, back: { background: "#7a5f30" }, left: { background: "#96793a" }, right: { background: "#96793a" } }}
    />
  );
};

/** Dispute — «وصار خلاف؟» staged as a giant 3D balance of justice: your evidence lands
 *  on your pan, the beam tips your way, and the platform rules fair — قرارات واضحة. */
export const DisputeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const verdict = frame >= sec(VERDICT_AT);

  // beam: gentle sway, then tips toward the customer as the evidence lands
  const tipP = interpolate(frame, [sec(3.7), sec(4.4)], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
  const angle = Math.sin(frame / 40) * 1.6 + tipP * (9 + Math.sin(tipP * Math.PI * 2) * (1 - tipP) * 3);

  // right (customer) end geometry — rotateY(+θ) drops the +x end
  const rad = (angle * Math.PI) / 180;
  const endRX = BEAM_HALF * Math.cos(rad);
  const endRZ = BEAM_Z - BEAM_HALF * Math.sin(rad);
  const endLX = -endRX;
  const endLZ = BEAM_Z + BEAM_HALF * Math.sin(rad);
  const panRZ = endRZ - PAN_DROP;
  const panLZ = endLZ - PAN_DROP;

  const card = spring({ frame: frame - sec(0.5), fps, config: { damping: 14, stiffness: 120 } });
  const stamp = spring({ frame: frame - sec(VERDICT_AT + 0.2), fps, config: { damping: 11, stiffness: 190 } });
  const refund = spring({ frame: frame - sec(VERDICT_AT + 0.9), fps, config: { damping: 12, stiffness: 140 } });
  const flash = verdict ? interpolate(frame - sec(VERDICT_AT + 0.2), [0, 5], [0.28, 0], cl) : 0;

  const tilt = 58 + Math.sin(frame / 51) * 1.2;
  const orbit = Math.sin(frame / 47) * 1.4;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* verdict flash */}
      <AbsoluteFill style={{ background: COLORS.emerald, opacity: flash, pointerEvents: "none" }} />

      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          صار خلاف؟ <span style={{ color: verdict ? COLORS.emerald : COLORS.gold400 }}>{verdict ? "والقرار جاء لصالحك" : "المنصة تحكم بالعدل والأدلة"}</span>
        </div>
        <StatusPill text={verdict ? "DISPUTE_RESOLVED · لصالحك" : "DISPUTE_OPENED · نزاع مفتوح"} color={verdict ? COLORS.emerald : COLORS.amber} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 40%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.9} top="60%">
          <Floor />
          <FloorGlow x={0} y={30} color={verdict ? COLORS.emerald : COLORS.gold} r={300} opacity={verdict ? 0.3 : 0.18} />

          {/* base — two-tier plinth */}
          <Box3D x={0} y={30} sx={250} sy={170} sz={20} faces={{ top: { background: "linear-gradient(135deg, #2e2517, #1d1810)", border: "1px solid rgba(196,169,92,0.5)" }, front: { background: "#1b150c", border: "1px solid rgba(196,169,92,0.35)" }, left: { background: "#120e08" }, right: { background: "#120e08" } }} />
          <Box3D x={0} y={30} z={20} sx={170} sy={110} sz={16} faces={{ top: { background: "linear-gradient(135deg, #382c19, #241d10)", border: "1px solid rgba(196,169,92,0.45)" }, front: { background: "#221b10" }, left: { background: "#150f08" }, right: { background: "#150f08" } }} />

          {/* pole + decorative ring + capital */}
          <Box3D x={0} y={30} z={36} sx={20} sy={20} sz={190} faces={{ front: { background: "linear-gradient(180deg, #8d7434, #5d4c20)", border: "1px solid rgba(196,169,92,0.7)" }, back: { background: "#6b5726" }, left: { background: "#7a642c" }, right: { background: "#7a642c" } }} />
          <Box3D x={0} y={30} z={120} sx={28} sy={28} sz={6} faces={{ top: { background: "#a6873c" }, front: { background: "#8d7434" }, left: { background: "#7a642c" }, right: { background: "#7a642c" } }} />
          <Box3D x={0} y={30} z={226} sx={44} sy={44} sz={14} faces={{ top: { background: "linear-gradient(135deg, #e6c98a, #b8924e)", border: "1px solid rgba(196,169,92,0.8)" }, front: { background: "#8d7434" }, left: { background: "#7a642c" }, right: { background: "#7a642c" } }} />

          {/* beam — tilts around the toward-viewer axis: +angle drops the customer pan */}
          <Box3D
            x={0}
            y={30}
            z={BEAM_Z - 6}
            sx={BEAM_HALF * 2}
            sy={16}
            sz={12}
            extraTransform={`rotateY(${angle}deg)`}
            faces={{
              front: { background: "linear-gradient(180deg, #d9b877, #96743e)", border: "1px solid rgba(196,169,92,0.8)" },
              back: { background: "#8a6c3c", border: "1px solid rgba(196,169,92,0.5)" },
              left: { background: "#b8924e" },
              right: { background: "#b8924e" },
            }}
          />

          {/* customer pan — hangs level below its beam end on three chains */}
          <Box3D x={endRX} y={30} z={endRZ - 14} sx={7} sy={7} sz={12} faces={{ front: { background: "#e6c98a" }, back: { background: "#96743e" }, left: { background: "#b8924e" }, right: { background: "#b8924e" } }} />
          <Chain from={[endRX, 30, endRZ - 12]} to={[endRX - 50, -18, panRZ + 9]} />
          <Chain from={[endRX, 30, endRZ - 12]} to={[endRX + 50, -18, panRZ + 9]} />
          <Chain from={[endRX, 30, endRZ - 12]} to={[endRX, 88, panRZ + 9]} />
          <Box3D x={endRX} y={30} z={panRZ} sx={150} sy={150} sz={9} faces={{ top: { background: "radial-gradient(circle, #e6c98a 0%, #b8924e 75%)", border: "2px solid rgba(196,169,92,0.9)", boxShadow: verdict ? `0 0 24px ${COLORS.goldGlow}` : "none" }, front: { background: "#96743e", border: "1px solid rgba(196,169,92,0.6)" }, back: { background: "#7a5f30" }, left: { background: "#8a6c3c" }, right: { background: "#8a6c3c" } }} />
          <Billboard x={endRX} y={30} z={panRZ + 82} tilt={tilt} orbit={orbit}>
            <div style={{ transform: "translateX(-50%)", padding: "6px 12px", borderRadius: 9, background: "rgba(26,24,20,0.88)", border: `1px solid ${COLORS.emerald}`, whiteSpace: "nowrap" }}>
              <span style={{ fontSize: 13, fontWeight: 900, color: "#fff" }}>أدلتك — صور وفيديو</span>
            </div>
          </Billboard>

          {/* merchant pan — words alone weigh less */}
          <Box3D x={endLX} y={30} z={endLZ - 14} sx={7} sy={7} sz={12} faces={{ front: { background: "#e6c98a" }, back: { background: "#96743e" }, left: { background: "#b8924e" }, right: { background: "#b8924e" } }} />
          <Chain from={[endLX, 30, endLZ - 12]} to={[endLX - 50, -18, panLZ + 9]} />
          <Chain from={[endLX, 30, endLZ - 12]} to={[endLX + 50, -18, panLZ + 9]} />
          <Chain from={[endLX, 30, endLZ - 12]} to={[endLX, 88, panLZ + 9]} />
          <Box3D x={endLX} y={30} z={panLZ} sx={150} sy={150} sz={9} faces={{ top: { background: "radial-gradient(circle, #d9c08a 0%, #a68a52 75%)", border: "2px solid rgba(196,169,92,0.7)" }, front: { background: "#96743e", border: "1px solid rgba(196,169,92,0.5)" }, back: { background: "#7a5f30" }, left: { background: "#8a6c3c" }, right: { background: "#8a6c3c" } }} />
          <Billboard x={endLX} y={30} z={panLZ + 82} tilt={tilt} orbit={orbit}>
            <div style={{ transform: "translateX(-50%)", padding: "6px 12px", borderRadius: 9, background: "rgba(26,24,20,0.88)", border: "1px solid rgba(196,169,92,0.35)", whiteSpace: "nowrap" }}>
              <span style={{ fontSize: 13, fontWeight: 900, color: "rgba(255,255,255,0.6)" }}>كلام التاجر لوحده ما يكفي</span>
            </div>
          </Billboard>

          {/* evidence — photos & a video fly in and settle on the customer's pan */}
          {EVIDENCE.map((e, i) => {
            const p = interpolate(frame, [sec(e.from), sec(e.from + 0.7)], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
            if (p <= 0) return null;
            const land = spring({ frame: frame - sec(e.from + 0.7), fps, config: { damping: 11, stiffness: 170 } });
            const bounce = Math.sin(land * Math.PI) * 7 * (1 - land);
            const x = interpolate(p, [0, 1], [endRX + 430, endRX + e.ox]);
            const y = interpolate(p, [0, 1], [-280, 30 + e.oy]);
            const z = interpolate(p, [0, 1], [470, panRZ + 12 + i * 7]) + Math.sin(p * Math.PI) * 80 + bounce;
            const rz = interpolate(p, [0, 1], [e.rot * 2.4, e.rot]);
            return (
              <Box3D
                key={i}
                x={x}
                y={y}
                z={z}
                sx={e.video ? 86 : 78}
                sy={e.video ? 60 : 58}
                sz={5}
                extraTransform={`rotateZ(${rz}deg)`}
                faces={{
                  top: { background: "linear-gradient(160deg, #efe6d2, #cbbd9c)", border: "1px solid rgba(196,169,92,0.8)" },
                  front: { background: "#d9cbaa", border: "1px solid rgba(196,169,92,0.6)" },
                  back: { background: "#c7b892" },
                  left: { background: "#cfc09c" },
                  right: { background: "#cfc09c" },
                }}
                content={{
                  top: (
                    <div style={{ position: "absolute", inset: e.video ? 5 : 6, borderRadius: 4, background: "linear-gradient(135deg, rgba(36,44,52,0.92), rgba(14,18,22,0.96))", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                      {e.video ? <IconVideo size={16} color="#f87171" /> : <IconCamera size={16} color={COLORS.gold400} />}
                      {e.video ? <span style={{ fontSize: 9, fontWeight: 900, color: "#f87171", fontFamily: "ui-monospace, monospace", direction: "ltr" }}>0:12</span> : null}
                    </div>
                  ),
                }}
              />
            );
          })}

          {/* landing rings on the pan as each item touches down */}
          {EVIDENCE.map((e, i) => {
            const t = interpolate(frame - sec(e.from + 0.55), [0, 16], [0, 1], cl);
            return t <= 0 || t >= 1 ? null : (
              <GroundDecal key={`ring-${i}`} x={endRX + e.ox} y={30 + e.oy} z={panRZ + 11 + i * 7} w={40 + 110 * t} h={40 + 110 * t} style={{ borderRadius: "50%", border: `2px solid ${COLORS.gold400}`, opacity: 0.5 * (1 - t) }} />
            );
          })}

          {/* verdict rings under the winning pan */}
          {verdict ? (
            <React.Fragment>
              <PulseRing frame={frame - sec(VERDICT_AT)} color={COLORS.emerald} period={50} r={110} max={260} x={endRX} y={30} />
              <PulseRing frame={frame - sec(VERDICT_AT) + 18} color={COLORS.emerald} period={50} r={110} max={260} x={endRX} y={30} />
            </React.Fragment>
          ) : null}
        </World>
      </div>

      {/* how to open a dispute — three documented steps */}
      {card > 0.02 ? (
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 215,
            width: 320,
            padding: 18,
            borderRadius: 22,
            background: "rgba(21,19,16,0.94)",
            border: "1px solid rgba(196,169,92,0.5)",
            boxShadow: `0 0 26px ${COLORS.goldGlow}, 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: card * 0.96,
            transform: `translateY(${interpolate(card, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.12em", color: "rgba(196,169,92,0.9)", fontFamily: "ui-monospace, monospace" }}>مركز حل النزاعات</div>
          <div style={{ marginTop: 6, fontSize: 15, fontWeight: 900, color: "#fff" }}>افتح نزاع من صفحة طلبك</div>
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            {["ارفق صور وفيديو", "محادثة موثقة مع التاجر", "قرار المنصة نهائي"].map((label, i) => {
              const pop = spring({ frame: frame - sec(1.2 + i * 0.55), fps, config: { damping: 13, stiffness: 150 } });
              const done = frame >= sec(1.2 + i * 0.55);
              return (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 9, opacity: Math.min(1, pop * 1.3), transform: `translateX(${interpolate(pop, [0, 1], [14, 0])}px)` }}>
                  <div style={{ width: 22, height: 22, borderRadius: 999, background: done ? COLORS.emerald : "rgba(196,169,92,0.25)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: done ? `0 0 10px ${COLORS.emerald}55` : "none", transform: `scale(${interpolate(pop, [0, 1], [0.5, 1])})` }}>
                    <IconCheck size={12} color={done ? "#04281c" : "rgba(196,169,92,0.7)"} strokeWidth={3.4} />
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 800, color: "rgba(255,255,255,0.88)" }}>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* the verdict stamp */}
      {stamp > 0.02 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 300,
            transform: `translateX(-50%) rotate(-7deg) scale(${interpolate(stamp, [0, 1], [1.7, 1])})`,
            opacity: stamp,
            padding: "12px 24px",
            borderRadius: 14,
            border: `5px solid ${COLORS.emerald}`,
            color: COLORS.emerald,
            fontSize: 28,
            fontWeight: 900,
            background: "rgba(6,30,22,0.85)",
            boxShadow: `0 0 36px ${COLORS.emerald}55`,
            whiteSpace: "nowrap",
          }}
        >
          القرار لصالحك ✓
        </div>
      ) : null}

      {/* the held money goes back to you after the ruling */}
      {refund > 0.02 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 150,
            transform: `translateX(-50%) translateY(${interpolate(refund, [0, 1], [24, 0])}px)`,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 20px",
            borderRadius: 14,
            background: "rgba(8,30,16,0.92)",
            border: `2px solid ${COLORS.emerald}`,
            boxShadow: `0 0 26px rgba(34,197,94,0.25), 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: refund,
            whiteSpace: "nowrap",
          }}
        >
          <IconWallet size={18} color={COLORS.emerald} />
          <span style={{ fontSize: 17, fontWeight: 900, color: COLORS.emerald }}>مبلغك المحجوز رجع لك كامل بعد القرار</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};