import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconPackage, IconShield } from "../components/Icons";
import { GlassPanel, Kicker } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Double trust — two rotating seal badges: 24h customer protection + 3-month part warranty. */
const Seal: React.FC<{
  icon: React.ReactNode;
  title: string;
  sub: string;
  accent: string;
  label: string;
  delay: number;
  frame: number;
  fps: number;
}> = ({ icon, title, sub, accent, label, delay, frame, fps }) => {
  const pop = spring({ frame: frame - delay, fps, config: { damping: 13, stiffness: 120 } });
  const spin = frame * 0.9;
  return (
    <GlassPanel
      style={{
        width: 430,
        padding: 30,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 16,
        borderColor: `${accent}55`,
        opacity: pop,
        transform: `scale(${interpolate(pop, [0, 1], [0.7, 1])})`,
        boxShadow: `0 0 60px ${accent}22`,
      }}
    >
      <div style={{ position: "relative", width: 120, height: 120 }}>
        <div
          style={{
            position: "absolute",
            inset: -12,
            borderRadius: 999,
            border: `2px dashed ${accent}66`,
            transform: `rotate(${spin}deg)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 999,
            background: "linear-gradient(to top right, #000, rgba(255,255,255,0.06))",
            border: `1px solid ${accent}88`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 0 44px ${accent}44`,
          }}
        >
          {icon}
        </div>
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 24, fontWeight: 900, color: "#fff" }}>{title}</div>
        <div style={{ fontSize: 14, fontWeight: 800, color: accent, marginTop: 6 }}>{sub}</div>
        <div style={{ fontSize: 11, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em", marginTop: 10 }}>{label}</div>
      </div>
    </GlassPanel>
  );
};

export const WarrantyCardScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 30,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <Kicker text="ثقة مزدوجة" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: interpolate(frame, [6, 20], [0, 1], cl),
          fontSize: 42,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
        }}
      >
        حتى بعد تحرير الضمان… <span style={{ color: COLORS.emerald }}>الحماية مكمّلة</span>
      </div>

      <div style={{ display: "flex", gap: 60, alignItems: "center", marginTop: 8 }}>
        <Seal
          icon={<IconShield size={52} color={COLORS.emerald} />}
          title="حماية العميل"
          sub="24 ساعة بعد التسليم"
          label="إرجاع · نزاع · استرداد"
          accent={COLORS.emerald}
          delay={sec(0.5)}
          frame={frame}
          fps={fps}
        />
        <Seal
          icon={<IconPackage size={52} color={COLORS.gold400} />}
          title="ضمان القطعة"
          sub="3 أشهر مع التاجر"
          label="استبدال · صيانة"
          accent={COLORS.gold400}
          delay={sec(1.0)}
          frame={frame}
          fps={fps}
        />
      </div>
    </AbsoluteFill>
  );
};