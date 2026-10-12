import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCrown, IconStarFilled, IconWallet } from "../components/Icons";
import { GoldLiquidBar } from "../components/RateHero";
import { GlassPanel } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, TIERS, WIDTH, sec } from "../timeline";

/** Real WalletView layout — stats + cashback + Crown progression with liquid gold. Rate chip climbs. */
export const WalletClimbScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 95 } });
  // Bar sweeps the FULL climb: starts at zero, reaches the end, pulses at every tier node
  const barStart = sec(1.0);
  const barEnd = sec(6.5);
  const barFill = interpolate(frame, [barStart, barEnd], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // Node positions evenly distributed across the bar (0% → 100% in equal steps)
  const nodePct = TIERS.map((_, idx) => (idx / (TIERS.length - 1)) * 100);
  const reachedAt = (i: number) => barStart + (nodePct[i] / 100) * (barEnd - barStart);
  let topIdx = 0;
  for (let i = 0; i < TIERS.length; i++) if (frame >= reachedAt(i)) topIdx = i;
  const ratePulse = spring({ frame: frame - sec(1.2), fps, config: { damping: 12, stiffness: 100 } });

  const stats = [
    { label: "الرصيد المتاح", value: "248.50", unit: "AED", color: COLORS.emerald },
    { label: "إجمالي المشتريات", value: "1,840", unit: "AED", color: COLORS.blue },
    { label: "الطلبات المكتملة", value: "12", unit: "طلب", color: "#fff" },
    { label: "المسترد", value: "0", unit: "AED", color: "#fb7185" },
    { label: "نقاط الولاء", value: "186", unit: "نقطة", color: COLORS.gold },
    { label: "المستوى", value: "فضي", unit: "[2 إحالة]", color: COLORS.purple },
  ];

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
        gap: 16,
        padding: "36px 56px",
        opacity: enter,
      }}
    >
      {/* Floating rate watermark */}
      <div
        style={{
          position: "absolute",
          left: 48,
          top: 48,
          opacity: ratePulse * 0.9,
          transform: `scale(${interpolate(ratePulse, [0, 1], [0.8, 1])})`,
          padding: "14px 20px",
          borderRadius: 18,
          background: "rgba(168,139,62,0.12)",
          border: "1px solid rgba(168,139,62,0.4)",
          boxShadow: `0 0 40px ${COLORS.goldGlow}`,
          textAlign: "center",
          zIndex: 30,
        }}
      >
        <div style={{ fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.4)", letterSpacing: "0.12em" }}>نسبة الكاش باك</div>
        <div
          key={TIERS[topIdx].id}
          style={{
            fontSize: 42,
            fontWeight: 900,
            color: COLORS.gold400,
            fontFamily: "ui-monospace, monospace",
            transform: `scale(${interpolate(spring({ frame: frame - reachedAt(topIdx), fps, config: { damping: 12, stiffness: 140 } }), [0, 1], [0.7, 1])})`,
          }}
        >
          {TIERS[topIdx].profit}
          <span style={{ fontSize: 22 }}>%</span>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", maxWidth: 1500 }}>
        <div
          style={{
            padding: 10,
            borderRadius: 14,
            background: "rgba(168,139,62,0.12)",
            border: "1px solid rgba(168,139,62,0.25)",
          }}
        >
          <IconWallet size={24} color={COLORS.gold} />
        </div>
        <div>
          <div style={{ fontSize: 26, fontWeight: 900, color: "#fff" }}>المحفظة المالية</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>إدارة رصيدك المالي، أرباحك، وعمليات السحب والولاء.</div>
        </div>
      </div>

      {/* 6 StatCards — WalletView grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10, width: "100%", maxWidth: 1500 }}>
        {stats.map((s, i) => {
          const local = spring({ frame: frame - sec(0.2 + i * 0.08), fps, config: { damping: 13, stiffness: 120 } });
          return (
            <GlassPanel
              key={s.label}
              style={{
                padding: "14px 12px",
                minHeight: 92,
                opacity: local,
                transform: `translateY(${interpolate(local, [0, 1], [16, 0])}px)`,
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 800, color: "rgba(255,255,255,0.35)", marginBottom: 8 }}>{s.label}</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", marginTop: 2 }}>{s.unit}</div>
            </GlassPanel>
          );
        })}
      </div>

      {/* Cashback row — platform labels */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, width: "100%", maxWidth: 1500 }}>
        <GlassPanel style={{ padding: "16px 18px" }}>
          <div style={{ fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.3)", letterSpacing: "0.08em" }}>كاش باك (قيد الانتظار)</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: COLORS.amber, marginTop: 6 }}>42 AED</div>
        </GlassPanel>
        <GlassPanel style={{ padding: "16px 18px" }}>
          <div style={{ fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.3)", letterSpacing: "0.08em" }}>كاش باك هذا الشهر</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: COLORS.emerald, marginTop: 6 }}>68.40 AED</div>
        </GlassPanel>
        <GlassPanel goldBorder style={{ padding: "16px 18px" }}>
          <div style={{ fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.3)", letterSpacing: "0.08em" }}>نسبة الكاش باك</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: COLORS.purple, marginTop: 6 }}>3%</div>
        </GlassPanel>
      </div>

      {/* Crown progression — WalletView fidelity */}
      <GlassPanel
        goldBorder
        style={{
          width: "100%",
          maxWidth: 1500,
          padding: "22px 26px",
          background: "linear-gradient(135deg, rgba(168,139,62,0.1) 0%, rgba(255,255,255,0.03) 55%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 16 }}>
          <div style={{ position: "relative" }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 999,
                border: `1px solid ${COLORS.gold}55`,
                background: "linear-gradient(to top right, #000, rgba(255,255,255,0.05))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 10px 40px rgba(212,175,55,0.15)",
              }}
            >
              <IconCrown size={34} color={COLORS.gold} />
            </div>
            <div
              style={{
                position: "absolute",
                bottom: -2,
                right: -4,
                background: COLORS.gold,
                color: "#000",
                fontSize: 9,
                fontWeight: 900,
                padding: "2px 8px",
                borderRadius: 999,
                border: "2px solid #1A1814",
              }}
            >
              SILVER
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: "#fff", letterSpacing: "-0.02em" }}>تطور مستوى العضوية المستحقة</div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 900,
                  color: COLORS.gold,
                  background: "rgba(168,139,62,0.12)",
                  padding: "4px 8px",
                  borderRadius: 6,
                  letterSpacing: "0.1em",
                }}
              >
                NEXT: ذهبي
              </span>
            </div>
            <div style={{ position: "relative", marginTop: 14, direction: "ltr", margin: "14px 18px 0" }}>
              <GoldLiquidBar progress={barFill} />
              {/* glowing tip marker riding the fill edge */}
              {frame >= barStart ? (
                <div
                  style={{
                    position: "absolute",
                    left: `${barFill}%`,
                    top: 4,
                    transform: "translate(-50%, -50%)",
                    width: 16,
                    height: 16,
                    borderRadius: 999,
                    background: `radial-gradient(circle at 35% 30%, #ffe9b0, ${COLORS.gold400})`,
                    boxShadow: `0 0 18px ${COLORS.goldGlow}`,
                    zIndex: 5,
                  }}
                />
              ) : null}
            </div>
            <div style={{ position: "relative", height: 62, margin: "12px 18px 0", direction: "ltr" }}>
              {TIERS.map((t, idx) => {
                const pct = nodePct[idx];
                const pulse = spring({ frame: frame - reachedAt(idx), fps, config: { damping: 10, stiffness: 170 } });
                const reached = frame >= reachedAt(idx);
                const current = reached && idx === topIdx;
                return (
                  <div
                    key={t.id}
                    style={{
                      position: "absolute",
                      left: `${pct}%`,
                      top: 8,
                      transform: `translateX(-50%) scale(${1 + (reached ? pulse * 0.3 : 0)})`,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        width: current ? 30 : 22,
                        height: current ? 30 : 22,
                        borderRadius: 999,
                        background: reached
                          ? `linear-gradient(135deg, ${COLORS.gold400}, ${COLORS.gold})`
                          : COLORS.panelSoft,
                        border: current ? "2px solid #fff" : reached ? `1px solid ${COLORS.gold}88` : "1px solid rgba(255,255,255,0.12)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: reached ? `0 0 ${10 + pulse * 18}px ${COLORS.goldGlow}` : undefined,
                      }}
                    >
                      {current ? <IconStarFilled size={13} color="#0F0E0C" /> : null}
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 900, color: reached ? COLORS.gold400 : "rgba(255,255,255,0.25)", whiteSpace: "nowrap" }}>{t.id}</span>
                    <span style={{ fontSize: 9, color: reached ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.3)" }}>{t.profit}%</span>
                  </div>
                );
              })}
            </div>
            <div
              style={{
                marginTop: 14,
                fontSize: 11,
                fontWeight: 800,
                color: "rgba(255,255,255,0.45)",
                background: "rgba(0,0,0,0.35)",
                padding: "8px 12px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              لقد وصلت إلى مستوى {TIERS[topIdx].label} — نسبة ربحك الآن {TIERS[topIdx].profit}% · استمر في التسلق حتى شريك 6%
            </div>
          </div>
        </div>
      </GlassPanel>
    </AbsoluteFill>
  );
};
