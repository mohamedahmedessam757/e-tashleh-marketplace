import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconLock, IconShield, IconStore, IconUser, IconWallet } from "../components/Icons";
import { GlassPanel, Kicker } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 5 coins fly from the customer card into the platform vault; HELD counter counts up. */
const FLIGHTS = [0, 12, 24, 36, 48].map((delay, i) => ({ delay, seed: i }));

export const PayEscrowScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const leftIn = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 110 } });
  const rightIn = spring({ frame: frame - sec(0.8), fps, config: { damping: 15, stiffness: 110 } });

  const flights = FLIGHTS.map((f) => {
    const t = interpolate(frame, [sec(1.3) + f.delay, sec(2.2) + f.delay], [0, 1], {
      ...cl,
      easing: Easing.inOut(Easing.cubic),
    });
    return t;
  });
  const landed = flights.filter((t) => t >= 1).length;
  const amount = Math.round((1850 / 5) * landed);
  const sealed = spring({ frame: frame - sec(2.35), fps, config: { damping: 12, stiffness: 130 } });

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 34,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <Kicker text="الخطوة 1 — الدفع" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: leftIn,
          fontSize: 44,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
          transform: `translateY(${interpolate(leftIn, [0, 1], [18, 0])}px)`,
        }}
      >
        العميل دفع… والفلوس بتتحجز عند <span style={{ color: COLORS.gold400 }}>المنصة</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 90, position: "relative", marginTop: 8 }}>
        {/* Customer card */}
        <GlassPanel
          emeraldBorder
          style={{
            width: 470,
            padding: 26,
            opacity: leftIn,
            transform: `translateX(${interpolate(leftIn, [0, 1], [60, 0])}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                background: "rgba(16,185,129,0.12)",
                border: "1px solid rgba(16,185,129,0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconUser size={26} color={COLORS.emerald} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em" }}>العميل</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#fff" }}>طلب جديد · كمبروسر تكييف</div>
            </div>
          </div>
          <div
            style={{
              marginTop: 18,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "13px 16px",
              borderRadius: 12,
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.3)",
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 800, color: COLORS.emerald }}>
              <IconCheckCircle2 size={16} color={COLORS.emerald} />
              تم الدفع
            </span>
            <span style={{ fontSize: 21, fontWeight: 900, color: "#fff" }}>1,850 AED</span>
          </div>
        </GlassPanel>

        {/* Platform vault */}
        <GlassPanel
          goldBorder
          style={{
            width: 470,
            padding: 26,
            opacity: rightIn,
            transform: `scale(${interpolate(sealed, [0, 1], [1, 1.04])})`,
            boxShadow: sealed ? `0 0 60px ${COLORS.goldGlow}` : undefined,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                background: "rgba(168,139,62,0.14)",
                border: "1px solid rgba(168,139,62,0.45)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconWallet size={26} color={COLORS.gold400} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: "rgba(255,255,255,0.35)", letterSpacing: "0.14em" }}>المنصة</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#fff" }}>خزنة الضمان (Escrow)</div>
            </div>
            <div style={{ flex: 1 }} />
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 12px",
                borderRadius: 999,
                background: "rgba(251,191,36,0.12)",
                border: "1px solid rgba(251,191,36,0.4)",
                opacity: sealed,
                fontSize: 12,
                fontWeight: 900,
                color: COLORS.amber,
              }}
            >
              <IconLock size={13} color={COLORS.amber} />
              HELD
            </div>
          </div>
          <div
            style={{
              marginTop: 18,
              padding: "13px 16px",
              borderRadius: 12,
              background: "rgba(168,139,62,0.1)",
              border: "1px solid rgba(168,139,62,0.35)",
              textAlign: "center",
            }}
          >
            <span style={{ fontSize: 30, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr", display: "inline-block" }}>
              {amount.toLocaleString("en-US")} AED
            </span>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginTop: 4, fontWeight: 700 }}>
              محجوزة بالكامل — مش بتوصل للتاجر
            </div>
          </div>
        </GlassPanel>

        {/* flying coins — customer → vault */}
        {flights.map((t, i) =>
          t > 0 && t < 1 ? (
            <div
              key={i}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: `translate(calc(-50% + ${interpolate(t, [0, 1], [430, -430])}px), calc(-50% + ${-Math.sin(t * Math.PI) * 90}px)) scale(${interpolate(t, [0, 0.9, 1], [0.8, 1.1, 0.7])})`,
                width: 34,
                height: 34,
                borderRadius: 999,
                background: `radial-gradient(circle at 35% 30%, #ffe9b0, ${COLORS.gold400})`,
                boxShadow: `0 0 26px ${COLORS.goldGlow}`,
                zIndex: 20,
                opacity: interpolate(t, [0, 0.1, 0.9, 1], [0, 1, 1, 0], cl),
              }}
            />
          ) : null,
        )}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          opacity: interpolate(frame, [sec(2.8), sec(3.4)], [0, 1], cl),
          fontSize: 15,
          fontWeight: 800,
          color: "rgba(255,255,255,0.55)",
        }}
      >
        <IconShield size={17} color={COLORS.emerald} />
        <IconStore size={17} color={COLORS.amber} />
        محجوزة عند المنصة لحين اكتمال الطلب وانتهاء نافذة الضمان
      </div>
    </AbsoluteFill>
  );
};