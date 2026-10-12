import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCrown, IconShield, IconStar, IconTrophy, IconZap } from "../components/Icons";
import { GoldLiquidBar, RateHero, TierChip } from "../components/RateHero";
import { COLORS, FONT_STACK, HEIGHT, TIERS, WIDTH, climbTierIndex, sec } from "../timeline";

const ICONS = { zap: IconZap, star: IconStar, crown: IconCrown, shield: IconShield, trophy: IconTrophy } as const;

/** Viral core — % climbs 2→6 while tier chips orbit. */
export const ClimbScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tierIdx = climbTierIndex(frame);
  const tier = TIERS[tierIdx];
  const progress = ((tierIdx + Math.min(1, (frame % sec(2)) / sec(2))) / 4) * 100;

  // Orbit positions for chips
  const orbitR = 280;
  const orbitSpin = frame * 0.35;

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      {/* Orbiting tier chips */}
      {TIERS.map((t, i) => {
        const unlocked = i <= tierIdx;
        const angle = ((i / TIERS.length) * 360 + orbitSpin) * (Math.PI / 180);
        const x = Math.cos(angle) * orbitR;
        const y = Math.sin(angle) * orbitR * 0.55;
        const local = spring({
          frame: frame - sec(0.3 + i * 0.35),
          fps,
          config: { damping: 12, stiffness: 110 },
        });
        return (
          <div
            key={t.id}
            style={{
              position: "absolute",
              left: "50%",
              top: "48%",
              marginLeft: -50,
              marginTop: -36,
              opacity: local * (unlocked ? 1 : 0.25),
              transform: `translate(${x}px, ${y}px) scale(${interpolate(local, [0, 1], [0.6, unlocked && i === tierIdx ? 1.12 : 1])})`,
              zIndex: unlocked && i === tierIdx ? 15 : 5,
            }}
          >
            <TierChip tier={t} active={unlocked && i === tierIdx} />
          </div>
        );
      })}

      {/* Center rate */}
      <div style={{ zIndex: 20, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
        <RateHero
          key={tier.profit}
          percent={tier.profit}
          size={200}
          tierLabel={tier.label}
          subtitle="كاش باك من عمولة المنصة"
        />
        <div style={{ width: 360 }}>
          <GoldLiquidBar progress={progress} />
          <div
            style={{
              marginTop: 10,
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11,
              fontWeight: 800,
              color: "rgba(255,255,255,0.35)",
            }}
          >
            <span>أساسي</span>
            <span style={{ color: COLORS.gold400 }}>شريك 6%</span>
          </div>
        </div>
      </div>

      {/* Unlock flash label */}
      <div
        style={{
          position: "absolute",
          bottom: 140,
          opacity: spring({ frame: frame - tierIdx * sec(2) - sec(0.2), fps, config: { damping: 14, stiffness: 120 } }),
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 18px",
          borderRadius: 999,
          background: `${tier.accent}22`,
          border: `1px solid ${tier.accent}66`,
          fontSize: 14,
          fontWeight: 800,
          color: "#fff",
        }}
      >
        {React.createElement(ICONS[tier.icon], { size: 16, color: tier.accent })}
        تم فتح {tier.label} · {tier.profit}%
      </div>
    </AbsoluteFill>
  );
};
