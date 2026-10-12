import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCrown, IconShield, IconStar, IconTrophy, IconZap } from "../components/Icons";
import { RateHero } from "../components/RateHero";
import { COLORS, FONT_STACK, HEIGHT, TIERS, WIDTH, sec } from "../timeline";

const ICONS = { zap: IconZap, star: IconStar, crown: IconCrown, shield: IconShield, trophy: IconTrophy } as const;

/** LoyaltyPage 5-card fidelity — arc around locked 6% hero. */
export const OrbitHubScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const header = spring({ frame, fps, config: { damping: 14, stiffness: 95 } });
  // Hero dodges upward as soon as the card fan starts rising (no overlap)
  const heroLift = spring({ frame: frame - sec(0.3), fps, config: { damping: 13, stiffness: 90 } });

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
        gap: 28,
        padding: "40px 48px",
      }}
    >
      <div
        style={{
          opacity: header,
          display: "flex",
          alignItems: "center",
          gap: 14,
          alignSelf: "flex-start",
          maxWidth: 1600,
          width: "100%",
        }}
      >
        <div
          style={{
            padding: 12,
            borderRadius: 16,
            background: "rgba(168,139,62,0.12)",
            border: "1px solid rgba(168,139,62,0.25)",
          }}
        >
          <IconTrophy size={28} color={COLORS.gold} />
        </div>
        <div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#fff" }}>مركز الولاء والمكافآت 2026</div>
          <div style={{ fontSize: 14, color: "rgba(255,255,255,0.4)", marginTop: 4, maxWidth: 720 }}>
            نظام الولاء المتطور: شارك المنصة أرباحها واحصل على مكافآت حصرية تصل إلى 6% من عمولة المنصة عند اكتمال طلباتك.
          </div>
        </div>
      </div>

      <div style={{ position: "relative", width: "100%", maxWidth: 1600, height: 520 }}>
        {/* Center 6% — lifts UP out of the cards' way the moment the golden fan appears */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: `${interpolate(heroLift, [0, 1], [42, 15])}%`,
            transform: `translate(-50%, -50%) scale(${interpolate(heroLift, [0, 1], [1, 0.88])})`,
            zIndex: 10,
          }}
        >
          <RateHero percent={6} size={160} tierLabel="شريك" subtitle="أعلى نسبة ربح" />
        </div>

        {/* Fan of real LoyaltyPage cards */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap: 14,
            paddingBottom: 20,
            perspective: 1000,
          }}
        >
          {TIERS.map((tier, i) => {
            const local = spring({
              frame: frame - sec(0.4 + i * 0.22),
              fps,
              config: { damping: 13, stiffness: 100 },
            });
            const mid = 2;
            const yaw = (i - mid) * 9;
            const Icon = ICONS[tier.icon];
            const isPartner = tier.id === "PARTNER";

            return (
              <div
                key={tier.id}
                style={{
                  flex: 1,
                  maxWidth: 240,
                  minHeight: 250,
                  padding: 22,
                  borderRadius: 24,
                  background: `linear-gradient(160deg, ${tier.accent}33 0%, transparent 70%)`,
                  border: `1px solid ${tier.accent}55`,
                  backdropFilter: "blur(16px)",
                  opacity: local,
                  transform: `translateY(${interpolate(local, [0, 1], [70, isPartner ? -18 : 0])}px) rotateY(${yaw}deg) scale(${interpolate(local, [0, 1], [0.85, 1])})`,
                  boxShadow: isPartner ? `0 0 40px ${COLORS.emerald}33` : undefined,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
                  <div
                    style={{
                      padding: 8,
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    <Icon size={18} color={tier.accent} />
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.2)", letterSpacing: "0.12em" }}>
                    STEP {i + 1}
                  </span>
                </div>
                <div style={{ fontSize: 18, fontWeight: 900, color: "#fff", textTransform: "uppercase", letterSpacing: "-0.03em" }}>
                  {tier.label}
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginTop: 14 }}>
                  <span style={{ fontSize: 34, fontWeight: 900, color: isPartner ? COLORS.gold400 : "#fff" }}>{tier.profit}%</span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.35)" }}>ربح</span>
                </div>
                <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column", gap: 8 }}>
                  {["دعم فني مخصص", "كاش باك حقيقي"].map((b) => (
                    <div key={b} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.55)" }}>
                      <div style={{ width: 4, height: 4, borderRadius: 999, background: COLORS.emerald }} />
                      {b}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
