import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AppShell, PageTitle, Panel } from "../components";
import { ROAD_D, ROAD_LENGTH, sampleRoad, ZIG_D } from "../pathMath";
import { COLORS } from "../timeline";

const zigLabels = ["Payment", "Preparation", "Inspection", "Shipping", "Delivery"];
const zigNodes = [
  { x: 70, y: 200 },
  { x: 220, y: 55 },
  { x: 370, y: 200 },
  { x: 670, y: 200 },
  { x: 980, y: 190 },
];

export const ShipScene: React.FC = () => {
  const f = useCurrentFrame();
  const zigDraw = interpolate(f, [30, 114], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const morph = interpolate(f, [196, 232], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const showMap = f >= 238;
  const mapIn = interpolate(f, [238, 258], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const roadDraw = interpolate(f, [276, 372], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const driveRaw = interpolate(f, [300, 414], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const car = sampleRoad(driveRaw);
  const delivered = f >= 418;

  return (
    <AppShell>
      <Panel>
        <PageTitle title="Shipment ET-48291" subtitle="Detailed Shipment Journey Tracking" />

        <div
          style={{
            background: "rgba(21,19,16,0.75)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 16,
            padding: "12px 16px 4px",
            marginBottom: 12,
            opacity: showMap ? interpolate(f, [220, 238], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1,
            transform: showMap ? `translateY(${interpolate(f, [220, 238], [0, -14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}px) scale(${interpolate(f, [220, 238], [1, 0.97], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })})` : "translateY(0)",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "rgba(255,255,255,0.45)", marginBottom: 2 }}>
            Order status · checkpoint path
          </div>
          <svg viewBox="0 0 1100 260" width="100%" height={220} preserveAspectRatio="xMidYMid meet">
            <defs>
              <linearGradient id="zigGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#866D2D" />
                <stop offset="55%" stopColor="#C4A95C" />
                <stop offset="100%" stopColor="#F5E6B8" />
              </linearGradient>
              <filter id="zigGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              <filter id="pinSoft" x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.45" />
              </filter>
            </defs>
            <path d={ZIG_D} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="6 9" />
            <path d={ZIG_D} pathLength={1} fill="none" stroke="url(#zigGrad)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={1 - zigDraw} filter="url(#zigGlow)" />
            {zigNodes.map((node, index) => (
              <ZigNode key={zigLabels[index]} x={node.x} y={node.y} label={zigLabels[index]} state={nodeState(f, index)} />
            ))}
          </svg>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            height: interpolate(morph, [0, 1], [0, 52]),
            opacity: morph,
            margin: morph > 0 ? "10px 0 16px" : 0,
            borderRadius: 14,
            background: "linear-gradient(90deg, transparent, rgba(168,139,62,0.14), transparent)",
            border: `1px solid rgba(168,139,62,${0.35 * morph})`,
            boxShadow: `0 0 ${28 * morph}px rgba(168,139,62,0.18)`,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <div style={{ position: "absolute", width: 120, height: 120, borderRadius: "50%", border: "1px dashed rgba(196,169,92,0.35)", transform: `rotate(${f * 3}deg)` }} />
          <MorphLine frame={f} />
          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: COLORS.gold400, position: "relative" }}>
            Live route · door to door
          </span>
          <MorphLine frame={f + 12} />
        </div>

        {showMap ? <Map3D opacity={mapIn} roadDraw={roadDraw} driveRaw={driveRaw} car={car} delivered={delivered} frame={f} /> : null}
      </Panel>
    </AppShell>
  );
};

const nodeState = (frame: number, index: number) => {
  const activeFrame = 46 + index * 19;
  if (frame >= activeFrame + 18) return "done";
  if (frame >= activeFrame) return "on";
  return "off";
};

const ZigNode: React.FC<{ x: number; y: number; label: string; state: "off" | "on" | "done" }> = ({ x, y, label, state }) => {
  const active = state !== "off";
  return (
    <g transform={`translate(${x},${y})`}>
      <ellipse cx="0" cy="14" rx="16" ry="5" fill="rgba(0,0,0,0.35)" opacity={active ? 0.85 : 0.5} />
      <path d="M0 -34 C12 -34 20 -24 20 -14 C20 0 0 18 0 18 C0 18 -20 0 -20 -14 C-20 -24 -12 -34 0 -34Z" fill={state === "off" ? "#2A261F" : state === "on" ? COLORS.gold400 : COLORS.gold} stroke={active ? "#F5E6B8" : "rgba(255,255,255,0.22)"} strokeWidth={1.6} filter="url(#pinSoft)" />
      <circle r="7" cy="-16" fill={state === "off" ? "rgba(255,255,255,0.18)" : state === "on" ? "#1A1814" : COLORS.gold400} />
      <path d="M-5 -17 l4 4 8 -9" fill="none" stroke="#0F0E0C" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" opacity={state === "done" ? 1 : 0} />
      <text y="42" fill={active ? "#fff" : "rgba(255,255,255,0.35)"} fontSize={13} fontWeight={700} textAnchor="middle" fontFamily="IBM Plex Sans Arabic, sans-serif">{label}</text>
    </g>
  );
};

const MorphLine: React.FC<{ frame: number }> = ({ frame }) => (
  <div
    style={{
      width: 56,
      height: 2,
      background: "linear-gradient(90deg, transparent, #C4A95C, transparent)",
      opacity: 0.4 + (Math.sin(frame / 5) * 0.5 + 0.5) * 0.6,
      transform: `scaleX(${0.7 + (Math.sin(frame / 5) * 0.5 + 0.5) * 0.55})`,
    }}
  />
);

const Map3D: React.FC<{
  opacity: number;
  roadDraw: number;
  driveRaw: number;
  car: { x: number; y: number; heading: number };
  delivered: boolean;
  frame: number;
}> = ({ opacity, roadDraw, driveRaw, car, delivered, frame }) => (
  <div style={{ opacity, transform: `translateY(${(1 - opacity) * 20}px) scale(${0.96 + opacity * 0.04})`, pointerEvents: "none" }}>
    <div
      style={{
        position: "relative",
        background: "linear-gradient(180deg, #161410 0%, #0F0E0C 100%)",
        border: "1px solid #2b271d",
        borderRadius: 16,
        padding: "10px 12px 12px",
        overflow: "hidden",
        boxShadow: "0 20px 50px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.05)",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          transform: "perspective(600px) rotateX(50deg) scale(1.35)",
          transformOrigin: "center 70%",
          opacity: 0.7,
          maskImage: "linear-gradient(180deg, transparent, #000 25%, #000 75%, transparent)",
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 70% 50% at 50% 40%, rgba(168,139,62,0.1), transparent 70%)" }} />
      <svg viewBox="0 0 1000 380" width="100%" height={300} preserveAspectRatio="xMidYMid meet" style={{ position: "relative", zIndex: 1 }}>
        <defs>
          <linearGradient id="roadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#866D2D" />
            <stop offset="100%" stopColor="#F5E6B8" />
          </linearGradient>
          <filter id="buildDepth" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="2" dy="6" stdDeviation="4" floodColor="#000" floodOpacity="0.5" />
          </filter>
        </defs>
        <ellipse cx="155" cy="275" rx="70" ry="18" fill="rgba(0,0,0,0.55)" />
        <ellipse cx="500" cy="175" rx="70" ry="18" fill="rgba(0,0,0,0.5)" />
        <ellipse cx="855" cy="255" rx="70" ry="18" fill="rgba(0,0,0,0.55)" />
        <path d={ROAD_D} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={14} strokeLinecap="round" />
        <path d={ROAD_D} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={2} strokeLinecap="round" strokeDasharray="10 14" />
        <path d={ROAD_D} pathLength={1} fill="none" stroke="rgba(168,139,62,0.28)" strokeWidth={18} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - roadDraw} />
        <path d={ROAD_D} pathLength={1} fill="none" stroke="url(#roadGrad)" strokeWidth={3.5} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - roadDraw} filter="drop-shadow(0 0 8px rgba(168,139,62,0.7))" />
        <g opacity={frame >= 260 ? 1 : 0} filter="url(#buildDepth)" transform="translate(95,175)"><Warehouse /></g>
        <g opacity={frame >= 308 ? 1 : 0} filter="url(#buildDepth)" transform="translate(440,70)"><Tower /></g>
        <g opacity={frame >= 333 ? 1 : 0} filter="url(#buildDepth)" transform="translate(790,150)"><House /></g>
        <g opacity={driveRaw > 0.02 ? 1 : 0} transform={`translate(${car.x}, ${car.y}) rotate(${car.heading})`}>
          <ellipse cx="-28" cy="4" rx="26" ry="6" fill={`rgba(196,169,92,${0.25 + (Math.sin(frame / 4) * 0.5 + 0.5) * 0.3})`} />
          <ellipse cx="2" cy="13" rx="20" ry="5" fill="rgba(0,0,0,0.5)" />
          <path d="M-20 2 L-16 -9 L6 -9 L18 -1 L22 4 L20 9 L-18 9 Z" fill="#C4A95C" stroke="#F5E6B8" strokeWidth={1} />
          <path d="M-8 -9 L-2 -18 L8 -18 L14 -9 Z" fill="#E8D8A8" />
          <rect x="-5" y="-16" width="10" height="6" rx="1" fill="#1A1814" opacity="0.55" />
          <ellipse cx="20" cy="1" rx="3" ry="2" fill="#FFF3C4" />
          <rect x="-20" y="1" width="3" height="4" rx="1" fill="#ef4444" opacity="0.9" />
          <circle cx="-10" cy="9" r="4.5" fill="#1A1814" stroke="#9A9488" strokeWidth={1.2} />
          <circle cx="10" cy="9" r="4.5" fill="#1A1814" stroke="#9A9488" strokeWidth={1.2} />
        </g>
      </svg>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 8, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.06)", position: "relative", zIndex: 2 }}>
        <Meta label="Carrier" value="Aramex GCC" />
        <Meta label="Tracking" value="ET-48291-GCC" />
        <Meta label="ETA" value={delivered ? "Delivered" : "Tomorrow 14:00"} />
      </div>
    </div>
    <div style={{ position: "absolute", left: -9999 }}>{ROAD_LENGTH}</div>
  </div>
);

const Meta: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <label style={{ display: "block", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255,255,255,0.35)", marginBottom: 4, fontWeight: 600 }}>{label}</label>
    <strong style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>{value}</strong>
  </div>
);

const Warehouse: React.FC = () => (
  <>
    <path d="M0 48 L0 98 L52 124 L52 74 Z" fill="#3A3226" />
    <path d="M52 74 L52 124 L104 98 L104 48 Z" fill="#241F18" />
    <path d="M0 48 L52 22 L104 48 L52 74 Z" fill="#5A4C34" />
    <path d="M52 22 L104 48 L96 52 L52 30 Z" fill="#6E5C3E" />
    <path d="M12 78 L12 108 L40 122 L40 92 Z" fill="#15120E" />
    <path d="M16 86 L36 96 M16 96 L36 106" stroke="#A88B3E" strokeWidth="1.2" opacity="0.55" />
    <path d="M64 82 L64 92 L84 82 L84 72 Z" fill="#C4A95C" />
    <path d="M64 98 L64 108 L84 98 L84 88 Z" fill="#A88B3E" opacity="0.75" />
    <path d="M52 -6 C62 -6 70 2 70 12 C70 26 52 44 52 44 C52 44 34 26 34 12 C34 2 42 -6 52 -6Z" fill="#C4A95C" />
    <circle cx="52" cy="11" r="6.5" fill="#1A1814" />
    <text x="52" y="148" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize={13} fontWeight={700} fontFamily="IBM Plex Sans Arabic, sans-serif">UAE Hub</text>
  </>
);

const Tower: React.FC = () => (
  <>
    <path d="M20 40 L20 118 L60 138 L60 60 Z" fill="#3A3226" />
    <path d="M60 60 L60 138 L100 118 L100 40 Z" fill="#241F18" />
    <path d="M20 40 L60 20 L100 40 L60 60 Z" fill="#5A4C34" />
    <path d="M60 20 L100 40 L94 43 L60 26 Z" fill="#6E5C3E" />
    <path d="M28 56 L28 66 L48 76 L48 66 Z" fill="#C4A95C" />
    <path d="M28 74 L28 84 L48 94 L48 84 Z" fill="#A88B3E" opacity="0.85" />
    <path d="M28 92 L28 102 L48 112 L48 102 Z" fill="#C4A95C" opacity="0.7" />
    <path d="M72 66 L72 76 L92 66 L92 56 Z" fill="#C4A95C" opacity="0.8" />
    <path d="M72 84 L72 94 L92 84 L92 74 Z" fill="#A88B3E" opacity="0.7" />
    <path d="M72 102 L72 112 L92 102 L92 92 Z" fill="#C4A95C" opacity="0.65" />
    <path d="M36 112 L36 128 L52 136 L52 120 Z" fill="#15120E" />
    <path d="M60 -12 C70 -12 78 -4 78 6 C78 20 60 38 60 38 C60 38 42 20 42 6 C42 -4 50 -12 60 -12Z" fill="#A88B3E" />
    <circle cx="60" cy="5" r="6" fill="#1A1814" />
    <text x="60" y="160" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize={13} fontWeight={700} fontFamily="IBM Plex Sans Arabic, sans-serif">KSA Hub</text>
  </>
);

const House: React.FC = () => (
  <>
    <path d="M28 78 L28 118 L70 140 L70 100 Z" fill="#2F4330" />
    <path d="M70 100 L70 140 L112 118 L112 78 Z" fill="#1C2A1E" />
    <path d="M70 48 L28 78 L70 100 Z" fill="#4A6B4A" />
    <path d="M70 48 L112 78 L70 100 Z" fill="#355239" />
    <path d="M70 48 L112 78 L106 81 L70 54 Z" fill="#5C8260" />
    <path d="M88 58 L88 72 L98 67 L98 53 Z" fill="#243328" />
    <path d="M88 58 L93 55 L103 60 L98 53 Z" fill="#3A5540" />
    <path d="M44 108 L44 128 L60 136 L60 116 Z" fill="#0C120D" />
    <circle cx="56" cy="122" r="2.2" fill="#4ade80" />
    <path d="M34 90 L34 100 L48 107 L48 97 Z" fill="#86efac" opacity="0.5" />
    <path d="M82 92 L82 102 L98 94 L98 84 Z" fill="#86efac" opacity="0.4" />
    <path d="M70 4 C82 4 92 14 92 26 C92 44 70 66 70 66 C70 66 48 44 48 26 C48 14 58 4 70 4Z" fill="#4ade80" />
    <circle cx="70" cy="25" r="7.5" fill="#0F0E0C" />
    <text x="70" y="162" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize={13} fontWeight={700} fontFamily="IBM Plex Sans Arabic, sans-serif">Your door</text>
  </>
);
