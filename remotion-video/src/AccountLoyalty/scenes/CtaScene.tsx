import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCrown, IconDownload } from "../components/Icons";
import { RateHero } from "../components/RateHero";
import { GlassPanel } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

/** Final slam — 6% + withdraw CTA. */
export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 12, stiffness: 100 } });
  const btn = spring({ frame: frame - sec(1.4), fps, config: { damping: 11, stiffness: 120 } });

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
        gap: 22,
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [18, 0])}px)`,
      }}
    >
      <RateHero percent={6} size={180} tierLabel="الهدف" subtitle="اسحب مكافآتك وارتَقِ نحو الشريك" />

      <div style={{ display: "flex", gap: 14, marginTop: 8, opacity: btn, transform: `scale(${interpolate(btn, [0, 1], [0.88, 1])})` }}>
        <GlassPanel goldBorder style={{ padding: "14px 22px", display: "flex", alignItems: "center", gap: 10 }}>
          <IconDownload size={18} color={COLORS.gold} />
          <span style={{ fontSize: 15, fontWeight: 800 }}>سحب المبالغ والمكافآت</span>
        </GlassPanel>
        <GlassPanel
          style={{
            padding: "14px 22px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(168,139,62,0.22)",
            border: `1px solid ${COLORS.gold}`,
          }}
        >
          <IconCrown size={18} color={COLORS.gold400} />
          <span style={{ fontSize: 15, fontWeight: 800 }}>ابدأ التسلق</span>
        </GlassPanel>
      </div>

      <div style={{ marginTop: 10, fontSize: 18, fontWeight: 700, color: COLORS.gold400, letterSpacing: "0.04em" }}>
        e-tashleh.net
      </div>
    </AbsoluteFill>
  );
};
