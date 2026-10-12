import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AppShell, GoldButton, Panel } from "../components";
import { COLORS, FONT_STACK } from "../timeline";

export const DoneScene: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 12, stiffness: 100 } });

  return (
    <AppShell>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center" }}>
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: "50%",
            marginBottom: 18,
            background: "rgba(34,197,94,0.12)",
            border: "2px solid rgba(34,197,94,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 0 32px rgba(34,197,94,0.2)",
            transform: `scale(${0.7 + s * 0.3})`,
            opacity: s,
            color: COLORS.ok,
            fontSize: 40,
            fontWeight: 700,
          }}
        >
          <svg viewBox="0 0 24 24" width={40} height={40} fill="none" stroke={COLORS.ok} strokeWidth={2.5}>
            <path d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 style={{ fontSize: 36, fontWeight: 700, marginBottom: 8 }}>Order Completed</h2>
        <p style={{ fontSize: 16, color: "rgba(255,255,255,0.6)", marginBottom: 16 }}>
          Part received. Escrow released. You're protected.
        </p>
        <div
          style={{
            padding: "6px 12px",
            borderRadius: 8,
            fontSize: 10,
            fontWeight: 700,
            background: "rgba(34,197,94,0.1)",
            color: COLORS.ok,
            border: "1px solid rgba(34,197,94,0.3)",
          }}
        >
          COMPLETED
        </div>
      </div>
    </AppShell>
  );
};

export const CtaScene: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const btn = spring({ frame: Math.max(0, f - 20), fps, config: { damping: 14 } });
  const op = interpolate(f, [0, 15], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AppShell>
      <Panel>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center", opacity: op, fontFamily: FONT_STACK }}>
        <Img
          src={staticFile("logo-full.webp")}
          style={{
            width: 140,
            height: 140,
            marginBottom: 18,
            borderRadius: 24,
            background: "#050504",
            border: "1px solid rgba(168,139,62,0.35)",
            boxShadow: "0 0 40px rgba(168,139,62,0.22)",
            padding: 10,
            objectFit: "contain",
          }}
        />
        <h1
          style={{
            fontSize: 40,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            marginBottom: 8,
            lineHeight: 1.15,
            fontFamily: FONT_STACK,
          }}
        >
          Request. Compare. Receive.
        </h1>
        <div style={{ fontSize: 15, fontWeight: 600, color: COLORS.gold400, marginBottom: 22 }}>
          e-tashleh.net
        </div>
        <div style={{ transform: `scale(${0.94 + btn * 0.06})`, opacity: btn, display: "inline-block" }}>
          <GoldButton label="Start your request" ready />
        </div>
      </div>
      </Panel>
    </AppShell>
  );
};
