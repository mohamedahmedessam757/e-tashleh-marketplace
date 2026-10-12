import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconPackage } from "../../OrderGuarantee/components/Icons";
import { GlassPanel, Kicker, StatusPill } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Hook — order card drops in with 2.5D tilt + giant kinetic title. */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame: frame - 4, fps, config: { damping: 11, stiffness: 160 } });
  const cardIn = spring({ frame: frame - sec(0.9), fps, config: { damping: 14, stiffness: 110 } });
  const subIn = interpolate(frame, [30, 44], [0, 1], cl);
  const titleScale = interpolate(slam, [0, 1], [2.1, 1]);
  const ringR = interpolate(frame, [8, 40], [0, 1], cl);
  const tilt = Math.sin(frame / 26) * 3;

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
      }}
    >
      <Kicker text="E-TASHLEH · رحلة الطلب" opacity={interpolate(frame, [10, 22], [0, 1], cl)} />

      {/* order card — 2.5D drop with tilt */}
      <div
        style={{
          opacity: cardIn,
          transform: `perspective(1000px) translateY(${interpolate(cardIn, [0, 1], [-90, 0])}px) rotateX(${interpolate(cardIn, [0, 1], [24, 0]) + tilt}deg) scale(${interpolate(cardIn, [0, 1], [0.8, 1])})`,
          transformStyle: "preserve-3d",
        }}
      >
        <GlassPanel
          goldBorder
          style={{
            width: 560,
            padding: 24,
            display: "flex",
            alignItems: "center",
            gap: 16,
            boxShadow: `0 30px 80px rgba(0,0,0,0.5), 0 0 60px ${COLORS.goldGlow}`,
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 18,
              background: "rgba(168,139,62,0.14)",
              border: "1px solid rgba(168,139,62,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconPackage size={30} color={COLORS.gold400} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: "rgba(255,255,255,0.4)", letterSpacing: "0.1em" }}>طلب #4821</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: "#fff" }}>صدام أمامي</div>
          </div>
          <StatusPill text="جاري تجميع العروض" color={COLORS.blue} opacity={interpolate(frame, [sec(1.6), sec(2.0)], [0, 1], cl)} />
        </GlassPanel>
      </div>

      {/* giant kinetic title */}
      <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            position: "absolute",
            width: 560,
            height: 560,
            borderRadius: 999,
            border: "2px solid rgba(168,139,62,0.5)",
            transform: `scale(${0.4 + ringR * 1.2})`,
            opacity: (1 - ringR) * 0.8,
          }}
        />
        <div
          style={{
            fontSize: 110,
            fontWeight: 900,
            letterSpacing: "-0.02em",
            transform: `scale(${titleScale})`,
            background: "linear-gradient(180deg, #fff 30%, #C4A95C 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            filter: `drop-shadow(0 20px 60px rgba(0,0,0,0.6))`,
          }}
        >
          رحلة طلبك
        </div>
      </div>

      <div
        style={{
          opacity: subIn,
          transform: `translateY(${interpolate(subIn, [0, 1], [18, 0])}px)`,
          fontSize: 22,
          color: "rgba(255,255,255,0.6)",
          textAlign: "center",
          lineHeight: 1.6,
        }}
      >
        من أول ضغطة زر… لين باب بيتك — كل خطوة واضحة وقدامك
      </div>
    </AbsoluteFill>
  );
};