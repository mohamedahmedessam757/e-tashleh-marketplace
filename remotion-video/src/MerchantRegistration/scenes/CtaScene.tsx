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
import { IconStore } from "../components/PlatformIcons";
import { GoldButton } from "../components/Shared";
import { GoldGlowOrb } from "../fx/glassPanel";
import { COLORS, FONT_STACK, sec } from "../timeline";

const URL = "e-tashleh.net";

export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hero = spring({ frame, fps, config: { damping: 13, stiffness: 90 } });
  const urlChars = Math.min(URL.length, Math.floor(Math.max(0, frame - sec(0.7)) / 2));
  const btnOp = interpolate(frame, [sec(1.5), sec(2.1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pulse = Math.sin(frame / 7) * 0.5 + 0.5;

  return (
    <AbsoluteFill
      style={{
        background: COLORS.shell,
        justifyContent: "center",
        alignItems: "center",
        gap: 14,
        overflow: "hidden",
      }}
    >
      <GoldGlowOrb x="50%" y="18%" size={560} color="rgba(232,122,45,0.14)" />

      <div
        style={{
          position: "relative",
          transform: `scale(${0.88 + hero * 0.12})`,
        }}
      >
        <div
          style={{
            width: 120,
            height: 120,
            borderRadius: 26,
            background: "#050504",
            border: "1px solid rgba(232,122,45,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 0 ${40 + pulse * 28}px rgba(232,122,45,0.28)`,
            overflow: "hidden",
          }}
        >
          <Img src={staticFile("logo-full.webp")} style={{ width: 100, height: 100, objectFit: "contain" }} />
        </div>
        <div
          style={{
            position: "absolute",
            right: -10,
            bottom: -6,
            width: 40,
            height: 40,
            borderRadius: 12,
            background: "linear-gradient(135deg, rgba(232,122,45,0.95), rgba(200,100,35,0.9))",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid rgba(255,255,255,0.2)",
            boxShadow: "0 8px 20px rgba(232,122,45,0.4)",
          }}
        >
          <IconStore size={20} color="#fff" />
        </div>
      </div>

      <div
        style={{
          fontSize: 28,
          fontWeight: 800,
          color: "#fff",
          fontFamily: FONT_STACK,
          direction: "rtl",
          opacity: hero,
        }}
      >
        متجرك على إي تشليح — ابدأ اليوم
      </div>

      <div
        style={{
          fontSize: 24,
          fontWeight: 700,
          color: COLORS.gold400,
          fontFamily: "monospace",
          direction: "ltr",
          minHeight: 32,
        }}
      >
        {URL.slice(0, urlChars)}
        <span style={{ opacity: frame % 24 < 12 ? 1 : 0 }}>|</span>
      </div>

      <div style={{ opacity: btnOp, transform: `scale(${1 + pulse * 0.03})`, marginTop: 4 }}>
        <GoldButton
          label="سجّل كتاجر"
          ready
          style={{
            fontSize: 17,
            padding: "15px 34px",
            background: "linear-gradient(135deg, rgba(232,122,45,0.95), rgba(200,100,35,0.9))",
            boxShadow: `0 8px 28px rgba(232,122,45,${0.25 + pulse * 0.2})`,
          }}
        />
      </div>

      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.3)",
          fontFamily: FONT_STACK,
          marginTop: 10,
          opacity: btnOp,
        }}
      >
        Trusted Partner Since 2005
      </div>
    </AbsoluteFill>
  );
};
