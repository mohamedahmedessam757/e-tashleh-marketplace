import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck, IconCheckCircle2 } from "../../OrderJourney/components/Icons";
import { IconRefreshCcw, IconWallet } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const CONFIRM_AT = 2.8;

const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  a: (i / 14) * Math.PI * 2,
  d: 130 + (i % 4) * 55,
  s: 5 + (i % 3) * 3,
}));

/** The doorstep moment — a full 3D Saudi villa: the gate slides open, the carton
 *  glides to the threshold, the windows warm up on تأكيد الاستلام, money releases. */
export const HandoffScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delivered = frame >= sec(CONFIRM_AT + 0.2);
  const phone = spring({ frame: frame - sec(1.5), fps, config: { damping: 14, stiffness: 120 } });
  const tap = interpolate(frame, [sec(CONFIRM_AT - 0.3), sec(CONFIRM_AT)], [1, 0.86], cl);
  const stamp = spring({ frame: frame - sec(CONFIRM_AT + 0.2), fps, config: { damping: 11, stiffness: 190 } });
  const flash = delivered ? interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 5], [0.3, 0], cl) : 0;
  const wallet = spring({ frame: frame - sec(CONFIRM_AT + 1.0), fps, config: { damping: 13, stiffness: 130 } });
  const retryFade = delivered ? interpolate(frame - sec(CONFIRM_AT + 0.2), [0, sec(0.5)], [1, 0], cl) : 1;

  // the villa gate slides open, then the carton glides to the threshold
  const gateP = interpolate(frame, [sec(0.8), sec(1.8)], [0, 1], { ...cl, easing: Easing.inOut(Easing.sin) });
  const gateX = gateP * 95;
  const cartonY = interpolate(frame, [sec(1.6), sec(2.7)], [60, -72], { ...cl, easing: Easing.inOut(Easing.sin) });
  const cartonZ = interpolate(frame, [sec(1.6), sec(2.7)], [10, 16], cl);
  // windows warm up the moment delivery is confirmed
  const winGlow = delivered ? interpolate(frame - sec(CONFIRM_AT + 0.2), [0, sec(0.8)], [0.25, 0.5], cl) : 0.25;

  const tilt = 59 + Math.sin(frame / 49) * 1.4;
  const orbit = Math.sin(frame / 43) * 1.2;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* delivery flash */}
      <AbsoluteFill style={{ background: COLORS.emerald, opacity: flash, pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          تستلم وتؤكد… <span style={{ color: delivered ? COLORS.emerald : COLORS.gold400 }}>{delivered ? "والمبلغ يتحرر" : "من صفحة طلبك"}</span>
        </div>
        <StatusPill text={delivered ? "DELIVERED_TO_CUSTOMER · تم التسليم" : "OUT_FOR_DELIVERY · في الطريق إليك"} color={delivered ? COLORS.emerald : COLORS.cyan} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.88} top="62%">
          <Floor />
          <FloorGlow x={0} y={40} color={delivered ? COLORS.emerald : COLORS.gold} r={280} opacity={delivered ? 0.34 : 0.2} />
          {/* warm light spilling out of the opening gate */}
          <FloorGlow x={0} y={-120} color="#e4b46e" r={110 + gateP * 70} opacity={0.08 + gateP * 0.26} />

          {/* villa body — full 3D block with lit windows and a doorway */}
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
                  {/* stone coursing */}
                  <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(196,169,92,0.05) 0 2px, transparent 2px 46px)" }} />
                  {/* doorway behind the gate — glows as it opens */}
                  <div style={{ position: "absolute", left: "50%", bottom: 0, transform: "translateX(-50%)", width: 150, height: 165, borderRadius: "8px 8px 0 0", background: "linear-gradient(180deg, #0b0906, #140f08)", boxShadow: `inset 0 0 34px rgba(228,180,110,${0.1 + gateP * 0.4})` }} />
                  {/* windows — warm up after the confirm tap */}
                  <div style={{ position: "absolute", left: 85, top: 55, width: 95, height: 72, borderRadius: 8, background: `rgba(228,204,150,${winGlow})`, border: "1px solid rgba(196,169,92,0.45)", boxShadow: `0 0 20px rgba(228,204,150,${winGlow * 0.55})` }} />
                  <div style={{ position: "absolute", right: 85, top: 55, width: 95, height: 72, borderRadius: 8, background: `rgba(228,204,150,${winGlow})`, border: "1px solid rgba(196,169,92,0.45)", boxShadow: `0 0 20px rgba(228,204,150,${winGlow * 0.55})` }} />
                </div>
              ),
            }}
          />
          {/* parapet slab crowning the flat roof */}
          <Box3D x={0} y={-330} z={230} sx={716} sy={352} sz={26} faces={{ top: { background: "#2f2614", border: "1px solid rgba(196,169,92,0.5)" }, front: { background: "#221b0e", border: "1px solid rgba(196,169,92,0.4)" }, left: { background: "#171208" }, right: { background: "#171208" } }} />
          {/* rooftop room */}
          <Box3D
            x={190}
            y={-370}
            z={256}
            sx={190}
            sy={140}
            sz={80}
            faces={{
              front: { background: "linear-gradient(180deg, #292012, #1a150b)", border: "1px solid rgba(196,169,92,0.4)" },
              top: { background: "#2f2614", border: "1px solid rgba(196,169,92,0.45)" },
              left: { background: "#171208" },
              right: { background: "#171208" },
            }}
            content={{
              front: (
                <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 60, height: 34, borderRadius: 5, background: `rgba(228,204,150,${winGlow * 0.8})`, border: "1px solid rgba(196,169,92,0.4)" }} />
              ),
            }}
          />

          {/* sliding gate — rolls aside to let the courier in */}
          <Box3D
            x={gateX}
            y={-160}
            sx={170}
            sy={12}
            sz={180}
            faces={{
              front: { background: "linear-gradient(180deg, #322817, #1d1710)", border: "2px solid rgba(196,169,92,0.55)", boxShadow: `0 0 18px ${COLORS.goldGlow}` },
              back: { background: "#241d0f" },
              left: { background: "#171208" },
              right: { background: "#171208" },
              top: { background: "#2f2614", border: "1px solid rgba(196,169,92,0.5)" },
            }}
            content={{
              front: (
                <div style={{ position: "absolute", inset: 8, background: "repeating-linear-gradient(90deg, rgba(196,169,92,0.4) 0 5px, transparent 5px 18px)", borderRadius: 4 }} />
              ),
            }}
          />

          {/* doorstep step */}
          <Box3D x={0} y={-115} sx={230} sy={100} sz={16} faces={{ top: { background: "#241d0f", border: "1px solid rgba(196,169,92,0.45)" }, front: { background: "#1a1610" } }} />

          {delivered ? (
            <GroundDecal x={0} y={-60} w={interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 18], [140, 420], cl)} h={interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 18], [110, 330], cl)} style={{ borderRadius: "50%", border: `3px solid ${COLORS.emerald}`, opacity: interpolate(frame - sec(CONFIRM_AT + 0.2), [0, 18], [0.9, 0], cl) }} />
          ) : null}
          <Carton x={0} y={cartonY} z={cartonZ} tone={delivered ? "ok" : null} />
        </World>
      </div>

      {/* confetti sparks on the confirmation */}
      {delivered && frame < sec(CONFIRM_AT + 1.6)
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

      {/* retry reassurance — DELIVERY_ATTEMPTED has no drama here */}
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
          opacity: interpolate(frame, [sec(0.5), sec(1.1)], [0, 1], cl) * retryFade,
          boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <IconRefreshCcw size={16} color="#fbbf24" />
          <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: "0.1em", color: "#fbbf24", fontFamily: "ui-monospace, monospace" }}>DELIVERY_ATTEMPTED؟</span>
        </div>
        <div style={{ marginTop: 8, fontSize: 15, fontWeight: 900, color: "#fff" }}>ما كنت موجود بالمحاولة الأولى؟</div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.65)" }}>المندوب يعيد المحاولة — وشحنتك ما ترجع ولا تضيع</div>
      </div>

      {/* the order page confirm button — hologram tapping itself */}
      {phone > 0.02 ? (
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 235,
            width: 300,
            padding: 18,
            borderRadius: 22,
            background: "rgba(21,19,16,0.94)",
            border: "1px solid rgba(196,169,92,0.5)",
            boxShadow: `0 0 26px ${COLORS.goldGlow}, 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: phone * (delivered ? 0.9 : 1),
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
              background: delivered ? COLORS.emerald : `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`,
              color: delivered ? "#04281c" : "#241c08",
              fontSize: 16,
              fontWeight: 900,
              transform: `scale(${tap})`,
              boxShadow: delivered ? `0 0 24px ${COLORS.emerald}66` : `0 8px 22px ${COLORS.goldGlow}`,
            }}
          >
            {delivered ? <IconCheckCircle2 size={17} color="#04281c" /> : <IconCheck size={17} color="#241c08" strokeWidth={3} />}
            {delivered ? "تم تأكيد الاستلام" : "تأكيد الاستلام ✓"}
          </div>
        </div>
      ) : null}

      {/* escrow release — money moves only after you confirm */}
      {wallet > 0.02 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 150,
            transform: "translateX(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 20px",
            borderRadius: 14,
            background: "rgba(8,30,16,0.92)",
            border: `2px solid ${COLORS.emerald}`,
            boxShadow: `0 0 26px rgba(34,197,94,0.25), 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: wallet,
            whiteSpace: "nowrap",
          }}
        >
          <IconWallet size={18} color={COLORS.emerald} />
          <span style={{ fontSize: 17, fontWeight: 900, color: COLORS.emerald }}>المبلغ يتحرر للتاجر بعد ما تستلم وتؤكد</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};