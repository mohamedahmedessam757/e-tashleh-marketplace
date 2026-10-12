import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconShieldCheck, IconStore, IconUser } from "../components/Icons";
import { GlassPanel, Kicker } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** CTA — two trust chips (buy side / sell side) + domain, with a slow camera pull-back. */
export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - 2, fps, config: { damping: 14, stiffness: 100 } });
  const chips = spring({ frame: frame - sec(1.2), fps, config: { damping: 13, stiffness: 115 } });
  const domain = interpolate(frame, [sec(2.0), sec(2.6)], [0, 1], cl);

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
      <Kicker text="E-TASHLEH" opacity={interpolate(frame, [4, 14], [0, 1], cl)} />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.85, 1])})`,
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: 28,
            background: "rgba(16,185,129,0.12)",
            border: "1px solid rgba(16,185,129,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 20px 60px rgba(16,185,129,0.25)",
          }}
        >
          <IconShieldCheck size={46} color={COLORS.emerald} />
        </div>
      </div>

      <div
        style={{
          opacity: enter,
          fontSize: 64,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
          textAlign: "center",
          textShadow: "0 18px 60px rgba(0,0,0,0.55)",
        }}
      >
        اطلب وأنت مطمّن · <span style={{ color: COLORS.gold400 }}>بِع وأنت مطمّن</span>
      </div>

      <div style={{ fontSize: 17, color: "rgba(255,255,255,0.55)", opacity: enter, textAlign: "center", lineHeight: 1.6 }}>
        فلوس محجوزة عند المنصة · 24 ساعة حماية للعميل · تحرير الضمان للتاجر · وضمان القطعة مكمّل
      </div>

      <div
        style={{
          display: "flex",
          gap: 16,
          marginTop: 8,
          opacity: chips,
          transform: `translateY(${interpolate(chips, [0, 1], [16, 0])}px)`,
        }}
      >
        <GlassPanel emeraldBorder style={{ padding: "15px 24px", display: "flex", alignItems: "center", gap: 10 }}>
          <IconUser size={18} color={COLORS.emerald} />
          <span style={{ fontSize: 16, fontWeight: 800 }}>حماية العميل</span>
        </GlassPanel>
        <GlassPanel goldBorder style={{ padding: "15px 24px", display: "flex", alignItems: "center", gap: 10 }}>
          <IconStore size={18} color={COLORS.gold400} />
          <span style={{ fontSize: 16, fontWeight: 800 }}>تحرير للتاجر</span>
        </GlassPanel>
      </div>

      <div
        style={{
          marginTop: 10,
          opacity: domain,
          transform: `scale(${interpolate(domain, [0, 1], [0.8, 1])})`,
          fontSize: 24,
          fontWeight: 900,
          color: COLORS.gold400,
          letterSpacing: "0.06em",
          fontFamily: "ui-monospace, monospace",
          direction: "ltr",
          textShadow: `0 0 30px ${COLORS.goldGlow}`,
        }}
      >
        e-tashleh.net
      </div>
    </AbsoluteFill>
  );
};