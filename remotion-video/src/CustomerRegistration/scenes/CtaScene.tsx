import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { GoldButton } from "../components/Shared";
import { GoldGlowOrb } from "../fx/glassPanel";
import { COLORS, FONT_STACK, sec } from "../timeline";

const URL = "e-tashleh.net";

/** Cinematic CTA with typed URL + pulsing button */
export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hero = spring({ frame, fps, config: { damping: 13, stiffness: 90 } });
  const urlChars = Math.min(URL.length, Math.floor(Math.max(0, frame - sec(0.8)) / 2));
  const urlText = URL.slice(0, urlChars);
  const btnOp = interpolate(frame, [sec(1.6), sec(2.2)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pulse = Math.sin(frame / 7) * 0.5 + 0.5;

  return (
    <AbsoluteFill
      style={{
        background: COLORS.shell,
        justifyContent: "center",
        alignItems: "center",
        gap: 18,
        overflow: "hidden",
      }}
    >
      <GoldGlowOrb x="50%" y="20%" size={600} />

      <div
        style={{
          width: 130,
          height: 130,
          borderRadius: 28,
          background: "#050504",
          border: "1px solid rgba(168,139,62,0.45)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: `0 0 ${50 + pulse * 30}px rgba(168,139,62,0.3)`,
          transform: `scale(${0.88 + hero * 0.12}) rotateY(${interpolate(frame, [0, sec(4)], [8, -4], { extrapolateRight: "clamp" })}deg)`,
          overflow: "hidden",
        }}
      >
        <Img src={staticFile("logo-full.webp")} style={{ width: 108, height: 108, objectFit: "contain" }} />
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          direction: "rtl",
          opacity: hero,
          textAlign: "center",
          maxWidth: 1500,
          padding: "0 48px",
        }}
      >
        <div
          style={{
            fontSize: 40,
            fontWeight: 800,
            color: "#fff",
            fontFamily: FONT_STACK,
            textShadow: "0 8px 40px rgba(0,0,0,0.5)",
            lineHeight: 1.35,
          }}
        >
          نبحث، نطابق، ونوصلها لبابك.
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: COLORS.gold400,
            fontFamily: FONT_STACK,
            lineHeight: 1.4,
          }}
        >
          من تشاليح الإمارات للسعودية وفلوسك بأمان
        </div>
      </div>

      <div
        style={{
          fontSize: 26,
          fontWeight: 700,
          color: COLORS.gold400,
          fontFamily: "monospace",
          letterSpacing: "0.06em",
          direction: "ltr",
          minHeight: 34,
        }}
      >
        {urlText}
        <span style={{ opacity: frame % 24 < 12 ? 1 : 0, color: COLORS.gold400 }}>|</span>
      </div>

      <div style={{ opacity: btnOp, transform: `scale(${1 + pulse * 0.03})`, marginTop: 6 }}>
        <GoldButton label="ابدأ طلبك الآن" ready style={{ fontSize: 18, padding: "16px 36px" }} />
      </div>

      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.3)",
          fontFamily: FONT_STACK,
          marginTop: 14,
          opacity: btnOp,
        }}
      >
        Trusted Partner Since 2005
      </div>
    </AbsoluteFill>
  );
};
