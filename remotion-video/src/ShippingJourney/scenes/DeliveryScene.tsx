import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconBell, IconCalendar } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Floor, FloorGlow, Van, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const ROAD_Y = -40;
const STOP_X = -240;

/** city blocks — they drift +x while the courier cruises −x: parallax sells the ride. */
const BLOCKS = [
  { x: -620, h: 240, w: 150 },
  { x: -180, h: 300, w: 170 },
  { x: 180, h: 210, w: 150 },
  { x: 520, h: 270, w: 170 },
] as const;

/** Out for delivery — a living street: parallax city, suspension bob, speed streaks,
 *  and the van settling on its springs when it reaches your block. */
export const DeliveryScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const vanX = interpolate(frame, [sec(0.5), sec(4.4)], [820, STOP_X], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const moving = frame < sec(4.4);
  const arrived = frame >= sec(4.6);

  // suspension: gentle bob while cruising, one dip-and-settle when it parks
  const bob = moving ? Math.sin(frame / 6.5) * 4 : 0;
  const settleP = moving ? 0 : (frame - sec(4.4)) / 45;
  const settle = moving ? 0 : -8 * Math.sin(Math.min(1, settleP) * Math.PI);
  const vanY = ROAD_Y + 15 + bob + settle;
  const angle = 90 + (moving ? Math.sin(frame / 11) * 1.5 : 0);
  const wheelSpin = moving ? frame * 16 : 0;

  const eta = spring({ frame: frame - sec(1.7), fps, config: { damping: 14, stiffness: 120 } });
  const bell = spring({ frame: frame - sec(3.3), fps, config: { damping: 13, stiffness: 130 } });

  const tilt = 59 + Math.sin(frame / 49) * 1.5;
  const orbit = -5 + Math.sin(frame / 45) * 1.6;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          المندوب في الطريق <span style={{ color: COLORS.emerald }}>لين باب بيتك</span>
        </div>
        <StatusPill text="OUT_FOR_DELIVERY · في الطريق إليك" color={COLORS.emerald} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 40%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.85} top="62%">
          <Floor />
          <FloorGlow x={vanX} y={ROAD_Y} color={COLORS.emerald} r={250} opacity={0.22} />

          {/* the street — wide asphalt with curbs, sidewalks and solid edge lines */}
          <GroundDecal x={0} y={ROAD_Y - 215} w={1700} h={80} style={{ background: "#171410", borderTop: "2px solid rgba(196,169,92,0.25)" }} />
          <GroundDecal x={0} y={ROAD_Y + 215} w={1700} h={80} style={{ background: "#171410", borderBottom: "2px solid rgba(196,169,92,0.25)" }} />
          <GroundDecal x={0} y={ROAD_Y} w={1700} h={340} style={{ background: "linear-gradient(180deg, #1b160e, #241d12)", borderTop: "3px solid rgba(228,204,150,0.5)", borderBottom: "3px solid rgba(228,204,150,0.5)" }} />
          <GroundDecal x={0} y={ROAD_Y} w={1700} h={7} style={{ background: "repeating-linear-gradient(90deg, rgba(228,204,150,0.45) 0 62px, transparent 62px 135px)", backgroundPosition: `${820 - vanX}px 0` }} />

          {/* city blocks gliding past — the tracking shot reads as a real ride */}
          {BLOCKS.map((b, i) => {
            const bx = ((b.x + frame * 2.6 + 800) % 1600) - 800;
            return (
              <Box3D
                key={i}
                x={bx}
                y={-360}
                sx={b.w}
                sy={150}
                sz={b.h}
                faces={{
                  front: { background: "linear-gradient(180deg, #1d1812, #12100b)", border: "1px solid rgba(196,169,92,0.3)" },
                  left: { background: "#100e0a" },
                  right: { background: "#100e0a" },
                  top: { background: "#241d0f", border: "1px solid rgba(196,169,92,0.4)" },
                }}
                content={{
                  front: (
                    <div style={{ position: "absolute", inset: 14, background: "repeating-linear-gradient(0deg, rgba(228,204,150,0.16) 0 12px, transparent 12px 30px), repeating-linear-gradient(90deg, rgba(228,204,150,0.1) 0 16px, transparent 16px 34px)" }} />
                  ),
                }}
              />
            );
          })}

          {/* street lamps gliding with the city — poles, warm heads, light pools on the asphalt */}
          {[-520, -160, 200, 560].map((lx, i) => {
            const px = ((lx + frame * 2.6 + 800) % 1600) - 800;
            return (
              <React.Fragment key={`lamp-${i}`}>
                <Box3D x={px} y={-255} sx={8} sy={8} sz={155} faces={{ front: { background: "#1d1812" }, left: { background: "#12100b" }, right: { background: "#12100b" } }} />
                <Box3D x={px} y={-255} z={155} sx={52} sy={18} sz={10} faces={{ top: { background: "#ffe9b8", boxShadow: "0 0 22px rgba(255,233,184,0.8)" }, front: { background: "#241d0f" } }} />
                <GroundDecal x={px} y={-175} w={200} h={110} style={{ background: "radial-gradient(ellipse, rgba(255,225,160,0.22) 0%, transparent 70%)" }} />
              </React.Fragment>
            );
          })}

          {/* speed streaks trailing the courier while it cruises */}
          {moving
            ? [0, 1, 2].map((i) => (
                <GroundDecal
                  key={i}
                  x={vanX + 180 + i * 130}
                  y={vanY + (i - 1) * 46}
                  w={120}
                  h={4}
                  style={{ background: "linear-gradient(90deg, rgba(196,169,92,0.6), transparent)", opacity: 0.42 }}
                />
              ))
            : null}

          {/* the courier van, nose toward -x, riding its suspension in the lane */}
          <Van x={vanX} y={vanY} angle={angle} wheelSpin={wheelSpin} />
        </World>
      </div>

      {/* ETA card */}
      <div
        style={{
          position: "absolute",
          right: 150,
          top: 250,
          width: 350,
          padding: "18px 20px",
          borderRadius: 16,
          background: "rgba(21,19,16,0.92)",
          border: `1px solid ${COLORS.emerald}`,
          boxShadow: `0 0 24px rgba(34,197,94,0.18), 0 24px 50px rgba(0,0,0,0.5)`,
          opacity: eta,
          transform: `translateX(${interpolate(eta, [0, 1], [50, 0])}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconCalendar size={16} color={COLORS.emerald} />
          <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: "0.1em", color: COLORS.emerald, fontFamily: "ui-monospace, monospace" }}>ESTIMATED_DELIVERY</span>
        </div>
        <div style={{ marginTop: 8, fontSize: 24, fontWeight: 900, color: "#fff" }}>اليوم · قبل ٦:٠٠ م</div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.6)" }}>وقت الوصول المتوقع يتحدث مع كل محطة</div>
      </div>

      {/* nearby notification */}
      <div
        style={{
          position: "absolute",
          left: 140,
          bottom: 150,
          display: "flex",
          alignItems: "center",
          gap: 9,
          padding: "13px 16px",
          borderRadius: 14,
          background: "rgba(21,19,16,0.92)",
          border: "1px solid rgba(196,169,92,0.5)",
          opacity: arrived ? bell : 0,
          transform: `translateY(${interpolate(bell, [0, 1], [16, 0])}px)`,
          boxShadow: "0 18px 40px rgba(0,0,0,0.5)",
        }}
      >
        <IconBell size={16} color={COLORS.gold400} />
        <span style={{ fontSize: 15, fontWeight: 900, color: "#fff", whiteSpace: "nowrap" }}>وصل المندوب حيّك — قطعتك معه الآن</span>
      </div>
    </AbsoluteFill>
  );
};