import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconLock, IconPackage, IconShield, IconWallet } from "../../OrderGuarantee/components/Icons";
import { GlassPanel, Kicker, StatusPill } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Pay & Prepare — secure payment → escrow chip → merchant starts preparation (progress ring). */
export const PayScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const payIn = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 110 } });
  const coinT = interpolate(frame, [sec(1.2), sec(2.0)], [0, 1], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const coinVisible = frame >= sec(1.2) && frame <= sec(2.3);
  const held = spring({ frame: frame - sec(2.0), fps, config: { damping: 12, stiffness: 120 } });
  const prepIn = spring({ frame: frame - sec(2.7), fps, config: { damping: 14, stiffness: 105 } });
  const prepPct = Math.min(100, Math.max(0, interpolate(frame, [sec(3.2), sec(6.6)], [0, 100], cl)));
  const done = frame >= sec(6.6);
  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 26,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <Kicker text="المرحلة 2 — الدفع والتجهيز" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: payIn,
          fontSize: 42,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
        }}
      >
        دفع آمن… والتاجر <span style={{ color: COLORS.emerald }}>يبدأ تجهيز طلبك</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 70, position: "relative", marginTop: 6 }}>
        {/* payment card */}
        <GlassPanel
          emeraldBorder
          style={{
            width: 430,
            padding: 24,
            opacity: payIn,
            transform: `translateY(${interpolate(payIn, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: "rgba(34,197,94,0.12)",
                border: "1px solid rgba(34,197,94,0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconWallet size={24} color={COLORS.emerald} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em" }}>دفعك</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#fff" }}>1,850 AED · آمن 100%</div>
            </div>
          </div>
          <div
            style={{
              marginTop: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "10px 14px",
              borderRadius: 12,
              background: "rgba(34,197,94,0.1)",
              border: "1px solid rgba(34,197,94,0.3)",
              fontSize: 12,
              fontWeight: 800,
              color: COLORS.emerald,
            }}
          >
            <IconShield size={14} color={COLORS.emerald} />
            محجوزة عند المنصة لحين ما توصلك وتتأكد
          </div>
        </GlassPanel>

        {/* platform escrow mini-chip */}
        <GlassPanel
          goldBorder
          style={{
            width: 300,
            padding: 20,
            opacity: held,
            transform: `scale(${interpolate(held, [0, 1], [0.85, 1])})`,
            boxShadow: held ? `0 0 50px ${COLORS.goldGlow}` : undefined,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
          }}
        >
          <IconLock size={24} color={COLORS.gold400} />
          <div style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>خزنة المنصة</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>
            1,850 AED
          </div>
          <StatusPill text="HELD" color={COLORS.amber} />
        </GlassPanel>

        {/* coin */}
        {coinVisible ? (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: `translate(calc(-50% + ${interpolate(coinT, [0, 1], [330, -220])}px), calc(-50% + ${-Math.sin(coinT * Math.PI) * 80}px)) scale(${interpolate(coinT, [0, 0.9, 1], [0.8, 1.1, 0.7])})`,
              width: 40,
              height: 40,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 30%, #ffe9b0, ${COLORS.gold400})`,
              boxShadow: `0 0 28px ${COLORS.goldGlow}`,
              zIndex: 20,
              opacity: interpolate(coinT, [0, 0.1, 0.9, 1], [0, 1, 1, 0], cl),
            }}
          />
        ) : null}
      </div>

      {/* merchant preparation ring */}
      <GlassPanel
        style={{
          width: 560,
          padding: "20px 26px",
          display: "flex",
          alignItems: "center",
          gap: 20,
          opacity: prepIn,
          transform: `translateY(${interpolate(prepIn, [0, 1], [24, 0])}px)`,
          borderColor: done ? "rgba(34,197,94,0.45)" : undefined,
        }}
      >
        <div style={{ position: "relative", width: 124, height: 124 }}>
          <svg width={124} height={124} style={{ transform: "rotate(-90deg)" }}>
            <circle cx={62} cy={62} r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={10} />
            <circle
              cx={62}
              cy={62}
              r={R}
              fill="none"
              stroke={done ? COLORS.emerald : COLORS.gold400}
              strokeWidth={10}
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - prepPct / 100)}
              style={{ filter: `drop-shadow(0 0 8px ${done ? "rgba(34,197,94,0.6)" : COLORS.goldGlow})` }}
            />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {done ? (
              <IconCheckCircle2 size={40} color={COLORS.emerald} />
            ) : (
              <IconPackage size={38} color={COLORS.gold400} />
            )}
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em" }}>التاجر</div>
          <div style={{ fontSize: 21, fontWeight: 900, color: "#fff" }}>
            {done ? "جهّز طلبك — وبانتظار الفحص" : "يجهّز طلبك الآن…"}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
            <StatusPill text="PREPARATION" color={COLORS.amber} opacity={done ? 0 : 1} />
            <StatusPill text="PREPARED ✓" color={COLORS.emerald} opacity={done ? 1 : 0} />
            <span style={{ fontSize: 13, fontWeight: 900, color: done ? COLORS.emerald : COLORS.gold400, fontFamily: "ui-monospace, monospace" }}>
              {Math.round(prepPct)}%
            </span>
          </div>
        </div>
      </GlassPanel>
    </AbsoluteFill>
  );
};