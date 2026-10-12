import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconStore } from "../../OrderGuarantee/components/Icons";
import { GlassPanel, Kicker, StatusPill } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const OFFERS = [
  { store: "قطع الشرق", price: "1,950", chosen: false, rot: 6, x: -440 },
  { store: "متجر الخليج للقطع", price: "1,850", chosen: true, rot: 0, x: 0 },
  { store: "عطار قطع غيار", price: "2,100", chosen: false, rot: -6, x: 440 },
] as const;

/** Offers — three cards fan in (2.5D), then the best offer lights up and gets chosen. */
export const OffersScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pickAt = sec(3.6);
  const chosenPop = spring({ frame: frame - pickAt, fps, config: { damping: 12, stiffness: 130 } });
  const pillSwap = interpolate(frame, [pickAt, pickAt + 10], [0, 1], cl);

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
      <Kicker text="المرحلة 1 — العروض" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: interpolate(frame, [6, 20], [0, 1], cl),
          fontSize: 44,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
        }}
      >
        تجارنا يبعثون عروضهم… و<span style={{ color: COLORS.gold400 }}>انت تختار الأفضل</span>
      </div>

      {/* fanned offer cards — 2.5D row */}
      <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center", gap: 44, marginTop: 10 }}>
        {OFFERS.map((o, i) => {
          const pop = spring({ frame: frame - sec(0.4 + i * 0.35), fps, config: { damping: 15, stiffness: 105 } });
          const isChosen = o.chosen;
          const glow = isChosen ? chosenPop : 0;
          return (
            <GlassPanel
              key={o.store}
              style={{
                width: 380,
                padding: 24,
                opacity: pop,
                transform: `
                  perspective(1200px)
                  translateX(${interpolate(pop, [0, 1], [o.x, 0])}px)
                  rotateY(${(o.rot + (isChosen ? tiltWobble(frame) : 0)) * pop}deg)
                  translateY(${interpolate(pop, [0, 1], [40, 0]) - glow * 14}px)
                  scale(${1 + glow * 0.07})`,
                border: isChosen && glow > 0 ? `2px solid ${COLORS.gold}` : undefined,
                boxShadow: isChosen && glow > 0 ? `0 0 70px ${COLORS.goldGlow}` : undefined,
                zIndex: isChosen ? 5 : 1,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    background: isChosen && glow > 0 ? "rgba(168,139,62,0.2)" : "rgba(255,255,255,0.06)",
                    border: `1px solid ${isChosen && glow > 0 ? "rgba(168,139,62,0.6)" : "rgba(255,255,255,0.12)"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <IconStore size={22} color={isChosen && glow > 0 ? COLORS.gold400 : "rgba(255,255,255,0.55)"} />
                </div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "#fff" }}>{o.store}</div>
                {isChosen && glow > 0 ? (
                  <div style={{ flex: 1 }} />
                ) : null}
                {isChosen && glow > 0 ? <IconCheckCircle2 size={20} color={COLORS.gold400} /> : null}
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 16 }}>
                <span style={{ fontSize: 30, fontWeight: 900, color: isChosen && glow > 0 ? COLORS.gold400 : "#fff" }}>
                  {o.price}
                </span>
                <span style={{ fontSize: 13, fontWeight: 800, color: "rgba(255,255,255,0.4)" }}>AED</span>
                <div style={{ flex: 1 }} />
              </div>
            </GlassPanel>
          );
        })}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 6 }}>
        <StatusPill text="جاري تجميع العروض" color={COLORS.blue} opacity={1 - pillSwap} />
        <StatusPill text="تم اختيار أفضل عرض ✓" color={COLORS.gold400} opacity={pillSwap} />
      </div>
    </AbsoluteFill>
  );
};

/** subtle idle wobble on the chosen card */
const tiltWobble = (frame: number) => Math.sin(frame / 22) * 2;