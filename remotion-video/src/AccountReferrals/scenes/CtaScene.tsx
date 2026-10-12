import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { IconShare2, IconStore, IconUser } from "../components/Icons";
import { LocalClick, PopMark } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 100 } });
  const url = "e-tashleh.net";
  // Button pops first, THEN the URL types inside it, cursor clicks it at the end.
  const btnPop = spring({ frame: Math.max(0, frame - sec(1.0)), fps, config: { damping: 11, stiffness: 130 } });
  const btnGlow = Math.sin(frame / 9) * 0.5 + 0.5;
  const chars = Math.min(url.length, Math.floor(Math.max(0, frame - sec(1.6)) / 3.2));
  const clickAt = sec(6.2);
  const icons = [0, 1, 2];

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: "-30%",
          background: "radial-gradient(circle at 50% 45%, rgba(168,139,62,0.2) 0%, transparent 55%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          textAlign: "center",
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px) scale(${0.92 + enter * 0.08})`,
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            margin: "0 auto 14px",
            borderRadius: 18,
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.12)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Img
            src={staticFile("logo.webp")}
            style={{ width: 40, height: 40, objectFit: "contain", filter: "brightness(0) invert(1)" }}
          />
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 16, marginBottom: 14 }}>
          {icons.map((i) => (
            <PopMark key={i} frame={frame} at={sec(0.6) + i * 5}>
              {i === 0 ? <IconUser size={22} color={COLORS.gold400} /> : i === 1 ? <IconShare2 size={22} color={COLORS.blue400} /> : <IconStore size={22} color={COLORS.gold400} />}
            </PopMark>
          ))}
        </div>

        <div style={{ fontSize: 30, fontWeight: 800, color: "#fff" }}>ادعُ صديقك… واربح معًا</div>
        <div style={{ fontSize: 15, color: "rgba(255,255,255,0.55)", marginTop: 10 }}>
          عميل أو تاجر — 1% لمدة 6 أشهر
        </div>

        <LocalClick frame={frame} clickAt={clickAt} fromOffset={{ x: 0, y: 150 }}>
          <div
            style={{
              marginTop: 26,
              display: "inline-flex",
              padding: "14px 26px",
              borderRadius: 14,
              background: `linear-gradient(90deg, ${COLORS.blue}, ${COLORS.gold400})`,
              color: "#000",
              fontWeight: 900,
              fontSize: 18,
              fontFamily: "ui-monospace, monospace",
              direction: "ltr",
              boxShadow: `0 10px ${36 + btnGlow * 20}px rgba(168,139,62,${0.35 + btnGlow * 0.25})`,
              minWidth: 210,
              minHeight: 51,
              justifyContent: "center",
              alignItems: "center",
              opacity: btnPop,
              transform: `scale(${0.55 + btnPop * 0.45}) translateY(${(1 - btnPop) * 18}px)`,
            }}
          >
            {url.slice(0, chars)}
            <span style={{ opacity: chars < url.length && chars > 0 ? 1 : 0, fontWeight: 400 }}>|</span>
          </div>
        </LocalClick>
      </div>
    </AbsoluteFill>
  );
};