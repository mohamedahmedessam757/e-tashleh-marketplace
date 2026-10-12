import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** A marked landing pad on the floor — a square bay the carton settles into. */
const Pad: React.FC<{
  x: number;
  color: string;
  label: string;
  opacity: number;
  pulse?: number;
}> = ({ x, color, label, opacity, pulse = 1 }) => (
  <>
    <GroundDecal
      x={x}
      y={-40}
      w={260}
      h={200}
      style={{
        borderRadius: 24,
        border: `3px solid ${color}`,
        opacity,
        background: `linear-gradient(180deg, ${color}26, ${color}0a)`,
        boxShadow: `0 0 ${28 * pulse}px ${color}66, inset 0 0 34px ${color}1e`,
      }}
    >
      <div style={{ position: "absolute", inset: 10, borderRadius: 18, border: `1.5px dashed ${color}66` }} />
      <div style={{ position: "absolute", bottom: 10, left: 0, right: 0, textAlign: "center", fontSize: 15, fontWeight: 900, color, opacity: 0.95 }}>
        {label}
      </div>
    </GroundDecal>
    <GroundDecal x={x} y={-40} w={330} h={260} style={{ borderRadius: "50%", background: `radial-gradient(circle, ${color}30 0%, transparent 70%)`, opacity: opacity * pulse }} />
  </>
);

/** The customer-visible fork: the part is sorted into its bay by the matching result. */
export const ForkScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // both bays appear early — before the cartons move
  const padL = spring({ frame: frame - sec(0.5), fps, config: { damping: 15, stiffness: 120 } });
  const padR = spring({ frame: frame - sec(0.75), fps, config: { damping: 15, stiffness: 120 } });
  const split = interpolate(frame, [sec(1.2), sec(2.8)], [0, 1], cl);
  const tilt = 58;
  const pulse = 0.8 + Math.sin(frame / 13) * 0.2;
  const leftCard = spring({ frame: frame - sec(1.9), fps, config: { damping: 14, stiffness: 110 } });
  const rightCard = spring({ frame: frame - sec(2.3), fps, config: { damping: 14, stiffness: 110 } });
  const pulseRing = frame >= sec(3.0);

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontSize: 40, fontWeight: 900 }}>مسارين… <span style={{ color: COLORS.gold400 }}>حسب نتيجة المطابقة</span></div>
        <div style={{ marginTop: 12 }}><StatusPill text="VERIFICATION · القرار على القطعة" color={COLORS.gold400} /></div>
      </div>
      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 40%" }}>
        <World tilt={tilt} orbit={Math.sin(frame / 50) * 1.5} scale={0.86} top="64%">
          <Floor />
          <Pad x={-262} color={COLORS.emerald} label="✓ مطابقة" opacity={padL} pulse={pulse} />
          <Pad x={262} color="#fbbf24" label="↩ غير مطابقة" opacity={padR} pulse={pulse} />
          {/* decision hologram at the junction */}
          <GroundDecal x={0} y={110} z={40 + Math.sin(frame / 18) * 6} w={100} h={100} style={{ borderRadius: "50%", border: `3px solid ${COLORS.gold400}`, opacity: split < 0.9 ? 0.6 + Math.sin(frame / 14) * 0.4 : 0, boxShadow: `0 0 26px ${COLORS.goldGlow}` }}>
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48, fontWeight: 900, color: COLORS.gold400 }}>؟</div>
          </GroundDecal>
          <div style={{ opacity: split < 0.98 ? 1 : 0 }}>
            <Carton y={150} z={10} />
          </div>
          <div style={{ opacity: split > 0.02 ? 1 : 0 }}>
            <Carton x={interpolate(split, [0, 1], [0, -262])} y={interpolate(split, [0, 1], [150, -40])} z={10 + Math.sin(split * Math.PI) * 85} tone="ok" />
            <Carton x={interpolate(split, [0, 1], [0, 262])} y={interpolate(split, [0, 1], [150, -40])} z={10 + Math.sin(split * Math.PI) * 85} tone="bad" />
          </div>
          {/* settle rings when the cartons land */}
          {pulseRing ? (
            <>
              <GroundDecal x={-262} y={-40} w={interpolate(frame - sec(3.0), [0, 16], [180, 260], cl)} h={interpolate(frame - sec(3.0), [0, 16], [140, 200], cl)} style={{ borderRadius: "50%", border: `2px solid ${COLORS.emerald}`, opacity: interpolate(frame - sec(3.0), [0, 16], [0.8, 0], cl) }} />
              <GroundDecal x={262} y={-40} w={interpolate(frame - sec(3.0), [0, 16], [180, 260], cl)} h={interpolate(frame - sec(3.0), [0, 16], [140, 200], cl)} style={{ borderRadius: "50%", border: "2px solid #fbbf24", opacity: interpolate(frame - sec(3.0), [0, 16], [0.8, 0], cl) }} />
            </>
          ) : null}
        </World>
      </div>
      <div style={{ position: "absolute", bottom: 145, left: 160, width: 460, padding: "16px 18px", borderRadius: 16, background: "rgba(8,30,16,0.92)", border: `1px solid ${COLORS.emerald}`, opacity: leftCard, transform: `translateX(${interpolate(leftCard, [0, 1], [20, 0])}px)` }}>
        <div style={{ fontSize: 21, fontWeight: 900, color: COLORS.emerald }}>مطابقة ✓</div>
        <div style={{ marginTop: 4, fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.7)" }}>تمت المطابقة ثم جاهزة للشحن</div>
      </div>
      <div style={{ position: "absolute", bottom: 145, right: 160, width: 460, padding: "16px 18px", borderRadius: 16, background: "rgba(36,29,15,0.92)", border: "1px solid #fbbf24", opacity: rightCard, transform: `translateX(${interpolate(rightCard, [0, 1], [-20, 0])}px)` }}>
        <div style={{ fontSize: 21, fontWeight: 900, color: "#fbbf24" }}>غير مطابقة ↩</div>
        <div style={{ marginTop: 4, fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.7)" }}>ترجع للتاجر · تصحيح ٤٨ ساعة</div>
      </div>
    </AbsoluteFill>
  );
};