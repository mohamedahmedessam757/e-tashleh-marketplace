import React from "react";
import { interpolate, spring } from "remotion";
import { IconCar, IconCheck, IconPackage } from "../../OrderJourney/components/Icons";
import { IconTruck } from "../../OrderGuarantee/components/Icons";
import { COLORS, FONT_STACK } from "../timeline";

/** Spring pop helper (call inside components with frame/fps). */
export const pop = (frame: number, from: number, fps: number, stiffness = 120) =>
  spring({ frame: frame - Math.round(from * 30), fps, config: { damping: 15, stiffness } });

/** Glass card — common wrapper for the bulk-order visual language. */
export const Card: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  glow?: string;
  borderColor?: string;
  from?: number;
  fps?: number;
  frame?: number;
  dy?: number;
}> = ({ children, style, glow, borderColor, from, fps, frame, dy = 16 }) => {
  const p = from != null && fps != null && frame != null ? pop(frame, from, fps) : 1;
  const hidden = p <= 0.001;
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.045)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        border: `1px solid ${borderColor ?? "rgba(255,255,255,0.1)"}`,
        borderRadius: 18,
        boxShadow: glow ? `0 0 46px ${glow}, inset 0 1px 0 rgba(255,255,255,0.06)` : "inset 0 1px 0 rgba(255,255,255,0.06)",
        opacity: hidden ? 0 : Math.min(1, p * 1.4),
        transform: hidden ? "translateY(26px)" : `translateY(${interpolate(p, [0, 1], [dy, 0])}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Part chip — labelled part with an icon, used across the whole journey. */
export const PartChip: React.FC<{ label: string; from?: number; fps?: number; frame?: number; tone?: "gold" | "cyan" | "emerald"; icon?: React.ReactNode }> = ({
  label,
  from,
  fps,
  frame,
  tone = "gold",
  icon,
}) => {
  const p = from != null && fps != null && frame != null ? pop(frame, from, fps) : 1;
  const c = tone === "gold" ? COLORS.gold400 : tone === "cyan" ? COLORS.cyan : COLORS.emerald;
  const hidden = p <= 0.001;
  return (
    <div
      style={{
        opacity: hidden ? 0 : Math.min(1, p * 1.5),
        transform: `translateY(${hidden ? 14 : interpolate(p, [0, 1], [14, 0])}px) scale(${interpolate(p, [0, 1], [0.85, 1])})`,
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        padding: "7px 13px",
        borderRadius: 12,
        background: `${c}14`,
        border: `1px solid ${c}55`,
        fontSize: 13,
        fontWeight: 800,
        color: c,
        direction: "rtl",
        fontFamily: FONT_STACK,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ display: "flex" }}>{icon ?? <IconPackage size={14} />}</span>
      {label}
    </div>
  );
};

/** Merchant workshop card with a progress meter. */
export const MerchantCard: React.FC<{
  name: string;
  city: string;
  part: string;
  progress: number; // 0..1
  sealed: boolean;
  style?: React.CSSProperties;
}> = ({ name, city, part, progress, sealed, style }) => (
  <div
    style={{
      width: 330,
      padding: "18px 18px 16px",
      background: "rgba(255,255,255,0.045)",
      border: `1px solid ${sealed ? `${COLORS.emerald}55` : "rgba(255,255,255,0.1)"}`,
      borderRadius: 18,
      boxShadow: sealed ? `0 0 34px ${COLORS.emerald}33` : "none",
      direction: "rtl",
      ...style,
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
      <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(168,139,62,0.14)", border: "1px solid rgba(168,139,62,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <IconCar size={19} color={COLORS.gold400} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14.5, fontWeight: 900, color: "#fff", whiteSpace: "nowrap" }}>{name}</div>
        <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.4)" }}>{city}</div>
      </div>
      {sealed ? (
        <div style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 999, background: `${COLORS.emerald}1a`, border: `1px solid ${COLORS.emerald}66`, fontSize: 10.5, fontWeight: 900, color: COLORS.emerald }}>
          <IconCheck size={11} strokeWidth={3} />
          جاهزة
        </div>
      ) : (
        <div style={{ fontSize: 10.5, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace" }}>{Math.round(progress * 100)}%</div>
      )}
    </div>
    <div style={{ fontSize: 12.5, fontWeight: 800, color: "rgba(255,255,255,0.65)", marginBottom: 9 }}>{part}</div>
    <div style={{ height: 6, borderRadius: 6, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
      <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 6, background: sealed ? COLORS.emerald400 : `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`, boxShadow: sealed ? `0 0 12px ${COLORS.emerald}88` : `0 0 10px ${COLORS.goldGlow}` }} />
    </div>
  </div>
);

/** The consolidation crate — the star prop of the video (closed → open). */
export const Crate: React.FC<{ scale?: number; open?: number; glow?: string }> = ({ scale = 1, open = 0, glow = `${COLORS.goldGlow}` }) => (
  <div style={{ position: "relative", width: 300 * scale, height: 210 * scale, transformStyle: "preserve-3d" }}>
    {/* lid */}
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 300 * scale,
        height: 54 * scale,
        borderRadius: 10,
        background: "linear-gradient(180deg, rgba(196,169,92,0.32), rgba(168,139,62,0.16))",
        border: "1px solid rgba(196,169,92,0.6)",
        transformOrigin: "50% 0%",
        transform: `rotateX(${-open * 105}deg) translateY(${-open * 8}px)`,
        boxShadow: `0 6px 26px rgba(0,0,0,0.5), 0 0 30px ${glow}`,
      }}
    />
    {/* body */}
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 54 * scale,
        width: 300 * scale,
        height: 156 * scale,
        borderRadius: 12,
        background: "linear-gradient(180deg, rgba(255,255,255,0.08), rgba(0,0,0,0.35))",
        border: "1px solid rgba(196,169,92,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: `inset 0 0 40px rgba(0,0,0,0.5), 0 24px 60px rgba(0,0,0,0.5), 0 0 44px ${glow}`,
      }}
    >
      <IconTruck size={44 * scale} color={COLORS.gold400} />
    </div>
    {/* straps */}
    <div style={{ position: "absolute", left: 70 * scale, top: 40 * scale, width: 8 * scale, height: 178 * scale, borderRadius: 6, background: "rgba(196,169,92,0.4)" }} />
    <div style={{ position: "absolute", right: 70 * scale, top: 40 * scale, width: 8 * scale, height: 178 * scale, borderRadius: 6, background: "rgba(196,169,92,0.4)" }} />
  </div>
);

/** Waybill document — بوليصة الشحن المجمعة. */
export const Waybill: React.FC<{ from?: number; fps?: number; frame?: number; batch?: string; pieces?: number; style?: React.CSSProperties }> = ({
  from,
  fps,
  frame,
  batch = "SA-9214",
  pieces = 3,
  style,
}) => {
  const p = from != null && fps != null && frame != null ? pop(frame, from, fps, 150) : 1;
  const hidden = p <= 0.001;
  return (
    <div
      style={{
        width: 300,
        padding: "16px 18px",
        background: "linear-gradient(180deg, #F5EFDC, #EAE2C8)",
        borderRadius: 12,
        color: "#1A1814",
        boxShadow: `0 26px 60px rgba(0,0,0,0.55), 0 0 40px ${COLORS.goldGlow}`,
        transform: hidden ? "translateY(24px) rotate(2deg)" : `translateY(${interpolate(p, [0, 1], [24, 0])}px) rotate(${interpolate(p, [0, 1], [4, 0])}deg)`,
        opacity: hidden ? 0 : Math.min(1, p * 1.5),
        direction: "rtl",
        ...style,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 900 }}>بوليصة شحن مجمعة</div>
        <div style={{ fontSize: 10, fontWeight: 900, fontFamily: "ui-monospace, monospace", background: "#1A1814", color: "#F5EFDC", padding: "3px 8px", borderRadius: 6 }}>{batch}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 800, color: "#5c4f2a", marginBottom: 10 }}>
        <IconPackage size={13} />
        {pieces} قطع — شحنة واحدة
      </div>
      {/* barcode */}
      <div style={{ display: "flex", gap: 2, alignItems: "flex-end", height: 34, direction: "ltr" }}>
        {Array.from({ length: 34 }, (_, i) => {
          const s = Math.abs(Math.sin(i * 12.9898 + batch.length * 7.7) * 43758.5453);
          const r = s - Math.floor(s);
          return <div key={i} style={{ width: r > 0.7 ? 3 : 1.5, height: 22 + r * 12, background: "#1A1814", opacity: 0.85 }} />;
        })}
      </div>
    </div>
  );
};

/** Section kicker reused across scenes (Arabic, brand-gold). */
export const PhaseKicker: React.FC<{ text: string; opacity?: number }> = ({ text, opacity = 1 }) => (
  <div
    style={{
      opacity,
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      padding: "7px 14px",
      borderRadius: 999,
      background: "rgba(196,169,92,0.08)",
      border: "1px solid rgba(196,169,92,0.35)",
      fontSize: 12,
      fontWeight: 900,
      color: COLORS.cyan,
      letterSpacing: "0.14em",
      fontFamily: FONT_STACK,
    }}
  >
    {text}
  </div>
);