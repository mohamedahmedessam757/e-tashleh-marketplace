import React from "react";
import { GroundDecal, Billboard } from "../../BulkOrderJourney/components/Box3D";
import { COLORS } from "../timeline";

/**
 * The after-delivery cycle — a closed organic loop on the floor the glow travels
 * around forever: استلام → إرجاع → نزاع → (back) — protection at its center.
 * Shared by HookScene (mystery: dim, lights as the glow passes) and LoopScene (recap: all lit).
 */

export const LOOP = { cx: 0, cy: 70, rx: 340, ry: 210 };

/** Point on the cycle at t∈[0,1). t=0 is the near-bottom station (استلام). */
export const loopPoint = (t: number): { x: number; y: number } => {
  const th = t * Math.PI * 2 + Math.PI / 2;
  const w = Math.sin(th * 3 + 1) * 16;
  return { x: LOOP.cx + (LOOP.rx + w) * Math.cos(th), y: LOOP.cy + (LOOP.ry + w) * Math.sin(th) };
};

/** Floor-plane heading (deg) of travel direction at t. */
export const loopHeading = (t: number): number => {
  const e = 0.005;
  const a = loopPoint((t - e + 1) % 1);
  const b = loopPoint((t + e) % 1);
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
};

const FLOW_SPEED = 0.022; // loop-lengths per frame — one full lap ≈ 1.5s
/** Flow wave — light pulses riding the loop in the travel direction. */
export const flowWave = (t: number, frame: number): number => {
  const p = (((t - frame * FLOW_SPEED) % 1) + 1) % 1;
  return Math.pow(Math.max(0, Math.cos(p * 2 * Math.PI)), 3);
};

export type CycleStation = { t: number; label: string; icon: React.ReactNode };

const ARROWS = 30;

/** The loop itself: tangent arrows + a traveling glow head. `litFrom(t)` returns the
 *  frame at which segment t becomes lit (Hook lights progressively; Loop passes 0). */
export const CycleLoop: React.FC<{
  frame: number;
  tilt: number;
  orbit: number;
  stations: CycleStation[];
  litAt: (t: number) => number;
  headT: number;
  headVisible: boolean;
  labelScale?: number;
}> = ({ frame, tilt, orbit, stations, litAt, headT, headVisible, labelScale = 1 }) => {
  const head = loopPoint(headT);
  return (
    <React.Fragment>
      {/* tangent arrows — the cycle direction */}
      {Array.from({ length: ARROWS }, (_, i) => {
        const t = i / ARROWS;
        const p = loopPoint(t);
        const lit = frame >= litAt(t);
        const wave = flowWave(t, frame);
        const heading = loopHeading(t);
        return (
          <GroundDecal key={i} x={p.x} y={p.y} w={46} h={46} style={{ opacity: 1 }}>
            <div
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: 32,
                height: 17,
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

      {/* traveling glow head */}
      {headVisible ? (
        <React.Fragment>
          <GroundDecal x={head.x} y={head.y} w={66} h={66} style={{ borderRadius: "50%", background: `radial-gradient(circle, rgba(228,204,150,0.5) 0%, ${COLORS.gold400}55 40%, transparent 72%)` }} />
          <GroundDecal x={head.x} y={head.y} w={16} h={16} style={{ borderRadius: 999, background: "#f2e3c2", boxShadow: `0 0 22px ${COLORS.gold400}` }} />
        </React.Fragment>
      ) : null}

      {/* stations */}
      {stations.map((n, i) => {
        const p = loopPoint(n.t);
        const lit = frame >= litAt(n.t);
        return (
          <React.Fragment key={i}>
            <GroundDecal
              x={p.x}
              y={p.y}
              w={lit ? 26 * labelScale : 16}
              h={lit ? 26 * labelScale : 16}
              style={{ borderRadius: 999, background: lit ? COLORS.gold400 : "rgba(196,169,92,0.2)", boxShadow: lit ? `0 0 16px ${COLORS.goldGlow}` : "none", opacity: lit ? 1 : 0.4 }}
            />
            <Billboard x={p.x} y={p.y} z={lit ? 56 * labelScale : 34} tilt={tilt} orbit={orbit}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  padding: `${8 * labelScale}px ${13 * labelScale}px`,
                  borderRadius: 11,
                  background: "rgba(26,24,20,0.88)",
                  border: `1px solid ${lit ? COLORS.gold400 : "rgba(196,169,92,0.25)"}`,
                  boxShadow: lit ? `0 0 20px ${COLORS.goldGlow}` : "none",
                  opacity: lit ? 1 : 0.35,
                  transform: `scale(${labelScale})`,
                }}
              >
                {n.icon}
                <span style={{ fontSize: 14, fontWeight: 900, color: lit ? "#fff" : "rgba(255,255,255,0.5)", whiteSpace: "nowrap" }}>{n.label}</span>
              </div>
            </Billboard>
          </React.Fragment>
        );
      })}
    </React.Fragment>
  );
};