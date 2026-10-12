import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconAlertTriangle, IconCheckCircle2, IconRefreshCcw, IconShieldCheck } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Floor, FloorGlow, PulseRing, World } from "../../ShippingJourney/components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

/** Orbit geometry — pods ride this dashed ellipse around the shield core. */
const ORB = { cx: 0, cy: 40, rx: 450, ry: 205 };
const orbPoint = (t: number) => ({
  x: ORB.cx + ORB.rx * Math.cos(t * Math.PI * 2),
  y: ORB.cy + ORB.ry * Math.sin(t * Math.PI * 2),
});

const PODS = [
  { label: "تستلم وتفحص", Icon: IconShieldCheck, tint: COLORS.emerald },
  { label: "ترجّع بضغطة", Icon: IconRefreshCcw, tint: COLORS.gold400 },
  { label: "تنازع وتكسب حقك", Icon: IconAlertTriangle, tint: COLORS.amber },
] as const;

const OUTCOMES = [
  { title: "استلمت طلبك؟", sub: "افحصه على راحتك قبل أي قرار", Icon: IconCheckCircle2, tint: COLORS.emerald },
  { title: "ما عجبك؟", sub: "أرجعه بضغطة — ومبلغك محجوز بأمان", Icon: IconRefreshCcw, tint: COLORS.gold400 },
  { title: "صار خلاف مع التاجر؟", sub: "افتح نزاع والمنصة تحكم بالعدل", Icon: IconAlertTriangle, tint: COLORS.amber },
] as const;

/** Loop — rebuilt from scratch: «مدار الحماية». Three glass pods (استلام / إرجاع / نزاع)
 *  orbit a hovering shield core on a dashed gold orbit with a traveling light head.
 *  أي مسار تمشي فيه… حمايتك ما تنقطع. */
export const LoopScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const title = spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 130 } });
  const core = spring({ frame: frame - sec(0.6), fps, config: { damping: 12, stiffness: 130 } });

  const tilt = 58;
  const orbit = Math.sin(frame / 64) * 2.6;

  // pods glide around the orbit forever; the light head leads them
  const podT = (i: number) => (frame / 110 + i / 3) % 1;
  const head = orbPoint((frame / 110 + 0.55) % 1);

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl", overflow: "hidden" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 60%, #141a12 0%, #070806 70%)" }} />

      <div style={{ position: "absolute", top: 78, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 16, opacity: Math.min(1, title * 1.2), transform: `translateY(${(title - 1) * 26}px)` }}>
        <div style={{ fontSize: 44, fontWeight: 900, color: "#fff", textShadow: "0 10px 44px rgba(0,0,0,0.7)" }}>
          أي مسار تمشي فيه… <span style={{ background: `linear-gradient(90deg, ${COLORS.emerald}, ${COLORS.gold400})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>حمايتك ما تنقطع</span>
        </div>
        <StatusPill text="PROTECTED_JOURNEY · من الاستلام للقرار" color={COLORS.emerald} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.9} top="62%">
          <Floor />
          <FloorGlow x={0} y={40} color={COLORS.emerald} r={320} opacity={0.13 + Math.sin(frame / 31) * 0.03} />
          <FloorGlow x={0} y={40} color={COLORS.gold} r={200} opacity={0.08} />

          {/* the dashed gold orbit */}
          <GroundDecal x={ORB.cx} y={ORB.cy} w={ORB.rx * 2 + 60} h={ORB.ry * 2 + 60} style={{ borderRadius: "50%", border: "2px dashed rgba(196,169,92,0.42)" }} />
          <GroundDecal x={ORB.cx} y={ORB.cy} w={ORB.rx * 2 + 26} h={ORB.ry * 2 + 26} style={{ borderRadius: "50%", border: "1px solid rgba(196,169,92,0.14)" }} />

          {/* traveling light head on the orbit */}
          <GroundDecal x={head.x} y={head.y} w={64} h={64} style={{ borderRadius: "50%", background: `radial-gradient(circle, rgba(242,227,194,0.5) 0%, ${COLORS.gold400}44 45%, transparent 72%)` }} />
          <GroundDecal x={head.x} y={head.y} w={16} h={16} style={{ borderRadius: 999, background: "#f2e3c2", boxShadow: `0 0 22px ${COLORS.gold400}` }} />

          {/* central pedestal */}
          <Box3D
            x={0}
            y={40}
            z={0}
            sx={230}
            sy={150}
            sz={22}
            faces={{
              top: { background: "linear-gradient(135deg, #26200f, #17130b)", border: "1px solid rgba(196,169,92,0.6)" },
              front: { background: "linear-gradient(180deg, #221c12, #120f09)", border: "1px solid rgba(196,169,92,0.55)" },
              back: { background: "#0f0c07" },
              left: { background: "#161209", border: "1px solid rgba(196,169,92,0.3)" },
              right: { background: "#161209", border: "1px solid rgba(196,169,92,0.3)" },
            }}
          />
          <Box3D
            x={0}
            y={40}
            z={20}
            sx={170}
            sy={110}
            sz={18}
            faces={{
              top: { background: "linear-gradient(135deg, #2c2414, #1a150c)", border: "1px solid rgba(196,169,92,0.75)", boxShadow: `0 0 20px ${COLORS.goldGlow}` },
              front: { background: "linear-gradient(180deg, #262014, #14100a)", border: "1px solid rgba(196,169,92,0.6)" },
              back: { background: "#12100a" },
              left: { background: "#181309", border: "1px solid rgba(196,169,92,0.35)" },
              right: { background: "#181309", border: "1px solid rgba(196,169,92,0.35)" },
            }}
          />

          {/* light beam rising from the wood, fading through the shield */}
          <Billboard x={0} y={40} z={10} tilt={tilt} orbit={orbit}>
            <div
              style={{
                position: "absolute", left: "50%", bottom: 0, width: 110, height: 200,
                transform: "translateX(-50%)",
                background: "linear-gradient(to top, rgba(34,197,94,0.42), rgba(34,197,94,0.14) 42%, transparent)",
                filter: "blur(7px)",
                opacity: Math.min(1, core * 1.2) * (0.75 + Math.sin(frame / 26) * 0.15),
              }}
            />
          </Billboard>

          {/* shield seated on the green column, centered on the wood */}
          <PulseRing frame={frame} color={COLORS.emerald} period={56} r={44} max={140} x={0} y={40} />
          <PulseRing frame={frame - 28} color={COLORS.emerald} period={56} r={44} max={140} x={0} y={40} />
          <Billboard x={0} y={40} z={46 + Math.sin(frame / 46) * 3 + interpolate(core, [0, 1], [36, 0])} tilt={tilt} orbit={orbit}>
            {/* Billboard pins the bottom edge to z — the circle rests on the pedestal */}
            <div
              style={{
                position: "relative", width: 122, height: 122,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "radial-gradient(circle, rgba(10,30,20,0.96), rgba(21,19,16,0.88))",
                border: "2px solid rgba(34,197,94,0.75)",
                boxShadow: `0 0 40px rgba(34,197,94,0.4), inset 0 0 24px rgba(34,197,94,0.22)`,
                borderRadius: 999,
                opacity: Math.min(1, core * 1.3),
                transform: `scale(${interpolate(core, [0, 1], [0.7, 1])})`,
              }}
            >
              {/* rotating dashed halo */}
              <div
                style={{
                  position: "absolute", left: "50%", top: "50%", width: 158, height: 158,
                  marginLeft: -79, marginTop: -79, borderRadius: "50%",
                  border: "2px dashed rgba(34,197,94,0.45)",
                  transform: `rotate(${frame * 0.7}deg)`,
                }}
              />
              <IconShieldCheck size={58} color={COLORS.emerald} strokeWidth={1.8} />
            </div>
          </Billboard>

          {/* three glass pods glide around the core */}
          {PODS.map((pod, i) => {
            const p = orbPoint(podT(i));
            const pop = spring({ frame: frame - sec(0.9 + i * 0.35), fps, config: { damping: 13, stiffness: 140 } });
            const pz = 30 + 55 * (0.5 + 0.5 * Math.sin(podT(i) * Math.PI * 2)) + Math.sin(frame / 36 + i * 2.1) * 4;
            const wob = `rotateY(${Math.sin(frame / 50 + i * 2.1) * 10}deg) rotateX(${Math.cos(frame / 47 + i * 2.1) * 8}deg)`;
            // ghost-fade while passing directly behind the shield core
            const behind = Math.abs(p.x) < 140 && p.y < -30;
            const dim = behind ? 0.3 : 1;
            return (
              <React.Fragment key={pod.label}>
                {/* soft shadow + tint ring riding under the pod */}
                <GroundDecal x={p.x} y={p.y} w={82} h={82} style={{ borderRadius: "50%", background: "radial-gradient(circle, rgba(0,0,0,0.55) 0%, transparent 68%)", opacity: 0.85 * pop * dim }} />
                <GroundDecal x={p.x} y={p.y} w={52} h={52} style={{ borderRadius: "50%", border: `1.5px solid ${pod.tint}`, opacity: 0.5 * pop * dim }} />

                {/* the glass pod */}
                <Box3D
                  x={p.x}
                  y={p.y}
                  z={pz}
                  sx={70}
                  sy={70}
                  sz={70}
                  extraTransform={wob}
                  faces={{
                    top: { background: `linear-gradient(140deg, ${pod.tint}22, rgba(20,26,21,0.9))`, border: `1.5px solid ${pod.tint}99`, boxShadow: `0 0 18px ${pod.tint}33`, opacity: dim },
                    front: { background: "linear-gradient(160deg, rgba(30,38,32,0.88), rgba(13,17,14,0.94))", border: `1.5px solid ${pod.tint}aa`, opacity: dim },
                    back: { background: "rgba(12,15,13,0.9)", opacity: dim },
                    left: { background: "rgba(16,20,17,0.85)", border: `1px solid ${pod.tint}44`, opacity: dim },
                    right: { background: "rgba(16,20,17,0.85)", border: `1px solid ${pod.tint}44`, opacity: dim },
                  }}
                  content={{
                    front: (
                      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: Math.min(1, pop * 1.2) * dim }}>
                        <pod.Icon size={30} color={pod.tint} strokeWidth={1.9} />
                      </div>
                    ),
                  }}
                />

                {/* label chip under the pod — kept clear of the cube */}
                <Billboard x={p.x} y={p.y} z={32} tilt={tilt} orbit={orbit}>
                  <div
                    style={{
                      transform: "translateX(-50%)",
                      display: "flex", alignItems: "center", gap: 7,
                      padding: "7px 12px", borderRadius: 11,
                      background: "rgba(13,15,13,0.95)",
                      border: `1px solid ${pod.tint}aa`,
                      boxShadow: `0 6px 18px rgba(0,0,0,0.6), 0 0 18px ${pod.tint}22`,
                      backdropFilter: "blur(4px)",
                      whiteSpace: "nowrap",
                      opacity: Math.min(1, pop * 1.2) * dim,
                    }}
                  >
                    <pod.Icon size={14} color={pod.tint} />
                    <span style={{ fontSize: 14.5, fontWeight: 900, color: "#fff" }}>{pod.label}</span>
                  </div>
                </Billboard>
              </React.Fragment>
            );
          })}
        </World>
      </div>

      {/* the three endings — all protected */}
      <div style={{ position: "absolute", bottom: 110, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 16 }}>
        {OUTCOMES.map((o, i) => {
          const pop = spring({ frame: frame - sec(1.1 + i * 0.3), fps, config: { damping: 13, stiffness: 140 } });
          return (
            <div
              key={o.title}
              style={{
                width: 300,
                padding: "14px 16px 13px",
                borderRadius: 16,
                background: "rgba(255,255,255,0.05)",
                border: `1px solid ${o.tint}66`,
                boxShadow: `0 0 16px ${o.tint}18`,
                opacity: Math.min(1, pop * 1.2),
                transform: `translateY(${(pop - 1) * 18}px)`,
                overflow: "hidden",
                position: "relative",
              }}
            >
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, transparent, ${o.tint}, transparent)` }} />
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <div style={{ width: 30, height: 30, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: `${o.tint}1a`, border: `1px solid ${o.tint}66` }}>
                  <o.Icon size={16} color={o.tint} />
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 900, color: "#fff" }}>{o.title}</div>
                  <div style={{ marginTop: 2, fontSize: 13.5, fontWeight: 700, color: o.tint }}>{o.sub}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};