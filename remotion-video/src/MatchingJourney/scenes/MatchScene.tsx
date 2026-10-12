import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  a: (i / 14) * Math.PI * 2,
  d: 130 + (i % 4) * 55,
  s: 5 + (i % 3) * 3,
}));

/** Happy path the customer sees: matched, then a waybill. Money stays held. */
export const MatchScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stamp = spring({ frame: frame - sec(1.2), fps, config: { damping: 11, stiffness: 190 } });
  const ready = frame >= sec(2.6);
  const bill = spring({ frame: frame - sec(3.6), fps, config: { damping: 14, stiffness: 120 } });
  const tilt = 59 + Math.sin(frame / 49) * 1.5;
  const orbit = Math.sin(frame / 43) * 1.2;
  const glowPulse = 0.5 + Math.sin(frame / 12) * 0.2;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 38, fontWeight: 900 }}>
          طابقت… <span style={{ color: COLORS.emerald }}>وجاهزة للشحن</span>
        </div>
        <StatusPill text={ready ? "READY_FOR_SHIPPING · جاهزة للشحن" : "VERIFICATION_SUCCESS · تمت المطابقة"} color={COLORS.emerald} />
      </div>
      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 40%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.88} top="62%">
          <Floor />
          <FloorGlow color={COLORS.emerald} r={250} opacity={glowPulse} />
          {/* slam dust ring */}
          {frame >= sec(1.2) ? (
            <GroundDecal x={0} y={40} w={interpolate(frame - sec(1.2), [0, 18], [120, 420], cl)} h={interpolate(frame - sec(1.2), [0, 18], [100, 340], cl)} style={{ borderRadius: "50%", border: `3px solid ${COLORS.emerald}`, opacity: interpolate(frame - sec(1.2), [0, 18], [0.9, 0], cl) }} />
          ) : null}
          <Carton y={40} z={12} tone="ok" />
        </World>
      </div>
      {/* confetti sparkles on the stamp */}
      {frame >= sec(1.2) && frame < sec(2.6)
        ? SPARKS.map((sp, i) => {
            const t = interpolate(frame, [sec(1.2), sec(2.6)], [0, 1], cl);
            return (
              <div key={i} style={{ position: "absolute", left: "50%", top: 330, width: sp.s, height: sp.s, borderRadius: 999, background: i % 2 ? COLORS.gold400 : COLORS.emerald, transform: `translate(${Math.cos(sp.a) * sp.d * t}px, ${Math.sin(sp.a) * sp.d * t * 0.5 + t * 90}px) rotate(${t * 260}deg)`, opacity: 1 - t }} />
            );
          })
        : null}
      {stamp > 0.02 ? (
        <div style={{ position: "absolute", left: "50%", top: 290, transform: `translateX(-50%) rotate(-8deg) scale(${interpolate(stamp, [0, 1], [1.7, 1])})`, opacity: stamp, padding: "14px 24px", borderRadius: 14, border: `5px solid ${COLORS.emerald}`, color: COLORS.emerald, fontSize: 30, fontWeight: 900, background: "rgba(6,30,22,0.85)", boxShadow: `0 0 36px ${COLORS.emerald}55` }}>
          مطابقة ✓
        </div>
      ) : null}
      {/* waybill print-out */}
      <div style={{ position: "absolute", right: 150, top: 240, width: 350, padding: 20, borderRadius: 18, background: "rgba(250,246,236,0.97)", color: "#1a1408", opacity: bill, transform: `translateX(${interpolate(bill, [0, 1], [50, 0])}px) rotate(${interpolate(bill, [0, 1], [4, -1.5])}deg)`, boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: "0.14em" }}>WAYBILL · SA-4418</div>
        <div style={{ marginTop: 8, height: 40, background: "repeating-linear-gradient(90deg, #111 0 2px, transparent 2px 5px)" }} />
        <div style={{ marginTop: 10, fontSize: 17, fontWeight: 900 }}>بوليصة وحدة باسمك</div>
        <div style={{ marginTop: 4, fontSize: 13, fontWeight: 700, color: "#57534e" }}>قطعة واحدة مطابقة · مكينة كامري</div>
      </div>
      <div style={{ position: "absolute", left: 150, bottom: 155, display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderRadius: 14, background: "rgba(21,19,16,0.9)", border: "1px solid rgba(196,169,92,0.4)", opacity: interpolate(frame, [sec(4.8), sec(5.3)], [0, 1], cl), transform: `translateY(${interpolate(frame, [sec(4.8), sec(5.3)], [14, 0], cl)}px)` }}>
        <IconCheck size={16} color={COLORS.cyan} />
        <span style={{ fontWeight: 800 }}>فلوسك لسا محفوظة لين تستلم وتتأكد</span>
      </div>
    </AbsoluteFill>
  );
};