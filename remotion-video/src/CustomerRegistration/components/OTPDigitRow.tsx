import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_STACK } from "../timeline";

/** OTP digits with drop-bounce — matches OtpDigitInputs look */
export const OTPDigitRow: React.FC<{ digits: string; activeIndex?: number }> = ({ digits, activeIndex = -1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chars = digits.padEnd(6, " ").split("").slice(0, 6);

  return (
    <div style={{ display: "flex", gap: 10, justifyContent: "center", direction: "ltr", fontFamily: FONT_STACK }}>
      {chars.map((char, i) => {
        const filled = char.trim().length > 0;
        const active = i === activeIndex;
        const drop = filled
          ? spring({ frame: Math.max(0, frame - i * 5), fps, config: { damping: 10, stiffness: 180, mass: 0.45 } })
          : 0;
        const y = filled ? interpolate(drop, [0, 1], [-28, 0]) : 0;
        const scale = filled ? interpolate(drop, [0, 1], [0.6, 1]) : active ? 1.05 : 1;

        return (
          <div
            key={i}
            style={{
              width: 48,
              height: 56,
              borderRadius: 12,
              background: "rgba(255,255,255,0.05)",
              border: `2px solid ${active ? COLORS.gold : filled ? COLORS.gold400 : "rgba(255,255,255,0.1)"}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 24,
              fontWeight: 700,
              color: COLORS.gold400,
              fontFamily: "monospace",
              transform: `translateY(${y}px) scale(${scale})`,
              boxShadow: active || filled ? `0 0 18px ${COLORS.goldGlow}` : "none",
            }}
          >
            {char.trim()}
          </div>
        );
      })}
    </div>
  );
};

export const OTPCountdown: React.FC<{ seconds: number; label?: string }> = ({ seconds, label = "صلاحية الرمز" }) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return (
    <div style={{ textAlign: "center", marginTop: 16, fontSize: 14, color: "rgba(255,255,255,0.4)", fontFamily: "monospace", direction: "rtl" }}>
      {label}: {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
    </div>
  );
};
