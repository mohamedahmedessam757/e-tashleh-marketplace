import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconClock, IconShield, IconStore, IconUser, IconWallet } from "../components/Icons";
import { GlassPanel, TimeUnit } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

/** Split — العميل محمي (emerald, right) vs التاجر رصيد معلق (amber, left). */
export const SplitProtectScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const left = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 105 } });
  const right = spring({ frame: frame - sec(0.6), fps, config: { damping: 15, stiffness: 105 } });
  const divider = interpolate(frame, [0, sec(0.9)], [0.1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "row",
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      {/* Customer — protected */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
          padding: 56,
          background: "linear-gradient(180deg, rgba(16,185,129,0.09), transparent 70%)",
          opacity: right,
          transform: `translateX(${interpolate(right, [0, 1], [40, 0])}px)`,
          borderLeft: "1px solid rgba(16,185,129,0.15)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: COLORS.emerald, fontWeight: 900, fontSize: 17 }}>
          <IconUser size={19} color={COLORS.emerald} />
          العميل
        </div>
        <GlassPanel emeraldBorder style={{ width: "100%", maxWidth: 500, padding: 26 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 18,
                background: "rgba(16,185,129,0.12)",
                border: "1px solid rgba(16,185,129,0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconShield size={28} color={COLORS.emerald} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em" }}>حماية الضمان النشطة</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#fff" }}>طلبك محمي بالكامل</div>
            </div>
          </div>
          <div style={{ marginTop: 18, fontSize: 14, color: "rgba(255,255,255,0.55)", lineHeight: 1.6 }}>
            نافذة 24 ساعة مفتوحة — تقدر ترجّع أو تفتح نزاع قبل ما الفلوس تتحرّر.
          </div>
          <div
            style={{
              marginTop: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              padding: "11px 14px",
              borderRadius: 12,
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.3)",
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 900, color: COLORS.emerald }}>النافذة</span>
            <TimeUnit value="24" label="ساعة" size={22} />
            <span style={{ fontSize: 16, color: "rgba(255,255,255,0.2)", fontWeight: 900 }}>:</span>
            <TimeUnit value="00" label="دقيقة" size={22} />
            <span style={{ fontSize: 16, color: "rgba(255,255,255,0.2)", fontWeight: 900 }}>:</span>
            <TimeUnit value={String(59 - Math.floor((frame * 2) % 60)).padStart(2, "0")} label="ثانية" size={22} accent />
          </div>
        </GlassPanel>
      </div>

      {/* Divider */}
      <div
        style={{
          width: 3,
          background: `linear-gradient(180deg, transparent, ${COLORS.gold}aa, transparent)`,
          transform: `scaleY(${divider})`,
          boxShadow: `0 0 18px ${COLORS.goldGlow}`,
        }}
      />

      {/* Merchant — pending */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
          padding: 56,
          background: "linear-gradient(180deg, rgba(251,191,36,0.09), transparent 70%)",
          opacity: left,
          transform: `translateX(${interpolate(left, [0, 1], [-40, 0])}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: COLORS.amber, fontWeight: 900, fontSize: 17 }}>
          <IconStore size={19} color={COLORS.amber} />
          التاجر
        </div>
        <GlassPanel
          style={{
            width: "100%",
            maxWidth: 500,
            padding: 26,
            border: "1px solid rgba(251,191,36,0.35)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 18,
                background: "rgba(251,191,36,0.12)",
                border: "1px solid rgba(251,191,36,0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconWallet size={28} color={COLORS.amber} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em" }}>الرصيد المعلق عند المنصة</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#fff" }}>1,850 AED</div>
            </div>
          </div>
          <div
            style={{
              marginTop: 18,
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 14,
              fontWeight: 800,
              color: COLORS.amber,
              padding: "11px 14px",
              borderRadius: 12,
              background: "rgba(251,191,36,0.08)",
              border: "1px solid rgba(251,191,36,0.3)",
            }}
          >
            <IconClock size={17} color={COLORS.amber} />
            السحب مقفول لحين انتهاء نافذة الضمان
          </div>
        </GlassPanel>
      </div>
    </AbsoluteFill>
  );
};