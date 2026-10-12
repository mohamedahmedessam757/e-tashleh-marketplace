import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_STACK } from "../timeline";

/** Exact OTPMethodSelection card style */
export const OTPMethodCard: React.FC<{
  type: "whatsapp" | "email";
  title: string;
  subtitle: string;
  selected?: boolean;
  highlight?: boolean;
  delay?: number;
}> = ({ type, title, subtitle, selected = false, highlight = false, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 110 } });
  const pulse = highlight ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;

  const isWa = type === "whatsapp";
  const accent = isWa ? "#22c55e" : COLORS.gold400;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 16,
        borderRadius: 12,
        background: isWa ? "rgba(34,197,94,0.05)" : "rgba(168,139,62,0.05)",
        border: `1px solid ${selected || highlight ? accent : isWa ? "rgba(34,197,94,0.1)" : "rgba(168,139,62,0.1)"}`,
        boxShadow: highlight ? `0 0 ${18 + pulse * 18}px ${isWa ? "rgba(34,197,94,0.35)" : COLORS.goldGlow}` : "none",
        transform: `translateY(${(1 - enter) * 24}px) scale(${highlight ? 1.02 + pulse * 0.02 : 0.98 + enter * 0.02})`,
        opacity: enter,
        marginBottom: 12,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: `${accent}1a`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: accent,
            transform: highlight ? `scale(${1 + pulse * 0.12})` : "scale(1)",
          }}
        >
          {isWa ? (
            <svg viewBox="0 0 24 24" width={20} height={20} fill="currentColor">
              <path d="M12 2C6.5 2 2 6.5 2 12c0 1.8.5 3.5 1.3 5L2 22l5.2-1.4c1.4.8 3 1.2 4.8 1.2 5.5 0 10-4.5 10-10S17.5 2 12 2zm0 18c-1.5 0-2.9-.4-4.1-1.1l-.3-.2-3.1.8.8-3-.2-.3C4.4 14.9 4 13.5 4 12c0-4.4 3.6-8 8-8s8 3.6 8 8-3.6 8-8 8z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2}>
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 6 9-6" />
            </svg>
          )}
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>{title}</div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>{subtitle}</div>
        </div>
      </div>
      <div
        style={{
          width: 20,
          height: 20,
          borderRadius: "50%",
          border: `2px solid ${selected ? accent : "rgba(255,255,255,0.1)"}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {selected ? <div style={{ width: 10, height: 10, borderRadius: "50%", background: accent }} /> : null}
      </div>
    </div>
  );
};
