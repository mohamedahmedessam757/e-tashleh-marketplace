import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconShare2, IconStar, IconUserPlus } from "../components/Icons";
import { PopMark } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

/** Orbit network hook — CRED-inspired, full-bleed centered. */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 95 } });
  const rot = (frame / 30) * 40;
  const title = interpolate(frame, [sec(1.0), sec(1.8)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const nodes = [
    { a: 0, color: COLORS.gold400 },
    { a: 72, color: COLORS.gold },
    { a: 144, color: COLORS.emerald },
    { a: 216, color: "#E8D8A8" },
    { a: 288, color: COLORS.gold600 },
  ];

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_STACK,
        direction: "rtl",
        gap: 28,
      }}
    >
      <div style={{ position: "relative", width: 280, height: 280, opacity: enter, transform: `scale(${0.85 + enter * 0.15})` }}>
        <div
          style={{
            position: "absolute",
            inset: 40,
            borderRadius: "50%",
            border: "1px dashed rgba(196,169,92,0.4)",
            transform: `rotate(${rot}deg)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 72,
            height: 72,
            marginLeft: -36,
            marginTop: -36,
            borderRadius: 20,
            background: "rgba(168,139,62,0.18)",
            border: "1px solid rgba(196,169,92,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 0 40px rgba(168,139,62,0.4)",
          }}
        >
          <IconShare2 size={32} color={COLORS.blue400} />
        </div>
        {nodes.map((n, i) => {
          const rad = ((n.a + rot) * Math.PI) / 180;
          const r = 110;
          const x = Math.cos(rad) * r;
          const y = Math.sin(rad) * r;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: 36,
                height: 36,
                marginLeft: -18 + x,
                marginTop: -18 + y,
                borderRadius: 999,
                background: "rgba(26,24,20,0.9)",
                border: `2px solid ${n.color}`,
                boxShadow: `0 0 16px ${n.color}55`,
              }}
            />
          );
        })}
      </div>

      <div style={{ textAlign: "center", opacity: title, transform: `translateY(${interpolate(title, [0, 1], [16, 0])}px)` }}>
        <div style={{ display: "flex", gap: 14, justifyContent: "center", alignItems: "center", marginBottom: 12 }}>
          {[
            { icon: <IconShare2 size={18} color={COLORS.blue400} />, at: sec(1.0) },
            { icon: <IconUserPlus size={18} color={COLORS.gold400} />, at: sec(1.25) },
            { icon: <IconStar size={18} color={COLORS.emerald} />, at: sec(1.5) },
          ].map((w, i) => (
            <PopMark key={i} frame={frame} at={w.at}>
              {w.icon}
            </PopMark>
          ))}
        </div>
        <div style={{ display: "flex", gap: 18, justifyContent: "center", alignItems: "baseline" }}>
          {["شارك", "·", "انضم", "·", "اربح"].map((w, i) => {
            const p = spring({ frame: Math.max(0, frame - sec(1.1) - i * 5), fps, config: { damping: 13, stiffness: 150 } });
            return (
              <span
                key={i}
                style={{
                  fontSize: w === "·" ? 26 : 36,
                  fontWeight: 800,
                  color: w === "·" ? COLORS.blue400 : "#fff",
                  opacity: p,
                  display: "inline-block",
                  transform: `scale(${0.6 + p * 0.4}) translateY(${(1 - p) * 14}px)`,
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ fontSize: 16, color: COLORS.blue400, marginTop: 10, fontWeight: 600 }}>
          عميل أو تاجر — نفس برنامج الإحالات
        </div>
      </div>
    </AbsoluteFill>
  );
};
