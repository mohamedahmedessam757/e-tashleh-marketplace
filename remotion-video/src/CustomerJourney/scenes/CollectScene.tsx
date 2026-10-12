import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AppShell, PageTitle, Panel } from "../components";
import { COLORS } from "../timeline";

const TICKS = ["23:41:08", "18:22:55", "09:14:33", "02:05:11", "00:00:04"];

export const CollectScene: React.FC = () => {
  const f = useCurrentFrame();
  const tickIdx = Math.min(TICKS.length - 1, Math.floor(Math.max(0, f - 34) / 21));
  const pulse = Math.sin(f / 7) * 0.5 + 0.5;
  const cardY = interpolate(f, [8, 24], [14, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AppShell>
      <Panel>
        <PageTitle
          title={
            <span style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              Order #ET-10482
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 12px",
                  borderRadius: 8,
                  fontSize: 10,
                  fontWeight: 700,
                  background: "rgba(168,139,62,0.1)",
                  color: COLORS.gold,
                  border: "1px solid rgba(168,139,62,0.3)",
                  boxShadow: `0 0 ${12 + pulse * 8}px rgba(212,175,55,0.22)`,
                  textTransform: "uppercase",
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: COLORS.gold }} />
                Collecting Best Offers
              </span>
            </span>
          }
          subtitle="Toyota Camry 2019 · Automatic Gearbox"
        />
        <div
          style={{
            maxWidth: 560,
            margin: "40px auto 0",
            textAlign: "center",
            padding: "48px 36px",
            borderRadius: 16,
            border: "1px dashed rgba(168,139,62,0.2)",
            background: "rgba(168,139,62,0.05)",
            transform: `translateY(${cardY}px)`,
          }}
        >
        <div
          style={{
            width: 80,
            height: 80,
            margin: "0 auto 20px",
            borderRadius: "50%",
            background: COLORS.panel,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              background: COLORS.gold,
              opacity: 0.08 + pulse * 0.12,
              transform: `scale(${1 + pulse * 0.08})`,
            }}
          />
          <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke={COLORS.gold400} strokeWidth={1.8} style={{ position: "relative" }}>
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Collecting Merchant Offers</h3>
        <p style={{ fontSize: 14, color: "rgba(255,255,255,0.5)", marginBottom: 22, lineHeight: 1.5 }}>
          Trusted yards are submitting competing offers. You will see them when the timer ends.
        </p>
        <div
          style={{
            display: "inline-flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
            padding: "18px 36px",
            borderRadius: 16,
            background: "#151310",
            border: "1px solid rgba(168,139,62,0.35)",
            boxShadow: "0 0 24px rgba(168,139,62,0.12)",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: COLORS.gold400 }}>
            Reveal In
          </div>
          <div
            style={{
              fontFamily: "ui-monospace, monospace",
              fontSize: 42,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#fff",
            }}
          >
            {TICKS[tickIdx]}
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)" }}>Hours · Minutes · Seconds</div>
        </div>
      </div>
      </Panel>
    </AppShell>
  );
};
