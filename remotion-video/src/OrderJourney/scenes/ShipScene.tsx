import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconStore, IconTruck } from "../../OrderGuarantee/components/Icons";
import { IconMapPin } from "../components/Icons";
import { Kicker, StatusPill } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** quadratic bezier through: store (right) → arc → customer door (left) */
const P0 = { x: 1420, y: 392 };
const P1 = { x: 810, y: 70 };
const P2 = { x: 210, y: 392 };

const bez = (t: number) => {
  const u = 1 - t;
  return {
    x: u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x,
    y: u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y,
  };
};

// sampled polyline → cumulative lengths → position/angle at distance ratio
const SAMPLES = Array.from({ length: 80 }, (_, i) => bez(i / 79));
const SEG = SAMPLES.slice(1).map((p, i) => {
  const prev = SAMPLES[i];
  return Math.hypot(p.x - prev.x, p.y - prev.y);
});
const TOTAL = SEG.reduce((a, b) => a + b, 0);

const pointAt = (ratio: number) => {
  const target = Math.max(0, Math.min(1, ratio)) * TOTAL;
  let acc = 0;
  for (let i = 0; i < SEG.length; i++) {
    if (acc + SEG[i] >= target) {
      const local = (target - acc) / SEG[i];
      const a = SAMPLES[i];
      const b = SAMPLES[i + 1];
      return {
        x: a.x + (b.x - a.x) * local,
        y: a.y + (b.y - a.y) * local,
        angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    }
    acc += SEG[i];
  }
  const last = SAMPLES[SAMPLES.length - 1];
  const prev = SAMPLES[SAMPLES.length - 2];
  return {
    x: last.x,
    y: last.y,
    angle: (Math.atan2(last.y - prev.y, last.x - prev.x) * 180) / Math.PI,
  };
};

const MAP_W = 1640;
const MAP_H = 560;
const DECK_TILT = 15;

/**
 * Ship — true 3D tracking map: tilted deck plane with the route drawn on it,
 * billboarded pins standing up on posts, and the truck hovering above its
 * ground shadow + live ping ring as it drives store → your door.
 */
export const ShipScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 110 } });
  const t = interpolate(frame, [sec(1.1), sec(5.8)], [0, 1], cl);
  const pos = pointAt(t);
  const arrived = frame >= sec(5.8);
  const truckDir = pos.angle > 90 || pos.angle < -90 ? 180 : 0; // flip sprite when heading left
  const bob = Math.sin(frame / 9) * 4;

  // live ping ring cycling under the truck
  const pingT = (frame % 55) / 55;

  const billboard = `rotateX(-${DECK_TILT}deg)`;

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <Kicker text="المرحلة 4 — الشحن والتتبع" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: enter,
          fontSize: 42,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
        }}
      >
        طلبك انشحن — <span style={{ color: COLORS.cyan }}>وتتابعها لحظة بلحظة</span>
      </div>

      {/* 3D map */}
      <div
        style={{
          transform: `perspective(1800px) rotateX(${DECK_TILT}deg) rotateY(${Math.sin(frame / 46) * 1.6}deg)`,
          transformStyle: "preserve-3d",
          position: "relative",
          width: MAP_W,
          height: MAP_H,
        }}
      >
        {/* deck surface */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 18,
            overflow: "hidden",
            background: "linear-gradient(180deg, rgba(59,130,246,0.06), rgba(255,255,255,0.02) 55%, rgba(0,0,0,0.3))",
            border: "1px solid rgba(148,163,184,0.18)",
            boxShadow: "0 50px 110px rgba(0,0,0,0.55)",
          }}
        >
          {/* map grid */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: 0.12,
              background:
                "repeating-linear-gradient(0deg, rgba(148,163,184,0.5) 0 1px, transparent 1px 64px), repeating-linear-gradient(90deg, rgba(148,163,184,0.5) 0 1px, transparent 1px 64px)",
            }}
          />
          {/* arrival wash */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `radial-gradient(circle at ${P2.x / MAP_W * 100}% ${P2.y / MAP_H * 100}%, rgba(34,197,94,${0.18 * (arrived ? 1 : 0)}) 0%, transparent 45%)`,
            }}
          />
        </div>

        {/* routes — hovering above the deck */}
        <svg width={MAP_W} height={MAP_H} style={{ position: "absolute", inset: 0, transform: "translateZ(24px)" }}>
          {/* planned route (dashed, dim) */}
          <path
            d={`M ${P0.x} ${P0.y} Q ${P1.x} ${P1.y} ${P2.x} ${P2.y}`}
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth={4}
            strokeDasharray="16 14"
          />
          {/* traveled route (solid, glowing) */}
          <path
            d={`M ${P0.x} ${P0.y} Q ${P1.x} ${P1.y} ${P2.x} ${P2.y}`}
            fill="none"
            stroke={arrived ? COLORS.emerald : COLORS.gold400}
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={TOTAL}
            strokeDashoffset={TOTAL * (1 - t)}
            style={{ filter: `drop-shadow(0 0 10px ${arrived ? "rgba(34,197,94,0.6)" : COLORS.goldGlow})` }}
          />
        </svg>

        {/* store pin — standing billboard */}
        <div
          style={{
            position: "absolute",
            left: P0.x - 26,
            top: P0.y - 108,
            transform: `translateZ(70px) ${billboard}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 18,
              background: "rgba(168,139,62,0.16)",
              border: "1px solid rgba(168,139,62,0.55)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 0 34px ${COLORS.goldGlow}`,
            }}
          >
            <IconStore size={28} color={COLORS.gold400} />
          </div>
          <div style={{ width: 2, height: 44, background: "linear-gradient(180deg, rgba(168,139,62,0.7), transparent)" }} />
        </div>

        {/* home pin — standing billboard */}
        <div
          style={{
            position: "absolute",
            left: P2.x - 26,
            top: P2.y - 108,
            transform: `translateZ(70px) ${billboard}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 18,
              background: "rgba(34,197,94,0.16)",
              border: `1px solid ${arrived ? COLORS.emerald : "rgba(34,197,94,0.55)"}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 0 ${arrived ? 56 : 34}px rgba(34,197,94,0.45)`,
            }}
          >
            <IconMapPin size={28} color={COLORS.emerald} />
          </div>
          <div style={{ width: 2, height: 44, background: "linear-gradient(180deg, rgba(34,197,94,0.7), transparent)" }} />
        </div>

        {/* ground shadow + ping ring under the truck */}
        {!arrived ? (
          <>
            <div
              style={{
                position: "absolute",
                left: pos.x - 32,
                top: pos.y - 10,
                width: 64,
                height: 18,
                borderRadius: 999,
                background: "rgba(0,0,0,0.45)",
                filter: "blur(6px)",
                transform: "translateZ(4px)",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: pos.x - 55,
                top: pos.y - 55,
                width: 110,
                height: 110,
                borderRadius: 999,
                border: `2px solid ${COLORS.gold400}`,
                transform: `translateZ(8px) scale(${0.3 + pingT * 1.1})`,
                opacity: (1 - pingT) * 0.5,
              }}
            />
            {/* truck — hovering billboard */}
            <div
              style={{
                position: "absolute",
                left: pos.x - 31,
                top: pos.y - 118 + bob,
                transform: `translateZ(58px) ${billboard} rotateY(${truckDir}deg)`,
                width: 62,
                height: 62,
                borderRadius: 19,
                background: "linear-gradient(160deg, rgba(255,233,176,0.14), rgba(168,139,62,0.1))",
                border: "1px solid rgba(196,169,92,0.55)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 0 40px ${COLORS.goldGlow}, 0 18px 40px rgba(0,0,0,0.4)`,
                zIndex: 10,
              }}
            >
              <IconTruck size={34} color={COLORS.gold400} />
            </div>
          </>
        ) : null}

        {/* live tracking chips — billboard */}
        <div
          style={{
            position: "absolute",
            top: 26,
            left: 30,
            display: "flex",
            gap: 12,
            direction: "rtl",
            transform: `translateZ(90px) ${billboard}`,
          }}
        >
          <StatusPill text={arrived ? "DELIVERED ✓" : "SHIPPED · في الطريق"} color={arrived ? COLORS.emerald : COLORS.cyan} />
          <StatusPill text="شحنة #SA-9214" color={COLORS.blue} dot={false} />
        </div>

        {/* progress % — billboard */}
        <div
          style={{
            position: "absolute",
            bottom: 26,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            transform: `translateZ(60px) ${billboard}`,
          }}
        >
          <span
            style={{
              fontSize: 15,
              fontWeight: 900,
              color: "rgba(255,255,255,0.7)",
              fontFamily: "ui-monospace, monospace",
              textShadow: "0 4px 16px rgba(0,0,0,0.7)",
            }}
          >
            {Math.round(t * 100)}% من المسار
          </span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          opacity: arrived ? interpolate(frame, [sec(5.8), sec(6.2)], [0, 1], cl) : 0,
          fontSize: 16,
          fontWeight: 800,
          color: COLORS.emerald,
        }}
      >
        <IconCheckCircle2 size={18} color={COLORS.emerald} />
        وصلت لباب بيتك — جاهزة للتسليم والمعاينة
      </div>
    </AbsoluteFill>
  );
};