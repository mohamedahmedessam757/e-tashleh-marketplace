import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconShieldCheck, IconRefreshCcw } from "../../OrderGuarantee/components/Icons";
import { IconAlertTriangle } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard } from "../../BulkOrderJourney/components/Box3D";
import { Floor, FloorGlow, PulseRing, World } from "../../ShippingJourney/components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";
import { CycleLoop, loopPoint, type CycleStation } from "../components/CyclePath";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const DRAW_FROM = 0.6; // s — glow starts riding the loop
const LAP = 2.4; // s — one full lap of the draw

const STATIONS: CycleStation[] = [
  { t: 0, label: "تستلم", icon: <IconShieldCheck size={14} color={COLORS.gold400} /> },
  { t: 1 / 3, label: "ما عجبك؟ ترجّعه", icon: <IconRefreshCcw size={14} color={COLORS.gold400} /> },
  { t: 2 / 3, label: "صار خلاف؟ تنازع", icon: <IconAlertTriangle size={14} color={COLORS.gold400} /> },
];

/** Hook — «وصل طلبك… وبعدها؟»: a closed golden cycle draws itself around a shield —
 *  استلام → إرجاع → نزاع — and the glow never stops circling: the protection is the center. */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const spot = interpolate(frame, [0, sec(0.7)], [0, 1], cl);

  // the glow rides the loop: first lap draws it, then it keeps circling forever
  const headT = frame < sec(DRAW_FROM) ? 0 : (((frame - sec(DRAW_FROM)) / sec(LAP)) % 1);
  const litAt = (t: number) => sec(DRAW_FROM + t * LAP);

  const title = spring({ frame: frame - sec(2.4), fps, config: { damping: 16, stiffness: 90 } });
  const pill = spring({ frame: frame - sec(2.9), fps, config: { damping: 14, stiffness: 110 } });
  const shield = spring({ frame: frame - sec(1.2), fps, config: { damping: 12, stiffness: 130 } });
  const hint = interpolate(frame, [sec(4.2), sec(4.8)], [0, 1], cl);

  const tilt = 61;
  const orbit = -7 + Math.sin(frame / 47) * 1.2;
  const glow = 0.16 + Math.sin(frame / 31) * 0.04;
  const center = loopPoint(0.5);

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl", overflow: "hidden" }}>
      {/* dark base */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 60%, #17140e 0%, #070605 70%)" }} />
      {/* spotlight cone (warm, quiet) */}
      <div style={{ position: "absolute", left: "50%", top: -160, width: 700, height: 880, transform: "translateX(-50%)", opacity: spot * 0.8, background: "linear-gradient(180deg, rgba(228,204,150,0.14), rgba(228,204,150,0.03) 60%, transparent 85%)", clipPath: "polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)" }} />

      {/* clean title — settles in after the loop draws */}
      <div style={{ position: "absolute", top: 84, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 18, opacity: Math.min(1, title * 1.2), transform: `translateY(${interpolate(title, [0, 1], [26, 0])}px)` }}>
        <div style={{ fontSize: 46, fontWeight: 900, color: "#fff", textShadow: "0 10px 44px rgba(0,0,0,0.7), 0 0 60px rgba(196,169,92,0.18)" }}>
          وصل طلبك… <span style={{ background: `linear-gradient(90deg, ${COLORS.gold400}, ${COLORS.gold})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>وش اللي بعدها؟</span>
        </div>
        <div style={{ opacity: pill, transform: `translateY(${interpolate(pill, [0, 1], [10, 0])}px)` }}>
          <StatusPill text="DELIVERED_TO_CUSTOMER · تم التسليم" color={COLORS.gold400} />
        </div>
      </div>

      {/* 3D stage */}
      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.92} top="64%">
          <Floor />
          <FloorGlow x={0} y={80} color={COLORS.gold} r={300} opacity={glow} />

          {/* protection at the center of the cycle */}
          <PulseRing frame={frame} color={COLORS.gold400} period={62} r={40} max={120} x={center.x} y={center.y} />
          <Billboard x={center.x} y={center.y} z={86 + interpolate(shield, [0, 1], [26, 0])} tilt={tilt} orbit={orbit}>
            <div
              style={{
                width: 92,
                height: 92,
                borderRadius: 999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "radial-gradient(circle, rgba(38,30,14,0.95), rgba(21,19,16,0.85))",
                border: "2px solid rgba(196,169,92,0.75)",
                boxShadow: `0 0 34px ${COLORS.goldGlow}, inset 0 0 22px rgba(196,169,92,0.25)`,
                opacity: Math.min(1, shield * 1.3),
                transform: `scale(${interpolate(shield, [0, 1], [0.7, 1])})`,
              }}
            >
              <IconShieldCheck size={44} color={COLORS.gold400} strokeWidth={1.8} />
            </div>
          </Billboard>

          {/* the cycle — arrows + traveling glow + stations */}
          <CycleLoop frame={frame} tilt={tilt} orbit={orbit} stations={STATIONS} litAt={litAt} headT={headT} headVisible={frame >= sec(DRAW_FROM)} />
        </World>
      </div>

      {/* hint line */}
      <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, textAlign: "center", fontSize: 19, fontWeight: 800, color: "rgba(255,255,255,0.66)", opacity: hint, transform: `translateY(${interpolate(frame, [sec(4.2), sec(4.8)], [12, 0], cl)}px)` }}>
        استلام… فحص… إرجاع… نزاع — وأنت محمي في كل خطوة
      </div>
    </AbsoluteFill>
  );
};