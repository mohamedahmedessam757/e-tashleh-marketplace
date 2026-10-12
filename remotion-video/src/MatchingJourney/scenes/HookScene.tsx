import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconLock } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, Billboard, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, PulseRing, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const IMPACT = 1.0;

/**
 * Hook — cinematic open. Dark → spotlight → the carton DROPS with screen shake,
 * the gate rises around it, the title slams. Nothing ships before matching.
 */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // carton free-fall + tiny bounce on impact
  const dropZ = interpolate(frame, [sec(0.4), sec(IMPACT)], [560, 8], { ...cl, easing: Easing.in(Easing.cubic) });
  const bounce = interpolate(frame, [sec(IMPACT), sec(IMPACT + 0.35)], [0, 1], cl);
  const hopZ = Math.abs(Math.sin(bounce * Math.PI * 2)) * 22 * (1 - bounce);
  const cartonZ = frame < sec(IMPACT) ? dropZ : 8 + hopZ;

  // screen shake right after impact (decaying jitter)
  const shakeT = frame - sec(IMPACT);
  const shakeAmp = shakeT >= 0 && shakeT < 14 ? (1 - shakeT / 14) * 9 : 0;
  const shakeX = shakeAmp * Math.sin(shakeT * 2.7);
  const shakeY = shakeAmp * Math.cos(shakeT * 3.4) * 0.6;

  // impact flash + dust ring
  const flash = interpolate(frame, [sec(IMPACT) - 1, sec(IMPACT) + 4], [0, 0.5], cl) * (1 - interpolate(frame, [sec(IMPACT), sec(IMPACT) + 5], [0, 1], cl));
  const dustP = interpolate(frame, [sec(IMPACT), sec(IMPACT + 0.7)], [0, 1], cl);

  // spot cone + gate
  const spot = interpolate(frame, [0, sec(0.7)], [0, 1], cl);
  const riseL = spring({ frame: frame - sec(1.3), fps, config: { damping: 15, stiffness: 95 } });
  const riseR = spring({ frame: frame - sec(1.45), fps, config: { damping: 15, stiffness: 95 } });
  const arch = spring({ frame: frame - sec(1.9), fps, config: { damping: 13, stiffness: 110 } });
  // title slam
  const slam = spring({ frame: frame - sec(2.5), fps, config: { damping: 12, stiffness: 160 } });
  const pill = spring({ frame: frame - sec(3.0), fps, config: { damping: 13, stiffness: 140 } });
  const holo = spring({ frame: frame - sec(3.2), fps, config: { damping: 14, stiffness: 120 } });
  const holoBob = Math.sin(frame / 16) * 9;
  const hint = interpolate(frame, [sec(3.6), sec(4.2)], [0, 1], cl);

  const tilt = 60;
  const orbit = -7 + Math.sin(frame / 47) * 1.2;
  const glowFlash = frame >= sec(IMPACT) ? 0.4 + Math.max(0, 0.5 - (frame - sec(IMPACT)) / 30) : 0.12;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl", overflow: "hidden" }}>
      {/* dark base */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 60%, #0d1420 0%, #05080e 70%)" }} />
      {/* spotlight cone */}
      <div style={{ position: "absolute", left: "50%", top: -160, width: 760, height: 900, transform: "translateX(-50%)", opacity: spot, background: "linear-gradient(180deg, rgba(210,230,255,0.16), rgba(210,230,255,0.03) 60%, transparent 85%)", clipPath: "polygon(38% 0%, 62% 0%, 100% 100%, 0% 100%)" }} />
      {/* impact flash */}
      <AbsoluteFill style={{ background: "#dff4ff", opacity: flash, pointerEvents: "none" }} />

      <div style={{ position: "absolute", inset: 0, transform: `translate(${shakeX}px, ${shakeY}px)` }}>
        {/* title slam */}
        <div style={{ position: "absolute", top: 66, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 16, opacity: slam, transform: `scale(${interpolate(slam, [0, 1], [1.28, 1])})` }}>
          <div style={{ fontSize: 58, fontWeight: 900, color: "#fff", textShadow: "0 10px 44px rgba(0,0,0,0.7), 0 0 60px rgba(196,169,92,0.2)", letterSpacing: interpolate(slam, [0, 1], [-1, 0]) + "px" }}>
            ما تنشحن قطعتك… <span style={{ background: `linear-gradient(90deg, ${COLORS.gold400}, ${COLORS.gold})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>إلا بعد المطابقة</span>
          </div>
          <div style={{ opacity: pill, transform: `translateY(${interpolate(pill, [0, 1], [12, 0])}px)` }}>
            <StatusPill text="PREPARED · التاجر جهّزها" color={COLORS.gold400} />
          </div>
        </div>

        {/* 3D stage */}
        <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
          <World tilt={tilt} orbit={orbit} scale={0.94} top="62%">
            <Floor />
            <FloorGlow color={COLORS.cyan} r={280} opacity={glowFlash} />
            {/* impact dust ring */}
            {dustP > 0 && dustP < 1 ? (
              <GroundDecal x={0} y={170} w={160 + dustP * 420} h={130 + dustP * 330} style={{ borderRadius: "50%", border: `3px solid ${COLORS.cyan}`, opacity: 0.8 * (1 - dustP), boxShadow: `0 0 26px ${COLORS.cyan}77` }} />
            ) : null}
            <PulseRing frame={frame} color={COLORS.cyan} period={62} />
            <Carton y={170} z={cartonZ} />
            {/* gate pillars */}
            <Box3D x={-215} y={-40} z={0} sx={30} sy={30} sz={270 * riseL} faces={{ front: { background: `linear-gradient(180deg, ${COLORS.cyan}, #241d0f)`, boxShadow: `0 0 26px ${COLORS.cyan}55` }, left: { background: "#2A261F" }, right: { background: "#1f1b14" }, top: { background: COLORS.cyan } }} />
            <Box3D x={215} y={-40} z={0} sx={30} sy={30} sz={270 * riseR} faces={{ front: { background: `linear-gradient(180deg, ${COLORS.cyan}, #241d0f)`, boxShadow: `0 0 26px ${COLORS.cyan}55` }, left: { background: "#1f1b14" }, right: { background: "#2A261F" }, top: { background: COLORS.cyan } }} />
            {/* arch beam */}
            <Box3D x={0} y={-40} z={250} sx={460} sy={24} sz={20} opacity={arch} faces={{ front: { background: COLORS.cyan, boxShadow: `0 0 30px ${COLORS.cyan}` }, top: { background: COLORS.cyan }, back: { background: COLORS.cyan } }} />
            {/* floating lock hologram */}
            {arch > 0.5 ? (
              <Billboard x={0} y={-40} z={330 + holoBob} tilt={tilt} orbit={orbit}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 12, background: "rgba(26,24,20,0.85)", border: `1px solid ${COLORS.cyan}88`, boxShadow: `0 0 24px ${COLORS.cyan}44`, opacity: Math.min(1, (arch - 0.5) * 2) * holo }}>
                  <IconLock size={16} color={COLORS.cyan} />
                  <span style={{ fontSize: 14, fontWeight: 900, color: COLORS.cyan, fontFamily: "ui-monospace, monospace" }}>MATCH REQUIRED</span>
                </div>
              </Billboard>
            ) : null}
          </World>
        </div>

        {/* hint line */}
        <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, textAlign: "center", fontSize: 19, fontWeight: 800, color: "rgba(255,255,255,0.66)", opacity: hint, transform: `translateY(${interpolate(frame, [sec(3.6), sec(4.2)], [12, 0], cl)}px)` }}>
          البوابة مقفلة لين نتأكد إن القطعة هي نفس العرض اللي اخترته
        </div>
      </div>
    </AbsoluteFill>
  );
};