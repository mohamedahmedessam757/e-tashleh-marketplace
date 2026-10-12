import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconWallet } from "../components/Icons";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

/** Order complete → 1% flows into personal wallet. */
export const EarnScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 95 } });
  const amount = Math.min(24.5, Math.floor(Math.max(0, frame - sec(2.2)) / 2.2) * 0.5);
  const walletPulse = spring({ frame: frame - sec(4.5), fps, config: { damping: 12, stiffness: 100 } });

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
        gap: 22,
      }}
    >
      <div
        style={{
          width: 520,
          padding: 22,
          borderRadius: 18,
          background: "rgba(26,24,20,0.88)",
          border: "1px solid rgba(255,255,255,0.1)",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 24}px)`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: "rgba(168,139,62,0.12)",
              border: "1px solid rgba(196,169,92,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconWallet size={20} color={COLORS.blue400} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: "#fff" }}>طلب مكتمل من المحال</div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginTop: 3 }}>عمولة المنصة على الطلب</div>
          </div>
        </div>

        <div
          style={{
            height: 8,
            borderRadius: 999,
            background: "rgba(255,255,255,0.08)",
            overflow: "hidden",
            marginBottom: 16,
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${interpolate(frame, [sec(1.5), sec(3.5)], [0, 100], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })}%`,
              background: `linear-gradient(90deg, ${COLORS.blue}, ${COLORS.gold400})`,
            }}
          />
        </div>

        <div style={{ textAlign: "center", fontSize: 13, color: "rgba(255,255,255,0.55)", marginBottom: 8 }}>
          نصيبك من الإحالة
        </div>
        <div
          style={{
            textAlign: "center",
            fontSize: 40,
            fontWeight: 900,
            color: COLORS.gold400,
            fontFamily: "ui-monospace, monospace",
            direction: "ltr",
          }}
        >
          +{amount.toFixed(1)} AED
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "14px 22px",
          borderRadius: 16,
          background: "rgba(168,139,62,0.12)",
          border: "1px solid rgba(168,139,62,0.35)",
          opacity: walletPulse,
          transform: `scale(${0.9 + walletPulse * 0.1})`,
        }}
      >
        <IconWallet size={22} color={COLORS.gold400} />
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>الرصيد الشخصي</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)" }}>أرباح إحالات — لمدة 6 أشهر من التسجيل</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
