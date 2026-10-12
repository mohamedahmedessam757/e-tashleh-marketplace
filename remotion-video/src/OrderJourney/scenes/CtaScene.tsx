import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconShieldCheck } from "../../OrderGuarantee/components/Icons";
import { Kicker } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const STEPS = ["طلب", "عروض", "اختيار", "دفع", "تجهيز", "فحص", "شحن", "تسليم ✓"] as const;

/** CTA — full journey strip lighting up step by step + domain. */
export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - 2, fps, config: { damping: 14, stiffness: 100 } });
  const strip = interpolate(frame, [sec(0.9), sec(3.1)], [0, 1], cl);
  const domain = interpolate(frame, [sec(3.2), sec(3.8)], [0, 1], cl);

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
      <Kicker text="E-TASHLEH" opacity={interpolate(frame, [4, 14], [0, 1], cl)} />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.85, 1])})`,
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: 28,
            background: "rgba(34,197,94,0.12)",
            border: "1px solid rgba(34,197,94,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 20px 60px rgba(34,197,94,0.25)",
          }}
        >
          <IconShieldCheck size={46} color={COLORS.emerald} />
        </div>
      </div>

      <div
        style={{
          opacity: enter,
          fontSize: 58,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
          textAlign: "center",
          textShadow: "0 18px 60px rgba(0,0,0,0.55)",
        }}
      >
        كل طلب له <span style={{ color: COLORS.gold400 }}>مسار واضح</span> — ومكانه محفوظ
      </div>

      {/* journey strip */}
      <div style={{ width: 1240, marginTop: 10 }}>
        <div style={{ position: "relative", height: 4, borderRadius: 4, background: "rgba(255,255,255,0.1)", marginBottom: 18 }}>
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: `${strip * 100}%`,
              borderRadius: 4,
              background: `linear-gradient(270deg, ${COLORS.emerald}, ${COLORS.gold400}, ${COLORS.gold600})`,
              boxShadow: `0 0 16px ${COLORS.goldGlow}`,
            }}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {STEPS.map((s, i) => {
            const lit = spring({ frame: frame - sec(0.9 + i * 0.28), fps, config: { damping: 13, stiffness: 150 } });
            const isLast = i === STEPS.length - 1;
            const color = isLast ? COLORS.emerald : i >= 5 ? COLORS.cyan : COLORS.gold400;
            return (
              <div
                key={s}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 10,
                  opacity: 0.35 + lit * 0.65,
                  transform: `translateY(${interpolate(lit, [0, 1], [10, 0])}px)`,
                }}
              >
                <div
                  style={{
                    width: isLast ? 20 : 14,
                    height: isLast ? 20 : 14,
                    borderRadius: 999,
                    background: color,
                    boxShadow: `0 0 ${10 * lit}px ${color}`,
                    border: "2px solid #0F0E0C",
                  }}
                />
                <span style={{ fontSize: 13, fontWeight: 900, color: lit > 0.5 ? "#fff" : "rgba(255,255,255,0.4)" }}>{s}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          marginTop: 14,
          opacity: domain,
          transform: `scale(${interpolate(domain, [0, 1], [0.8, 1])})`,
          fontSize: 26,
          fontWeight: 900,
          color: COLORS.gold400,
          letterSpacing: "0.06em",
          fontFamily: "ui-monospace, monospace",
          direction: "ltr",
          textShadow: `0 0 30px ${COLORS.goldGlow}`,
        }}
      >
        e-tashleh.net
      </div>
    </AbsoluteFill>
  );
};