import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconMapPin } from "../../OrderJourney/components/Icons";
import { IconStore, IconUser } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, PulseRing, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** The route the shipment is about to travel — a single elegant curve on the floor:
 *  من تحت الكرتون → مركز الشحن → على الطريق الدولي → باب بيتك. */
const P0 = { x: 30, y: 140 };
const P1 = { x: -70, y: -30 };
const P2 = { x: -250, y: -170 };
const P3 = { x: -350, y: -420 };

const bez = (t: number) => {
  const u = 1 - t;
  return {
    x: u * u * u * P0.x + 3 * u * u * t * P1.x + 3 * u * t * t * P2.x + t * t * t * P3.x,
    y: u * u * u * P0.y + 3 * u * u * t * P1.y + 3 * u * t * t * P2.y + t * t * t * P3.y,
  };
};

/** Floor-plane heading of the curve at t — arrows align to the travel direction. */
const bezHeading = (t: number) => {
  const u = 1 - t;
  const dx = 3 * u * u * (P1.x - P0.x) + 6 * u * t * (P2.x - P1.x) + 3 * t * t * (P3.x - P2.x);
  const dy = 3 * u * u * (P1.y - P0.y) + 6 * u * t * (P2.y - P1.y) + 3 * t * t * (P3.y - P2.y);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
};

/** Flow wave — pulses of light travel along the curve, away from the carton (t → 1). */
const FLOW_SPEED = 0.03; // curve-lengths per frame — one full sweep ≈ 1.1s
const flowWave = (t: number, frame: number) => {
  const p = (((t - frame * FLOW_SPEED) % 1) + 1) % 1;
  return Math.pow(Math.max(0, Math.cos(p * 2 * Math.PI)), 3);
};

const DRAW_FROM = 0.5; // s — route starts drawing
const DRAW_SPAN = 1.6; // s — full draw duration

/** Stations pop the moment the traveling glow reaches them. */
const STATIONS = [
  { t: 0.24, icon: <IconStore size={13} color={COLORS.gold400} />, label: "مركز الشحن" },
  { t: 0.6, icon: <IconMapPin size={13} color={COLORS.gold400} />, label: "على الطريق الدولي" },
  { t: 0.98, icon: <IconUser size={13} color={COLORS.gold400} />, label: "باب بيتك" },
] as const;

const stationAt = (t: number) => DRAW_FROM + t * DRAW_SPAN;

/**
 * Hook — cinematic open, redesigned: quiet spotlight on the floating carton, then a single
 * golden route line draws itself across the floor with a traveling glow — stations light up
 * as it passes, the clean title settles in. Airy, uncluttered, one idea per beat.
 */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const spot = interpolate(frame, [0, sec(0.7)], [0, 1], cl);

  // the carton hovers — soft bob, no drop, no shake
  const hoverZ = 16 + Math.sin(frame / 22) * 5;

  // route draw progress + traveling glow head
  const headT = interpolate(frame, [sec(DRAW_FROM), sec(DRAW_FROM + DRAW_SPAN)], [0, 1], { ...cl, easing: Easing.inOut(Easing.sin) });
  const head = bez(headT);
  const headLit = frame >= sec(DRAW_FROM) && frame < sec(DRAW_FROM + DRAW_SPAN) + 20;

  const title = spring({ frame: frame - sec(2.4), fps, config: { damping: 16, stiffness: 90 } });
  const pill = spring({ frame: frame - sec(2.9), fps, config: { damping: 14, stiffness: 110 } });
  const hint = interpolate(frame, [sec(4.2), sec(4.8)], [0, 1], cl);

  const tilt = 61;
  const orbit = -7 + Math.sin(frame / 47) * 1.2;
  const glow = 0.16 + Math.sin(frame / 31) * 0.04;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl", overflow: "hidden" }}>
      {/* dark base */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 60%, #17140e 0%, #070605 70%)" }} />
      {/* spotlight cone (warm, quiet) */}
      <div style={{ position: "absolute", left: "50%", top: -160, width: 700, height: 880, transform: "translateX(-50%)", opacity: spot * 0.8, background: "linear-gradient(180deg, rgba(228,204,150,0.14), rgba(228,204,150,0.03) 60%, transparent 85%)", clipPath: "polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)" }} />

      {/* clean title — settles in after the route draws */}
      <div style={{ position: "absolute", top: 88, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 18, opacity: Math.min(1, title * 1.2), transform: `translateY(${interpolate(title, [0, 1], [26, 0])}px)` }}>
        <div style={{ fontSize: 46, fontWeight: 900, color: "#fff", textShadow: "0 10px 44px rgba(0,0,0,0.7), 0 0 60px rgba(196,169,92,0.18)" }}>
          شحن قطعتك… <span style={{ background: `linear-gradient(90deg, ${COLORS.gold400}, ${COLORS.gold})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>تتابعها خطوة بخطوة</span>
        </div>
        <div style={{ opacity: pill, transform: `translateY(${interpolate(pill, [0, 1], [10, 0])}px)` }}>
          <StatusPill text="RECEIVED_AT_HUB · وصلت مركز الشحن" color={COLORS.gold400} />
        </div>
      </div>

      {/* 3D stage */}
      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.94} top="62%">
          <Floor />
          <FloorGlow x={0} y={140} color={COLORS.gold} r={280} opacity={glow} />

          <PulseRing frame={frame} color={COLORS.gold} period={62} />
          <Carton y={170} z={hoverZ} />

          {/* المسار نفسه سير متحرك — أسهم ذهبية تنساب في اتجاه الرحلة من الكرتون لين باب بيتك */}
          {Array.from({ length: 26 }, (_, i) => {
            const t = 0.02 + (i / 25) * 0.96;
            const p = bez(t);
            const lit = frame >= sec(DRAW_FROM + t * DRAW_SPAN);
            const wave = flowWave(t, frame);
            const heading = bezHeading(t);
            return (
              <GroundDecal key={i} x={p.x} y={p.y} w={44} h={44} style={{ opacity: 1 }}>
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: 30,
                    height: 16,
                    transform: `translate(-50%, -50%) rotate(${heading}deg)`,
                    clipPath: "polygon(0% 15%, 52% 15%, 100% 50%, 52% 85%, 0% 85%, 24% 50%)",
                    background: lit ? (wave > 0.55 ? "#f2e3c2" : COLORS.gold400) : "rgba(196,169,92,0.12)",
                    opacity: lit ? 0.3 + 0.7 * wave : 0.14,
                    boxShadow: lit && wave > 0.55 ? `0 0 12px ${COLORS.goldGlow}` : "none",
                  }}
                />
              </GroundDecal>
            );
          })}

          {/* traveling glow head while the line draws */}
          {headLit ? (
            <React.Fragment>
              <GroundDecal x={head.x} y={head.y} w={64} h={64} style={{ borderRadius: "50%", background: `radial-gradient(circle, rgba(228,204,150,0.5) 0%, ${COLORS.gold400}55 40%, transparent 72%)` }} />
              <GroundDecal x={head.x} y={head.y} w={16} h={16} style={{ borderRadius: 999, background: "#f2e3c2", boxShadow: `0 0 22px ${COLORS.gold400}` }} />
            </React.Fragment>
          ) : null}

          {/* stations pop as the glow passes them */}
          {STATIONS.map((n, i) => {
            const at = stationAt(n.t);
            const lit = frame >= sec(at);
            const p = bez(n.t);
            const pop = spring({ frame: frame - sec(at), fps, config: { damping: 13, stiffness: 140 } });
            return (
              <React.Fragment key={i}>
                {lit ? <PulseRing frame={frame - sec(at)} color={COLORS.gold400} period={46} r={34} max={92} x={p.x} y={p.y} /> : null}
                <GroundDecal x={p.x} y={p.y} w={lit ? 26 : 16} h={lit ? 26 : 16} style={{ borderRadius: 999, background: lit ? COLORS.gold400 : "rgba(196,169,92,0.2)", boxShadow: lit ? `0 0 16px ${COLORS.goldGlow}` : "none", opacity: lit ? 1 : 0.4 }} />
                <Billboard x={p.x} y={p.y} z={lit ? 52 + interpolate(pop, [0, 1], [24, 0]) : 34} tilt={tilt} orbit={orbit}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 10, background: "rgba(26,24,20,0.88)", border: `1px solid ${lit ? COLORS.gold400 : "rgba(196,169,92,0.25)"}`, boxShadow: lit ? `0 0 20px ${COLORS.goldGlow}` : "none", opacity: lit ? Math.min(1, pop * 1.3) : 0.35, transform: `scale(${lit ? interpolate(pop, [0, 1], [0.8, 1]) : 1})` }}>
                    {n.icon}
                    <span style={{ fontSize: 13, fontWeight: 900, color: lit ? "#fff" : "rgba(255,255,255,0.5)", whiteSpace: "nowrap" }}>{n.label}</span>
                  </div>
                </Billboard>
              </React.Fragment>
            );
          })}
        </World>
      </div>

      {/* hint line */}
      <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, textAlign: "center", fontSize: 19, fontWeight: 800, color: "rgba(255,255,255,0.66)", opacity: hint, transform: `translateY(${interpolate(frame, [sec(4.2), sec(4.8)], [12, 0], cl)}px)` }}>
        من لحظة ما وصلت المركز… لين ما توصل باب بيتك — كل محطة تعرفها
      </div>
    </AbsoluteFill>
  );
};