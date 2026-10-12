import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCamera, IconCheck, IconPackage } from "../../OrderJourney/components/Icons";
import { IconShield } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const CHECKS = [
  { t: 1.6, label: "الصور واضحة", icon: <IconCamera size={16} color={COLORS.cyan} /> },
  { t: 3.2, label: "الحالة مثل العرض", icon: <IconPackage size={16} color={COLORS.cyan} /> },
  { t: 4.8, label: "تطابق المواصفة", icon: <IconShield size={16} color={COLORS.cyan} /> },
];

/** Inspection the customer watches: a holographic scanner, not an admin desk. */
export const InspectScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = interpolate(frame, [sec(0.2), sec(1.2)], [240, 0], cl);
  const scan = interpolate(frame, [sec(1.2), sec(5.6)], [0, 1], cl);
  const verdict = frame >= sec(6.2);
  const tilt = 60 + Math.sin(frame / 53) * 2;
  const orbit = -11 + Math.sin(frame / 44) * 2.2;
  // holographic scan ring loops up the carton twice
  const ringZ = 12 + ((scan * 2) % 1) * 118;
  const pct = Math.round(scan * 100);
  const beamZ = 16 + scan * 130;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 38, fontWeight: 900 }}>
          نفحصها على <span style={{ color: COLORS.cyan }}>عرضك أنت</span>
        </div>
        <StatusPill text="VERIFICATION · قيد المطابقة" color={COLORS.cyan} />
      </div>

      {/* live match percentage */}
      <div style={{ position: "absolute", top: 130, left: "50%", transform: "translateX(-50%)", textAlign: "center", opacity: scan > 0 ? 1 : 0 }}>
        <div style={{ fontSize: 52, fontWeight: 900, color: verdict ? COLORS.emerald : COLORS.cyan, fontFamily: "ui-monospace, monospace", textShadow: `0 0 30px ${verdict ? COLORS.emerald : COLORS.cyan}66` }}>
          {pct}%
        </div>
        <div style={{ width: 220, height: 5, borderRadius: 999, background: "rgba(255,255,255,0.1)", marginTop: 6, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: verdict ? COLORS.emerald : COLORS.cyan, boxShadow: `0 0 12px ${verdict ? COLORS.emerald : COLORS.cyan}` }} />
        </div>
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 38%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.94} top="60%">
          <Floor />
          <FloorGlow color={COLORS.cyan} r={280} opacity={0.3} />
          {/* pod base pad */}
          <Box3D x={0} y={0} z={0} sx={360} sy={280} sz={14} faces={{ top: { background: "rgba(196,169,92,0.12)", border: `1px solid ${COLORS.cyan}55`, borderRadius: 18, boxShadow: `0 0 30px ${COLORS.cyan}33` } }} />
          {/* twin pillars */}
          {[-155, 155].map((x) => (
            <Box3D key={x} x={x} y={0} sx={16} sy={220} sz={230} faces={{ front: { background: `linear-gradient(180deg, ${COLORS.cyan}99, rgba(21,19,16,0.94))`, boxShadow: `0 0 22px ${COLORS.cyan}44` }, left: { background: "rgba(26,24,20,0.92)" }, right: { background: "rgba(26,24,20,0.92)" }, top: { background: COLORS.cyan } }} />
          ))}
          {/* top arch */}
          <Box3D x={0} y={0} z={222} sx={326} sy={14} sz={14} faces={{ front: { background: COLORS.cyan, boxShadow: `0 0 26px ${COLORS.cyan}` }, back: { background: COLORS.cyan } }} />
          {/* sweeping laser beam */}
          <Box3D x={0} y={0} z={beamZ} sx={300} sy={10} sz={5} opacity={scan > 0 && scan < 1 ? 0.85 : 0} faces={{ top: { background: COLORS.cyan, boxShadow: `0 0 30px ${COLORS.cyan}` }, front: { background: COLORS.cyan, boxShadow: `0 0 30px ${COLORS.cyan}` } }} />
          {/* rising holographic scan ring around the carton */}
          {scan > 0 && scan < 1 ? (
            <GroundDecal x={0} y={0} z={ringZ} w={210} h={170} style={{ borderRadius: "50%", border: `3px solid ${COLORS.cyan}`, opacity: 0.8, boxShadow: `0 0 24px ${COLORS.cyan}, inset 0 0 24px ${COLORS.cyan}33` }} />
          ) : null}
          {/* verdict ring */}
          {verdict ? (
            <GroundDecal x={0} y={0} w={240} h={200} style={{ borderRadius: "50%", border: `4px solid ${COLORS.emerald}`, opacity: 0.85, boxShadow: `0 0 34px ${COLORS.emerald}88` }} />
          ) : null}
          <Carton y={enter} z={8} />
        </World>
      </div>

      <div style={{ position: "absolute", bottom: 145, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 16 }}>
        {CHECKS.map((c) => {
          const pop = spring({ frame: frame - sec(c.t), fps, config: { damping: 13, stiffness: 150 } });
          const done = frame >= sec(c.t + 0.65);
          return (
            <div key={c.label} style={{ opacity: pop, transform: `translateY(${interpolate(pop, [0, 1], [18, 0])}px)`, display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", borderRadius: 14, background: "rgba(21,19,16,0.9)", border: `1px solid ${done ? COLORS.emerald : COLORS.cyan}66`, minWidth: 195, boxShadow: done ? `0 0 18px ${COLORS.emerald}33` : "none" }}>
              {done ? <IconCheck size={16} color={COLORS.emerald} /> : c.icon}
              <span style={{ fontWeight: 900, fontSize: 15 }}>{c.label}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};