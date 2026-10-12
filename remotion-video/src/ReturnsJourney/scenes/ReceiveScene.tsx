import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck, IconCheckCircle2 } from "../../OrderJourney/components/Icons";
import { IconClock } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, PulseRing, Van, World } from "../../ShippingJourney/components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const CONFIRM_AT = 3.2;
const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  a: (i / 14) * Math.PI * 2,
  d: 130 + (i % 4) * 55,
  s: 5 + (i % 3) * 3,
}));

/** Receive — the knock on the door, staged in full 3D: the van backs into the driveway,
 *  the carton glides out of the trailer to the doorstep, you confirm from your order page,
 *  and the return window opens. Flaws handled later — the receipt itself is one tap. */
export const ReceiveScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const confirmed = frame >= sec(CONFIRM_AT);

  // van reverses into the driveway (rear doors toward the house — like a real doorstep drop)
  const vanIn = interpolate(frame, [sec(0.5), sec(1.5)], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
  const vanY = interpolate(vanIn, [0, 1], [950, 250]);
  const vanMoving = frame > sec(0.4) && frame < sec(1.5);
  // van drives off forward after the handoff
  const vanOut = interpolate(frame, [sec(4.6), sec(5.8)], [0, 1], { ...cl, easing: Easing.in(Easing.cubic) });
  const vanLeaveY = interpolate(vanOut, [0, 1], [250, 1000]);

  // carton rides hidden inside the trailer, slides out the rear doors, floats to the doorstep
  const exit = interpolate(frame, [sec(1.6), sec(2.4)], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
  const travel = interpolate(frame, [sec(2.4), sec(3.3)], [0, 1], { ...cl, easing: Easing.inOut(Easing.sin) });
  const landed = frame >= sec(3.3);
  const settle = spring({ frame: frame - sec(3.3), fps, config: { damping: 12, stiffness: 170 } });
  // damped bounce on touchdown + gentle bank while it floats
  const bounce = landed ? Math.sin(settle * Math.PI * 3) * 9 * (1 - settle) : 0;
  const cartonX = interpolate(travel, [0, 1], [190, 0]);
  const cartonY = exit < 1 ? interpolate(exit, [0, 1], [vanY - 20, 10]) : interpolate(travel, [0, 1], [10, -72]);
  const cartonZ = (exit < 1 ? 22 : 22 + Math.sin(travel * Math.PI) * 40 - travel * 6) + bounce;
  const cartonSpin = exit < 1 ? 0 : Math.sin(travel * Math.PI) * -7;

  const phone = spring({ frame: frame - sec(1.2), fps, config: { damping: 14, stiffness: 120 } });
  const tap = interpolate(frame, [sec(CONFIRM_AT - 0.3), sec(CONFIRM_AT)], [1, 0.86], cl);
  const stamp = spring({ frame: frame - sec(CONFIRM_AT + 0.2), fps, config: { damping: 11, stiffness: 190 } });
  const window_ = spring({ frame: frame - sec(CONFIRM_AT + 1.0), fps, config: { damping: 13, stiffness: 130 } });
  const winGlow = confirmed ? interpolate(frame - sec(CONFIRM_AT + 0.2), [0, sec(0.8)], [0.25, 0.5], cl) : 0.25;
  const flash = confirmed ? interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 5], [0.3, 0], cl) : 0;

  const tilt = 59 + Math.sin(frame / 49) * 1.4;
  const orbit = Math.sin(frame / 43) * 1.2;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* delivery flash */}
      <AbsoluteFill style={{ background: COLORS.emerald, opacity: flash, pointerEvents: "none" }} />

      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          المندوب عند الباب… <span style={{ color: confirmed ? COLORS.emerald : COLORS.gold400 }}>{confirmed ? "وأكدت الاستلام" : "أكد بضغطة"}</span>
        </div>
        <StatusPill text={confirmed ? "DELIVERED_TO_CUSTOMER · تم التسليم" : "OUT_FOR_DELIVERY · في الطريق إليك"} color={confirmed ? COLORS.emerald : COLORS.cyan} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.88} top="62%">
          <Floor />
          <FloorGlow x={0} y={40} color={confirmed ? COLORS.emerald : COLORS.gold} r={280} opacity={confirmed ? 0.32 : 0.2} />
          {/* warm light spilling from the open door */}
          <FloorGlow x={0} y={-150} color="#e4b46e" r={130} opacity={0.22 + (confirmed ? 0.1 : 0)} />

          {/* villa body */}
          <Box3D
            x={0}
            y={-330}
            sx={680}
            sy={320}
            sz={230}
            faces={{
              front: { background: "linear-gradient(180deg, #241d12, #17130c)", border: "1px solid rgba(196,169,92,0.35)" },
              left: { background: "#131009" },
              right: { background: "#131009" },
              top: { background: "#2c2414", border: "1px solid rgba(196,169,92,0.45)" },
            }}
            content={{
              front: (
                <div style={{ position: "absolute", inset: 0 }}>
                  <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(196,169,92,0.05) 0 2px, transparent 2px 46px)" }} />
                  <div style={{ position: "absolute", left: "50%", bottom: 0, transform: "translateX(-50%)", width: 150, height: 165, borderRadius: "8px 8px 0 0", background: "linear-gradient(180deg, #0b0906, #140f08)", boxShadow: "inset 0 0 34px rgba(228,180,110,0.5)" }} />
                  <div style={{ position: "absolute", left: 85, top: 55, width: 95, height: 72, borderRadius: 8, background: `rgba(228,204,150,${winGlow})`, border: "1px solid rgba(196,169,92,0.45)", boxShadow: `0 0 20px rgba(228,204,150,${winGlow * 0.55})` }} />
                  <div style={{ position: "absolute", right: 85, top: 55, width: 95, height: 72, borderRadius: 8, background: `rgba(228,204,150,${winGlow})`, border: "1px solid rgba(196,169,92,0.45)", boxShadow: `0 0 20px rgba(228,204,150,${winGlow * 0.55})` }} />
                </div>
              ),
            }}
          />
          <Box3D x={0} y={-330} z={230} sx={716} sy={352} sz={26} faces={{ top: { background: "#2f2614", border: "1px solid rgba(196,169,92,0.5)" }, front: { background: "#221b0e", border: "1px solid rgba(196,169,92,0.4)" }, left: { background: "#171208" }, right: { background: "#171208" } }} />

          {/* doorstep step */}
          <Box3D x={0} y={-115} sx={230} sy={100} sz={16} faces={{ top: { background: "#241d0f", border: "1px solid rgba(196,169,92,0.45)" }, front: { background: "#1a1610" } }} />

          {/* driveway — the van's parking spot */}
          <GroundDecal x={190} y={260} w={420} h={520} style={{ background: "linear-gradient(180deg, rgba(60,50,30,0.35), rgba(30,25,15,0.2))", border: "1px solid rgba(196,169,92,0.25)", borderRadius: 24 }} />

          <Van x={190} y={vanOut > 0 ? vanLeaveY : vanY} angle={0} wheelSpin={vanMoving ? frame * 16 : 0} scale={0.9} />

          {/* soft gold light under the floating carton */}
          {exit > 0.02 && !landed ? <FloorGlow x={cartonX} y={cartonY} r={85} color={COLORS.gold} opacity={0.2 + Math.sin(travel * Math.PI) * 0.14} /> : null}

          <Carton x={cartonX} y={cartonY} z={cartonZ} tone={confirmed ? "ok" : null} spin={cartonSpin} scale={0.62} />

          {/* touchdown — dust puffs + pulse ring on the step */}
          {landed && frame < sec(3.9)
            ? [0, 6].map((delay) => {
                const t = interpolate(frame - sec(3.3) - delay, [0, 18], [0, 1], cl);
                return t <= 0 ? null : (
                  <GroundDecal key={delay} x={0} y={-72} w={40 + 130 * t} h={30 + 100 * t} style={{ borderRadius: "50%", background: "radial-gradient(ellipse, rgba(228,204,150,0.4) 0%, transparent 70%)", opacity: 0.55 * (1 - t) }} />
                );
              })
            : null}
          {landed && frame < sec(3.3) + 30 ? <PulseRing frame={frame - sec(3.3)} period={30} color={COLORS.gold} x={0} y={-72} r={50} max={150} /> : null}

          {confirmed ? (
            <GroundDecal x={0} y={-60} w={interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 18], [140, 420], cl)} h={interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 18], [110, 330], cl)} style={{ borderRadius: "50%", border: `3px solid ${COLORS.emerald}`, opacity: interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 18], [0.9, 0], cl) }} />
          ) : null}
        </World>
      </div>

      {/* confetti sparks on the confirmation */}
      {confirmed && frame < sec(CONFIRM_AT + 1.6)
        ? SPARKS.map((sp, i) => {
            const t = interpolate(frame, [sec(CONFIRM_AT + 0.2), sec(CONFIRM_AT + 1.6)], [0, 1], cl);
            return (
              <div key={i} style={{ position: "absolute", left: "50%", top: 330, width: sp.s, height: sp.s, borderRadius: 999, background: i % 2 ? COLORS.gold400 : COLORS.emerald, transform: `translate(${Math.cos(sp.a) * sp.d * t}px, ${Math.sin(sp.a) * sp.d * t * 0.5 + t * 90}px) rotate(${t * 260}deg)`, opacity: 1 - t }} />
            );
          })
        : null}

      {/* تم التسليم stamp */}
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
            fontSize: 28,
            fontWeight: 900,
            background: "rgba(6,30,22,0.85)",
            boxShadow: `0 0 36px ${COLORS.emerald}55`,
            whiteSpace: "nowrap",
          }}
        >
          تم التسليم ✓
        </div>
      ) : null}

      {/* the order page confirm button */}
      {phone > 0.02 ? (
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 225,
            width: 300,
            padding: 18,
            borderRadius: 22,
            background: "rgba(21,19,16,0.94)",
            border: "1px solid rgba(196,169,92,0.5)",
            boxShadow: `0 0 26px ${COLORS.goldGlow}, 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: phone * (confirmed ? 0.9 : 1),
            transform: `translateY(${interpolate(phone, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.12em", color: "rgba(196,169,92,0.9)", fontFamily: "ui-monospace, monospace" }}>صفحة طلبك</div>
          <div style={{ marginTop: 6, fontSize: 15, fontWeight: 900, color: "#fff" }}>شحنتك وصلت — أكد الاستلام</div>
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
              fontSize: 16,
              fontWeight: 900,
              transform: `scale(${tap})`,
              boxShadow: confirmed ? `0 0 24px ${COLORS.emerald}66` : `0 8px 22px ${COLORS.goldGlow}`,
            }}
          >
            {confirmed ? <IconCheckCircle2 size={17} color="#04281c" /> : <IconCheck size={17} color="#241c08" strokeWidth={3} />}
            {confirmed ? "تم تأكيد الاستلام" : "تأكيد الاستلام ✓"}
          </div>
        </div>
      ) : null}

      {/* return window opened */}
      {window_ > 0.02 ? (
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
            opacity: window_,
            boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
            transform: `translateY(${interpolate(window_, [0, 1], [22, 0])}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <IconClock size={16} color="#fbbf24" />
            <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: "0.1em", color: "#fbbf24", fontFamily: "ui-monospace, monospace" }}>مهلة الإرجاع والنزاع</span>
            <span
              style={{
                marginLeft: "auto",
                padding: "4px 12px",
                borderRadius: 999,
                background: "linear-gradient(180deg, rgba(251,191,36,0.22), rgba(251,191,36,0.10))",
                border: "1px solid rgba(251,191,36,0.6)",
                fontSize: 18,
                fontWeight: 900,
                color: "#fbbf24",
              }}
            >
              24 ساعة
            </span>
          </div>
          <div style={{ marginTop: 8, fontSize: 15, fontWeight: 900, color: "#fff" }}>تبدأ من لحظة تأكيد الاستلام</div>
          <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.65)" }}>فيها تطلب إرجاع أو تفتح نزاع — المنصة تحكم وتحمي فلوسك</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};