import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconLock, IconStore, IconWallet } from "../components/Icons";
import { GlassPanel, Kicker } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Release — window closes → vault doors open → coins fly to the merchant wallet (count-up). */
const FLIGHTS = [0, 10, 20, 30].map((delay, i) => ({ delay, seed: i }));

export const ReleaseScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 110 } });
  const windowPct = interpolate(frame, [sec(0.5), sec(2.1)], [0, 100], cl);
  const winDone = frame >= sec(2.1);
  const door = interpolate(
    spring({ frame: frame - sec(2.3), fps, config: { damping: 13, stiffness: 95 } }),
    [0, 1],
    [0, 1],
  );
  const walletIn = spring({ frame: frame - sec(2.9), fps, config: { damping: 14, stiffness: 105 } });

  const flights = FLIGHTS.map((f) =>
    interpolate(frame, [sec(2.6) + f.delay, sec(3.5) + f.delay], [0, 1], { ...cl, easing: Easing.inOut(Easing.cubic) }),
  );
  const released = spring({ frame: frame - sec(3.6), fps, config: { damping: 13, stiffness: 120 } });
  const amount = Math.round(1850 * released);

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 26,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <Kicker text="الخطوة 3 — تحرير الضمان" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: enter,
          fontSize: 42,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
        }}
      >
        النافذة انتهت بسلام — والضمان <span style={{ color: COLORS.gold400 }}>رجّع فلوس التاجر</span>
      </div>

      {/* 24h window completion */}
      <div style={{ width: 860, opacity: enter }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: "rgba(255,255,255,0.5)" }}>نافذة 24 ساعة</span>
          <span style={{ fontSize: 12, fontWeight: 900, color: winDone ? COLORS.emerald : "rgba(255,255,255,0.4)" }}>
            {winDone ? "مكتملة ✓ — مفيش إرجاع ولا نزاع" : "جارية…"}
          </span>
        </div>
        <div style={{ height: 8, borderRadius: 8, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
          <div
            style={{
              width: `${windowPct}%`,
              height: "100%",
              borderRadius: 8,
              background: `linear-gradient(90deg, ${COLORS.emerald}, ${COLORS.gold400})`,
              boxShadow: `0 0 14px ${COLORS.goldGlow}`,
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 80, position: "relative", marginTop: 10 }}>
        {/* Vault with opening doors (clipped) */}
        <div style={{ position: "relative", width: 420, height: 280, opacity: enter, overflow: "hidden", borderRadius: 16 }}>
          <GlassPanel
            goldBorder
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <IconWallet size={36} color={COLORS.gold400} />
            <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.gold400 }}>خزنة الضمان</div>
            <div style={{ fontSize: 30, fontWeight: 900, color: "#fff", direction: "ltr" }}>1,850 AED</div>
            <div style={{ fontSize: 12, color: COLORS.emerald, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
              <IconCheckCircle2 size={14} color={COLORS.emerald} />
              تحرير ضمان 🔓
            </div>
          </GlassPanel>
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: "50%",
              background: "#1A1814",
              border: "1px solid rgba(168,139,62,0.35)",
              borderRadius: "16px 0 0 16px",
              transform: `translateX(${-door * 108}%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              paddingRight: 18,
              boxShadow: "8px 0 24px rgba(0,0,0,0.4)",
            }}
          >
            <IconLock size={26} color={COLORS.gold} />
          </div>
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: "50%",
              background: "#1A1814",
              border: "1px solid rgba(16,185,129,0.3)",
              borderRadius: "0 16px 16px 0",
              transform: `translateX(${door * 108}%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-start",
              paddingLeft: 18,
              boxShadow: "-8px 0 24px rgba(0,0,0,0.4)",
            }}
          >
            <IconLock size={26} color={COLORS.emerald} />
          </div>
        </div>

        {/* Merchant wallet */}
        <GlassPanel
          emeraldBorder
          style={{
            width: 420,
            padding: 26,
            opacity: walletIn,
            transform: `translateX(${interpolate(walletIn, [0, 1], [-50, 0])}px) scale(${interpolate(released, [0, 1], [1, 1.05])})`,
            boxShadow: released ? `0 0 60px rgba(16,185,129,0.25)` : undefined,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                background: "rgba(251,191,36,0.12)",
                border: "1px solid rgba(251,191,36,0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconStore size={26} color={COLORS.amber} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em" }}>محفظة التاجر</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#fff" }}>الرصيد المتاح</div>
            </div>
          </div>
          <div
            style={{
              marginTop: 18,
              padding: "14px 16px",
              borderRadius: 12,
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.35)",
              textAlign: "center",
            }}
          >
            <span style={{ fontSize: 32, fontWeight: 900, color: COLORS.emerald, fontFamily: "ui-monospace, monospace", direction: "ltr", display: "inline-block" }}>
              +{amount.toLocaleString("en-US")} AED
            </span>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginTop: 4, fontWeight: 700 }}>
              تحرّر من ضمان المنصة — التاجر يقدر يسحب
            </div>
          </div>
        </GlassPanel>

        {/* coins vault → wallet */}
        {flights.map((t, i) =>
          t > 0 && t < 1 ? (
            <div
              key={i}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: `translate(calc(-50% + ${interpolate(t, [0, 1], [320, -320])}px), calc(-50% + ${-Math.sin(t * Math.PI) * 80}px)) scale(${interpolate(t, [0, 0.9, 1], [0.8, 1.1, 0.7])})`,
                width: 32,
                height: 32,
                borderRadius: 999,
                background: `radial-gradient(circle at 35% 30%, #ffe9b0, ${COLORS.gold400})`,
                boxShadow: `0 0 24px ${COLORS.goldGlow}`,
                zIndex: 20,
                opacity: interpolate(t, [0, 0.1, 0.9, 1], [0, 1, 1, 0], cl),
              }}
            />
          ) : null,
        )}
      </div>
    </AbsoluteFill>
  );
};