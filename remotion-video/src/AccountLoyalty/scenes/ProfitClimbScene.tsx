import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconStar, IconTrophy, IconWallet } from "../components/Icons";
import { GlassPanel } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

/** Wallet earnings log — ORDER_PROFIT row with rate context. */
export const ProfitClimbScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 100 } });
  const row = spring({ frame: frame - sec(0.9), fps, config: { damping: 12, stiffness: 115 } });
  const amount = Math.min(18.6, Math.floor(Math.max(0, frame - sec(1.6)) / 1.8) * 0.6);
  const balance = 229.9 + amount;
  // Row shimmer sweep while the amount counts up
  const shimmer = interpolate(frame, [sec(1.4), sec(3.4)], [-30, 130], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // Coin: pops when the amount completes, flies into the balance card
  const coinFrom = sec(3.5);
  const coinTo = sec(4.2);
  const ct = interpolate(frame, [coinFrom, coinTo], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const coinX = interpolate(ct, [0, 1], [-25, -13]);
  const coinY = interpolate(ct, [0, 0.5, 1], [-32, 55, 137]);
  const coinRot = interpolate(ct, [0, 1], [0, 320]);
  const coinScale = interpolate(ct, [0, 0.3, 1], [0.3, 1.15, 0.9]);
  const flying = frame >= coinFrom && frame <= coinTo + 4;
  const vanish = interpolate(frame, [coinTo, coinTo + 4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const balancePulse = spring({ frame: frame - coinTo, fps, config: { damping: 11, stiffness: 150 } });
  const amountPop = spring({ frame: frame - sec(3.5), fps, config: { damping: 10, stiffness: 170 } });

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_STACK,
        direction: "rtl",
        gap: 20,
        padding: 48,
        opacity: enter,
      }}
    >
      <div style={{ width: "100%", maxWidth: 1200, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>سجل الارباح والطلبات</div>
        <div
          style={{
            padding: "8px 14px",
            borderRadius: 12,
            background: "rgba(168,139,62,0.15)",
            border: "1px solid rgba(168,139,62,0.35)",
            fontSize: 14,
            fontWeight: 900,
            color: COLORS.gold400,
            fontFamily: "ui-monospace, monospace",
          }}
        >
          × 3%
        </div>
      </div>

      <GlassPanel style={{ width: "100%", maxWidth: 1200, overflow: "hidden" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.4fr 0.8fr 0.8fr 0.9fr 1fr",
            padding: "14px 20px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            background: COLORS.panel,
            fontSize: 10,
            fontWeight: 900,
            color: "rgba(255,255,255,0.3)",
            letterSpacing: "0.08em",
            textAlign: "center",
          }}
        >
          <span>رقم الطلب / التفاصيل</span>
          <span>التاريخ</span>
          <span>المبلغ</span>
          <span>حالة الدفع</span>
          <span>نوع العملية</span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.4fr 0.8fr 0.8fr 0.9fr 1fr",
            padding: "18px 20px",
            alignItems: "center",
            textAlign: "center",
            opacity: row,
            transform: `translateY(${interpolate(row, [0, 1], [24, 0])}px)`,
            background: "linear-gradient(90deg, rgba(168,139,62,0.14), transparent)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* shimmer sweep across the active row */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(105deg, transparent 40%, rgba(255,233,176,0.14) 50%, transparent 60%)`,
              transform: `translateX(${shimmer}%)`,
              pointerEvents: "none",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <span style={{ fontFamily: "ui-monospace, monospace", fontWeight: 800, color: COLORS.gold400 }}>#12847</span>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>ربح ولاء من الطلب</span>
          </div>
          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", fontFamily: "ui-monospace, monospace" }}>اليوم</span>
          <span
            style={{
              fontSize: 18,
              fontWeight: 900,
              color: COLORS.emerald,
              textShadow: amountPop > 0.3 ? `0 0 ${amountPop * 18}px rgba(52,211,153,0.6)` : "none",
              transform: `scale(${1 + amountPop * 0.14})`,
              display: "inline-block",
            }}
          >
            +{amount.toFixed(1)} AED
          </span>
          <span
            style={{
              justifySelf: "center",
              padding: "4px 10px",
              borderRadius: 6,
              fontSize: 9,
              fontWeight: 900,
              border: "1px solid rgba(52,211,153,0.3)",
              color: COLORS.emerald,
              background: "rgba(52,211,153,0.1)",
            }}
          >
            SUCCESS
          </span>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, color: COLORS.gold }}>
            <IconStar size={14} color={COLORS.gold} />
            <span style={{ fontSize: 11, fontWeight: 900 }}>ORDER_PROFIT</span>
          </div>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.4fr 0.8fr 0.8fr 0.9fr 1fr",
            padding: "14px 20px",
            opacity: 0.4,
            textAlign: "center",
            borderTop: "1px solid rgba(255,255,255,0.04)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <IconTrophy size={12} color={COLORS.amber} />
            <span style={{ fontSize: 12, fontWeight: 700 }}>LOYALTY_BONUS</span>
          </div>
          <span style={{ fontSize: 11 }}>أمس</span>
          <span style={{ fontSize: 14, fontWeight: 800, color: COLORS.emerald }}>+12.0</span>
          <span style={{ fontSize: 10 }}>SUCCESS</span>
          <span style={{ fontSize: 10 }}>مكافأة</span>
        </div>
      </GlassPanel>

      {/* flying loyalty coin → balance card */}
      {flying ? (
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0, pointerEvents: "none", zIndex: 60 }}>
          <div
            style={{
              position: "absolute",
              transform: `translate(${coinX}px, ${coinY}px) rotate(${coinRot}deg) scale(${coinScale * vanish})`,
              width: 38,
              height: 38,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 30%, #ffe9b0, ${COLORS.gold400} 60%, ${COLORS.gold})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
              fontWeight: 900,
              color: "#000",
              boxShadow: "0 12px 30px rgba(196,169,92,0.5), 0 0 22px rgba(196,169,92,0.35)",
            }}
          >
            3%
          </div>
        </div>
      ) : null}

      <GlassPanel
        goldBorder
        style={{
          padding: "16px 28px",
          display: "flex",
          alignItems: "center",
          gap: 14,
          transform: `scale(${1 + balancePulse * 0.06})`,
          boxShadow: balancePulse > 0.2 ? `0 0 ${balancePulse * 40}px ${COLORS.goldGlow}` : undefined,
        }}
      >
        <IconWallet size={26} color={COLORS.gold} />
        <div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>الرصيد المتاح</div>
          <div style={{ fontSize: 30, fontWeight: 900, textShadow: balancePulse > 0.3 ? `0 0 ${balancePulse * 22}px rgba(196,169,92,0.6)` : "none" }}>
            {balance.toFixed(2)} AED
          </div>
        </div>
      </GlassPanel>
    </AbsoluteFill>
  );
};
