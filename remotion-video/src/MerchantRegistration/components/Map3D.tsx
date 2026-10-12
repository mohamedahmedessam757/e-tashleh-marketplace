import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconMapPin, IconStore } from "./PlatformIcons";
import { COLORS, FONT_STACK, sec } from "../timeline";

type Bldg = { x: number; z: number; w: number; d: number; h: number; hue: number };

/** City footprint on XZ plane (units ≈ px before scale). */
const CITY: Bldg[] = [
  { x: -140, z: -80, w: 42, d: 36, h: 70, hue: 0 },
  { x: -70, z: -100, w: 50, d: 40, h: 110, hue: 1 },
  { x: 10, z: -70, w: 36, d: 32, h: 55, hue: 0 },
  { x: 70, z: -95, w: 48, d: 42, h: 130, hue: 2 },
  { x: 140, z: -60, w: 40, d: 34, h: 80, hue: 1 },
  { x: -150, z: 0, w: 38, d: 38, h: 60, hue: 1 },
  { x: -80, z: 20, w: 44, d: 36, h: 90, hue: 0 },
  { x: 0, z: 10, w: 52, d: 44, h: 120, hue: 2 },
  { x: 80, z: 30, w: 36, d: 32, h: 65, hue: 1 },
  { x: 145, z: 5, w: 42, d: 38, h: 95, hue: 0 },
  { x: -130, z: 90, w: 40, d: 34, h: 75, hue: 2 },
  { x: -50, z: 105, w: 46, d: 40, h: 100, hue: 0 },
  { x: 30, z: 85, w: 38, d: 36, h: 70, hue: 1 },
  { x: 100, z: 110, w: 50, d: 42, h: 140, hue: 2 },
  { x: 160, z: 80, w: 34, d: 30, h: 58, hue: 0 },
];

const FACE = [
  { front: "#2c2822", side: "#221f1a", top: "#3a342c" },
  { front: "#322e27", side: "#26221c", top: "#423b32" },
  { front: "#38322a", side: "#2a261f", top: "#4a4238" },
];

const ExtrudedBuilding: React.FC<{ b: Bldg; rise: number }> = ({ b, rise }) => {
  const h = b.h * rise;
  const { front, side, top } = FACE[b.hue];

  return (
    <div
      style={{
        position: "absolute",
        left: `calc(50% + ${b.x}px)`,
        top: `calc(50% + ${b.z}px)`,
        width: b.w,
        height: b.d,
        transformStyle: "preserve-3d",
        transform: `translate(-50%, -50%) translateZ(0)`,
      }}
    >
      {/* Top */}
      <div
        style={{
          position: "absolute",
          width: b.w,
          height: b.d,
          background: top,
          border: "1px solid rgba(255,255,255,0.08)",
          transform: `translateZ(${h}px)`,
          boxShadow: "inset 0 0 20px rgba(196,169,92,0.08)",
        }}
      />
      {/* Front */}
      <div
        style={{
          position: "absolute",
          width: b.w,
          height: h,
          background: `linear-gradient(180deg, ${front} 0%, #1a1714 100%)`,
          border: "1px solid rgba(255,255,255,0.06)",
          transformOrigin: "top",
          transform: `rotateX(-90deg) translateY(${-h}px)`,
          backgroundImage: `
            linear-gradient(180deg, ${front} 0%, #1a1714 100%),
            repeating-linear-gradient(90deg, transparent 0 7px, rgba(196,169,92,0.12) 7px 8px),
            repeating-linear-gradient(0deg, transparent 0 9px, rgba(196,169,92,0.1) 9px 10px)
          `,
        }}
      />
      {/* Side */}
      <div
        style={{
          position: "absolute",
          width: b.d,
          height: h,
          background: `linear-gradient(180deg, ${side} 0%, #141210 100%)`,
          border: "1px solid rgba(0,0,0,0.25)",
          transformOrigin: "left",
          transform: `rotateY(90deg) translateX(${-b.d}px) translateY(${-h + b.d}px)`,
          left: b.w,
          top: 0,
        }}
      />
    </div>
  );
};

/**
 * True CSS 3D city (preserve-3d extruded boxes) with orbit dive + pin lock.
 */
export const Map3D: React.FC<{ pinDropAt?: number }> = ({ pinDropAt = sec(3) }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const dive = interpolate(frame, [0, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const orbit = interpolate(frame, [0, sec(7.5)], [-28, -8], { extrapolateRight: "clamp" });
  const tilt = interpolate(dive, [0, 1], [68, 58]);
  const dist = interpolate(dive, [0, 1], [520, 340]);
  const rise = interpolate(dive, [0.1, 0.85], [0.15, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const pinSpring = spring({
    frame: Math.max(0, frame - pinDropAt),
    fps,
    config: { damping: 10, stiffness: 150, mass: 0.4 },
  });
  const pinned = frame >= pinDropAt;
  const pinY = pinned ? interpolate(pinSpring, [0, 1], [-100, 0]) : -120;
  const pinOp = pinned ? pinSpring : 0;
  const lockOp = interpolate(frame, [pinDropAt + 12, pinDropAt + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring = pinned
    ? interpolate(frame - pinDropAt, [6, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        borderRadius: 20,
        background: "radial-gradient(ellipse at 50% 20%, #241f18 0%, #0c0b09 70%)",
        border: "1px solid rgba(255,255,255,0.1)",
        boxShadow: "0 28px 70px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)",
        fontFamily: FONT_STACK,
        perspective: 1100,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse 50% 40% at 55% 30%, rgba(232,122,45,0.16), transparent 65%)",
          pointerEvents: "none",
        }}
      />

      {/* 3D world */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "52%",
          width: 1,
          height: 1,
          transformStyle: "preserve-3d",
          transform: `translateZ(${-dist}px) rotateX(${tilt}deg) rotateZ(${orbit}deg)`,
        }}
      >
        {/* Ground */}
        <div
          style={{
            position: "absolute",
            width: 520,
            height: 420,
            marginLeft: -260,
            marginTop: -210,
            background: `
              linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px),
              linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
              #171410
            `,
            backgroundSize: "32px 32px, 32px 32px, auto",
            transform: "translateZ(0)",
            borderRadius: 12,
            boxShadow: "0 0 80px rgba(0,0,0,0.6)",
          }}
        />

        {/* Roads */}
        <div
          style={{
            position: "absolute",
            width: 460,
            height: 22,
            marginLeft: -230,
            marginTop: -11,
            background: "rgba(255,255,255,0.06)",
            borderTop: "1px dashed rgba(196,169,92,0.28)",
            borderBottom: "1px dashed rgba(196,169,92,0.28)",
            transform: "translateZ(1px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 22,
            height: 360,
            marginLeft: -11,
            marginTop: -180,
            background: "rgba(255,255,255,0.06)",
            borderLeft: "1px dashed rgba(196,169,92,0.22)",
            borderRight: "1px dashed rgba(196,169,92,0.22)",
            transform: "translateZ(1px)",
          }}
        />

        {CITY.map((b, i) => (
          <ExtrudedBuilding key={i} b={b} rise={rise} />
        ))}

        {/* Target pad at origin */}
        <div
          style={{
            position: "absolute",
            width: 36,
            height: 36,
            marginLeft: -18,
            marginTop: -18,
            borderRadius: "50%",
            background: "rgba(232,122,45,0.3)",
            border: "2px solid rgba(232,122,45,0.55)",
            transform: `translateZ(2px) scale(${0.5 + pinOp * 0.5})`,
            opacity: pinOp,
            boxShadow: "0 0 24px rgba(232,122,45,0.4)",
          }}
        />
      </div>

      {/* Screen-space pin */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "46%",
          transform: `translate(-50%, calc(-100% + ${pinY}px))`,
          opacity: pinOp,
          zIndex: 6,
          filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.5))",
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: "50% 50% 50% 0",
            transform: "rotate(-45deg)",
            background: "linear-gradient(145deg, #fb923c, #c2410c)",
            border: "2px solid rgba(255,255,255,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ transform: "rotate(45deg)" }}>
            <IconStore size={20} color="#fff" />
          </div>
        </div>
      </div>

      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 90 + i * 50,
            height: 90 + i * 50,
            marginLeft: -(45 + i * 25),
            marginTop: -(45 + i * 25),
            borderRadius: "50%",
            border: "1.5px solid rgba(74,222,128,0.4)",
            opacity: interpolate(ring, [0, 0.25, 1], [0, 0.5 - i * 0.12, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            transform: `scale(${interpolate(ring, [0, 1], [0.35, 1.5 + i * 0.15])})`,
            pointerEvents: "none",
          }}
        />
      ))}

      <div
        style={{
          position: "absolute",
          top: 14,
          right: 14,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "7px 12px",
          borderRadius: 999,
          background: "rgba(0,0,0,0.5)",
          border: "1px solid rgba(255,255,255,0.1)",
          backdropFilter: "blur(10px)",
          fontSize: 11,
          fontWeight: 600,
          color: "rgba(255,255,255,0.8)",
          direction: "rtl",
        }}
      >
        <IconMapPin size={14} color={COLORS.gold400} />
        الرياض · العليا
      </div>

      {lockOp > 0 ? (
        <div
          style={{
            position: "absolute",
            bottom: 14,
            left: 14,
            right: 14,
            padding: "10px 14px",
            borderRadius: 12,
            background: "rgba(34,197,94,0.12)",
            border: "1px solid rgba(74,222,128,0.4)",
            color: "#4ade80",
            fontSize: 12,
            fontWeight: 600,
            direction: "rtl",
            display: "flex",
            alignItems: "center",
            gap: 8,
            opacity: lockOp,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 10px #4ade80" }} />
          تم التقاط إحداثيات الموقع: 24.7136, 46.6753
        </div>
      ) : null}
    </div>
  );
};
