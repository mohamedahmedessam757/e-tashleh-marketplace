import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck, IconCheckCircle2 } from "../../OrderJourney/components/Icons";
import { IconRefreshCcw, IconTruck, IconWallet } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, Van, World } from "../../ShippingJourney/components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const REQUEST_AT = 1.2;

/** Return — «ما ضبط المقاس؟» in full 3D: one tap on the order page opens the return,
 *  the van backs into the driveway, the carton rides back into the trailer, and the
 *  money lands safe in your wallet. No calls, no arguing — مسار معكوس وواضح. */
export const ReturnScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const requested = frame >= sec(REQUEST_AT);
  const pickedUp = frame >= sec(3.4);
  const refunded = frame >= sec(5.8);

  // van reverses into the driveway to collect the return
  const vanIn = interpolate(frame, [sec(2.2), sec(3.2)], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
  const vanY = interpolate(vanIn, [0, 1], [950, 250]);
  const vanMoving = frame > sec(2.1) && frame < sec(3.2);
  // then it drives off with the carton aboard
  const vanOut = interpolate(frame, [sec(4.8), sec(5.8)], [0, 1], { ...cl, easing: Easing.in(Easing.cubic) });
  const vanLeaveY = interpolate(vanOut, [0, 1], [250, 1000]);

  // carton: waits at the doorstep, floats back into the trailer, rides away
  const rideP = interpolate(frame, [sec(3.2), sec(4.4)], [0, 1], { ...cl, easing: Easing.inOut(Easing.sin) });
  const cartonX = interpolate(rideP, [0, 1], [0, 190]);
  const cartonY = rideP <= 0 ? -72 : interpolate(rideP, [0, 1], [-72, vanY - 20]);
  const cartonZ = rideP <= 0 ? 16 : 16 + Math.sin(rideP * Math.PI) * 26 + rideP * 6;
  const cartonSpin = Math.sin(rideP * Math.PI) * 6;

  const card = spring({ frame: frame - sec(0.4), fps, config: { damping: 14, stiffness: 120 } });
  const tap = interpolate(frame, [sec(REQUEST_AT - 0.3), sec(REQUEST_AT)], [1, 0.86], cl);
  const pickup = spring({ frame: frame - sec(1.9), fps, config: { damping: 13, stiffness: 130 } });
  const refund = spring({ frame: frame - sec(5.8), fps, config: { damping: 12, stiffness: 140 } });
  const flash = refunded ? interpolate(frame - sec(5.8), [0, 5], [0.28, 0], cl) : 0;

  const tilt = 59 + Math.sin(frame / 49) * 1.4;
  const orbit = Math.sin(frame / 43) * 1.2;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* refund flash */}
      <AbsoluteFill style={{ background: COLORS.emerald, opacity: flash, pointerEvents: "none" }} />

      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          الإرجاع… <span style={{ color: refunded ? COLORS.emerald : COLORS.gold400 }}>{refunded ? "ومبلغك محجوز بأمان" : requested ? "المندوب في الطريق" : "بضغطة وحدة"}</span>
        </div>
        <StatusPill text={refunded ? "FUNDS_SECURED · المبلغ محجوز" : pickedUp ? "RETURN_PICKED_UP · تم البيك أب" : "RETURN_REQUESTED · طلب إرجاع"} color={refunded ? COLORS.emerald : pickedUp ? COLORS.cyan : COLORS.amber} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.88} top="62%">
          <Floor />
          <FloorGlow x={0} y={40} color={refunded ? COLORS.emerald : COLORS.gold} r={280} opacity={refunded ? 0.32 : 0.2} />
          <FloorGlow x={0} y={-150} color="#e4b46e" r={120} opacity={0.18} />

          {/* same villa — the story stays at your door */}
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
                  <div style={{ position: "absolute", left: "50%", bottom: 0, transform: "translateX(-50%)", width: 150, height: 165, borderRadius: "8px 8px 0 0", background: "linear-gradient(180deg, #0b0906, #140f08)", boxShadow: "inset 0 0 34px rgba(228,180,110,0.35)" }} />
                  <div style={{ position: "absolute", left: 85, top: 55, width: 95, height: 72, borderRadius: 8, background: "rgba(228,204,150,0.35)", border: "1px solid rgba(196,169,92,0.45)" }} />
                  <div style={{ position: "absolute", right: 85, top: 55, width: 95, height: 72, borderRadius: 8, background: "rgba(228,204,150,0.35)", border: "1px solid rgba(196,169,92,0.45)" }} />
                </div>
              ),
            }}
          />
          <Box3D x={0} y={-330} z={230} sx={716} sy={352} sz={26} faces={{ top: { background: "#2f2614", border: "1px solid rgba(196,169,92,0.5)" }, front: { background: "#221b0e", border: "1px solid rgba(196,169,92,0.4)" }, left: { background: "#171208" }, right: { background: "#171208" } }} />
          <Box3D x={0} y={-115} sx={230} sy={100} sz={16} faces={{ top: { background: "#241d0f", border: "1px solid rgba(196,169,92,0.45)" }, front: { background: "#1a1610" } }} />

          <GroundDecal x={190} y={260} w={420} h={520} style={{ background: "linear-gradient(180deg, rgba(60,50,30,0.35), rgba(30,25,15,0.2))", border: "1px solid rgba(196,169,92,0.25)", borderRadius: 24 }} />

          <Van x={190} y={vanOut > 0 ? vanLeaveY : vanY} angle={0} wheelSpin={vanMoving ? frame * 16 : 0} scale={0.9} />
          {rideP > 0 && rideP < 1 ? <FloorGlow x={cartonX} y={cartonY} r={85} color={COLORS.gold} opacity={0.2 + Math.sin(rideP * Math.PI) * 0.14} /> : null}
          {frame < sec(5.2) ? <Carton x={cartonX} y={cartonY} z={cartonZ} spin={cartonSpin} scale={0.62} /> : null}

          {pickedUp ? (
            <GroundDecal x={0} y={-60} w={interpolate(frame - sec(3.4), [0, 16], [130, 360], cl)} h={interpolate(frame - sec(3.4), [0, 16], [100, 280], cl)} style={{ borderRadius: "50%", border: `3px solid ${COLORS.gold400}`, opacity: interpolate(frame - sec(3.4), [0, 16], [0.85, 0], cl) }} />
          ) : null}
        </World>
      </div>

      {/* the order page — return opens with one tap */}
      {card > 0.02 ? (
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 215,
            width: 310,
            padding: 18,
            borderRadius: 22,
            background: "rgba(21,19,16,0.94)",
            border: "1px solid rgba(196,169,92,0.5)",
            boxShadow: `0 0 26px ${COLORS.goldGlow}, 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: card * 0.96,
            transform: `translateY(${interpolate(card, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.12em", color: "rgba(196,169,92,0.9)", fontFamily: "ui-monospace, monospace" }}>صفحة طلبك</div>
          <div style={{ marginTop: 6, fontSize: 15, fontWeight: 900, color: "#fff" }}>{requested ? "تم فتح طلب الإرجاع" : "ما عجبك؟ ما مشكلة"}</div>
          <div
            style={{
              marginTop: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "12px 0",
              borderRadius: 12,
              background: requested ? COLORS.emerald : `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`,
              color: requested ? "#04281c" : "#241c08",
              fontSize: 16,
              fontWeight: 900,
              transform: `scale(${tap})`,
              boxShadow: requested ? `0 0 24px ${COLORS.emerald}66` : `0 8px 22px ${COLORS.goldGlow}`,
            }}
          >
            {requested ? <IconCheckCircle2 size={17} color="#04281c" /> : <IconRefreshCcw size={17} color="#241c08" />}
            {requested ? "طلب الإرجاع مفتوح ✓" : "طلب إرجاع"}
          </div>
          {pickup > 0.02 ? (
            <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", borderRadius: 10, background: "rgba(251,191,36,0.1)", border: "1px solid rgba(251,191,36,0.4)", opacity: pickup, transform: `translateY(${interpolate(pickup, [0, 1], [10, 0])}px)` }}>
              <IconTruck size={15} color="#fbbf24" />
              <span style={{ fontSize: 12.5, fontWeight: 800, color: "rgba(255,255,255,0.85)" }}>المندوب بيمر بكرة — من نفس الباب</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* refund to wallet */}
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
          <span style={{ fontSize: 16, fontWeight: 900, color: COLORS.emerald }}>يتم حجز مبلغك في المنصة بأمان لحين اتخاذ القرار النهائي</span>
        </div>
      ) : null}

      {/* reassure: dispute also available */}
      <div
        style={{
          position: "absolute",
          left: 130,
          bottom: 160,
          width: 380,
          padding: "16px 18px",
          borderRadius: 16,
          background: "rgba(36,29,15,0.92)",
          border: "1px solid rgba(196,169,92,0.4)",
          opacity: interpolate(frame, [sec(2.4), sec(3.0)], [0, 1], cl) * (refunded ? 0.5 : 1),
          boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconCheck size={15} color={COLORS.gold400} />
          <span style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>ولا صار خلاف بالاسترجاع؟</span>
        </div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.65)" }}>افتح نزاع والمنصة تتدخل وتحكم بالعدل</div>
      </div>
    </AbsoluteFill>
  );
};