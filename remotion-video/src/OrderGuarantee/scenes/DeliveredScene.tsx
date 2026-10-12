import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconAlertTriangle, IconRefreshCcw, IconTruck } from "../components/Icons";
import { GlassPanel, Kicker, TimeUnit } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Delivered — big kinetic 24h countdown opens; 8 timer-sec per real sec so the tick reads. */
export const DeliveredScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 110 } });

  const SPEED = 8;
  const remaining = Math.max(0, 24 * 3600 - Math.floor(Math.max(0, frame - sec(1.0)) * SPEED));
  const h = Math.floor(remaining / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const s = remaining % 60;
  const usedPct = (1 - remaining / (24 * 3600)) * 100;

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 30,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <Kicker text="الخطوة 2 — التسليم" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: enter,
          fontSize: 44,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
          display: "flex",
          alignItems: "center",
          gap: 14,
        }}
      >
        <IconTruck size={38} color={COLORS.cyan} />
        تم التسليم — نافذة الحماية مفتوحة
      </div>

      {/* giant kinetic countdown */}
      <div style={{ display: "flex", alignItems: "center", gap: 26, marginTop: 6 }}>
        <TimeUnit value={String(h).padStart(2, "0")} label="ساعة" size={92} />
        <span style={{ fontSize: 52, color: "rgba(255,255,255,0.18)", fontWeight: 900 }}>:</span>
        <TimeUnit value={String(m).padStart(2, "0")} label="دقيقة" size={92} />
        <span style={{ fontSize: 52, color: "rgba(255,255,255,0.18)", fontWeight: 900 }}>:</span>
        <TimeUnit value={String(s).padStart(2, "0")} label="ثانية" size={92} accent />
      </div>

      {/* window consumption — shimmer sweep + glowing edge dot keep it alive */}
      <div style={{ width: 760, opacity: interpolate(frame, [sec(1.2), sec(1.8)], [0, 1], cl) }}>
        <div
          style={{
            position: "relative",
            height: 10,
            borderRadius: 10,
            background: "rgba(255,255,255,0.08)",
            overflow: "hidden",
            boxShadow: `0 0 ${14 + Math.sin(frame / 6) * 6}px rgba(34,211,238,${0.22 + Math.sin(frame / 6) * 0.08})`,
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: `${usedPct}%`,
              borderRadius: 10,
              background: `linear-gradient(270deg, ${COLORS.cyan}, ${COLORS.amber})`,
              boxShadow: "0 0 14px rgba(34,211,238,0.45)",
            }}
          />
          {/* glowing edge dot riding the consumed boundary */}
          <div
            style={{
              position: "absolute",
              top: "50%",
              right: `calc(${usedPct}% - 6px)`,
              transform: "translateY(-50%)",
              width: 12,
              height: 12,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 30%, #fff, ${COLORS.cyan})`,
              boxShadow: `0 0 ${12 + Math.sin(frame / 5) * 6}px rgba(34,211,238,0.8)`,
            }}
          />
          {/* shimmer sweep — constant visible motion across the bar */}
          <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                width: 90,
                left: `${((frame * 2.2) % 130) - 15}%`,
                transform: "translateX(-50%)",
                background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)",
              }}
            />
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 9 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: "rgba(255,255,255,0.45)" }}>لديك 24 ساعة من وصول القطعة لطلب الإرجاع أو فتح نزاع</span>
          <span style={{ fontSize: 12, fontWeight: 900, color: COLORS.cyan, fontFamily: "ui-monospace, monospace" }}>{usedPct.toFixed(1)}%</span>
        </div>
      </div>

      {/* actions */}
      <div style={{ display: "flex", gap: 16, opacity: interpolate(frame, [sec(2.0), sec(2.6)], [0, 1], cl) }}>
        <GlassPanel
          style={{
            padding: "15px 26px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(34,211,238,0.14)",
            border: "1px solid rgba(34,211,238,0.5)",
            color: COLORS.cyan,
            fontWeight: 800,
            fontSize: 16,
          }}
        >
          <IconRefreshCcw size={17} color={COLORS.cyan} />
          طلب إرجاع
        </GlassPanel>
        <GlassPanel
          style={{
            padding: "15px 26px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(248,113,113,0.12)",
            border: "1px solid rgba(248,113,113,0.45)",
            color: COLORS.red,
            fontWeight: 800,
            fontSize: 16,
          }}
        >
          <IconAlertTriangle size={17} color={COLORS.red} />
          فتح نزاع
        </GlassPanel>
      </div>
    </AbsoluteFill>
  );
};