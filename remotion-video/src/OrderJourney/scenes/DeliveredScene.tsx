import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconPackage, IconShield } from "../../OrderGuarantee/components/Icons";
import { IconStar } from "../components/Icons";
import { GlassPanel, Kicker, StatusPill } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Delivered — check slam, rate prompt, warranty kicks in, order completes. */
export const DeliveredScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame: frame - 2, fps, config: { damping: 11, stiffness: 150 } });
  const cardsIn = spring({ frame: frame - sec(1.4), fps, config: { damping: 14, stiffness: 105 } });
  const starPop = (i: number) => spring({ frame: frame - sec(1.9 + i * 0.18), fps, config: { damping: 12, stiffness: 160 } });
  const completeIn = interpolate(frame, [sec(3.0), sec(3.6)], [0, 1], cl);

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
      <Kicker text="المرحلة 5 — التسليم والإغلاق" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />

      {/* slam check */}
      <div
        style={{
          transform: `scale(${interpolate(slam, [0, 1], [1.9, 1])})`,
          opacity: slam,
          width: 130,
          height: 130,
          borderRadius: 999,
          background: "rgba(34,197,94,0.12)",
          border: "2px solid rgba(34,197,94,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 0 90px rgba(34,197,94,0.35)",
        }}
      >
        <IconCheckCircle2 size={64} color={COLORS.emerald} />
      </div>

      <div
        style={{
          opacity: slam,
          fontSize: 48,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
          transform: `translateY(${interpolate(slam, [0, 1], [10, 0])}px)`,
        }}
      >
        وصلت! <span style={{ color: COLORS.emerald }}>طلبك اكتمل</span>
      </div>

      {/* rate + warranty cards */}
      <div style={{ display: "flex", gap: 50, alignItems: "center", marginTop: 6 }}>
        <GlassPanel
          emeraldBorder
          style={{
            width: 430,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            opacity: cardsIn,
            transform: `translateY(${interpolate(cardsIn, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>قيم تجربتك — رأيك يهمنا</div>
          <div style={{ display: "flex", gap: 10 }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  transform: `scale(${interpolate(starPop(i), [0, 1], [0, 1.25])})`,
                  opacity: starPop(i),
                }}
              >
                <IconStar size={30} color={COLORS.amber} />
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.4)", letterSpacing: "0.1em" }}>
            تقييمك يساعد باقي العملاء
          </div>
        </GlassPanel>

        <GlassPanel
          goldBorder
          style={{
            width: 430,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            opacity: cardsIn,
            transform: `translateY(${interpolate(cardsIn, [0, 1], [26, 0])}px)`,
          }}
        >
          <div
            style={{
              width: 62,
              height: 62,
              borderRadius: 999,
              background: "rgba(168,139,62,0.14)",
              border: "1px solid rgba(168,139,62,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 0 40px ${COLORS.goldGlow}`,
            }}
          >
            <IconShield size={30} color={COLORS.gold400} />
          </div>
          <div style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>مهلة الإرجاع والنزاع — 24 ساعة</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.45)", display: "flex", alignItems: "center", gap: 8 }}>
            <IconPackage size={14} color="rgba(255,255,255,0.4)" />
            ضمان القطعة نفسها حسب عرض التاجر
          </div>
        </GlassPanel>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 4 }}>
        <StatusPill text="DELIVERED ✓" color={COLORS.cyan} opacity={interpolate(frame, [sec(0.6), sec(1.0)], [0, 1], cl)} />
        <StatusPill text="RETURN_WINDOW_24H" color={COLORS.gold400} opacity={interpolate(frame, [sec(2.2), sec(2.6)], [0, 1], cl)} />
        <StatusPill text="COMPLETED ✓" color={COLORS.emerald} opacity={completeIn} />
      </div>
    </AbsoluteFill>
  );
};