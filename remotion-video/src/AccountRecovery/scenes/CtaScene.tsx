import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { IconShieldCheck } from "../components/Icons";
import { PopMark } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 100 } });
  const url = "e-tashleh.net";
  // Button pops in first (spring + glow), THEN the URL types inside it.
  const btnPop = spring({ frame: Math.max(0, frame - sec(1.0)), fps, config: { damping: 11, stiffness: 130 } });
  const btnGlow = Math.sin(frame / 9) * 0.5 + 0.5;
  const chars = Math.min(url.length, Math.floor(Math.max(0, frame - sec(1.6)) / 3.2));

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        justifyContent: "center",
        alignItems: "center",
        background: `radial-gradient(circle at 50% 38%, rgba(168,139,62,0.22) 0%, ${COLORS.shell} 58%)`,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <div
        style={{
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [28, 0])}px) scale(${0.92 + enter * 0.08})`,
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 72,
            height: 72,
            margin: "0 auto 16px",
            borderRadius: 20,
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.12)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Img
            src={staticFile("logo.webp")}
            style={{
              width: 44,
              height: 44,
              objectFit: "contain",
              filter: "brightness(0) invert(1)",
              scale: 1.252,
            }}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 6 }}>
          <PopMark frame={frame} at={sec(0.9)}>
            <IconShieldCheck size={34} color={COLORS.gold400} />
          </PopMark>
        </div>
        <div style={{ fontSize: 30, fontWeight: 800, color: "#fff", marginTop: 12 }}>ثلاث طرق… حساب واحد محمي</div>
        <div style={{ fontSize: 15, color: "rgba(255,255,255,0.55)", marginTop: 10 }}>
          عميل أو تاجر — نفس مسار الاسترجاع
        </div>
        <div
          style={{
            marginTop: 26,
            display: "inline-flex",
            padding: "14px 26px",
            borderRadius: 14,
            background: `linear-gradient(90deg, ${COLORS.gold600}, ${COLORS.gold400})`,
            color: "#000",
            fontWeight: 800,
            fontSize: 18,
            fontFamily: "ui-monospace, monospace",
            direction: "ltr",
            boxShadow: `0 10px ${36 + btnGlow * 22}px rgba(168,139,62,${0.45 + btnGlow * 0.3})`,
            minWidth: 210,
            justifyContent: "center",
            opacity: btnPop,
            transform: `scale(${0.55 + btnPop * 0.45}) translateY(${(1 - btnPop) * 18}px)`,
            minHeight: 51,
            alignItems: "center",
          }}
        >
          {url.slice(0, chars)}
          <span style={{ opacity: chars < url.length && chars > 0 ? 1 : 0, fontWeight: 400 }}>|</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
