import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { StageShell } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/** Success slam + 3D fan-out dashboard cards */
export const WelcomeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const checkPop = spring({ frame, fps, config: { damping: 9, stiffness: 140, mass: 0.5 } });
  const stamp = spring({ frame: frame - 8, fps, config: { damping: 12, stiffness: 160 } });
  const cardsOp = interpolate(frame, [sec(1.1), sec(2)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const cards = [
    { label: "طلباتي", rot: -6, x: -8 },
    { label: "العروض", rot: 3, x: 4 },
    { label: "المدفوعات", rot: -2, x: -2 },
    { label: "الدعم", rot: 5, x: 6 },
  ];

  return (
    <StageShell>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 40,
          direction: "rtl",
          fontFamily: FONT_STACK,
          perspective: 1000,
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: "50%",
            background: "rgba(74,222,128,0.15)",
            border: "3px solid #4ade80",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${checkPop}) rotate(${interpolate(checkPop, [0, 1], [-20, 0])}deg)`,
            boxShadow: "0 0 50px rgba(74,222,128,0.4)",
            marginBottom: 22,
          }}
        >
          <svg viewBox="0 0 24 24" width={48} height={48} fill="none" stroke="#4ade80" strokeWidth={3}>
            <path d="M5 12l5 5L19 7" />
          </svg>
        </div>

        <h2
          style={{
            fontSize: 32,
            fontWeight: 800,
            color: "#fff",
            marginBottom: 8,
            transform: `scale(${0.85 + stamp * 0.15})`,
            textShadow: "0 8px 40px rgba(74,222,128,0.25)",
          }}
        >
          تم إنشاء حسابك
        </h2>
        <p style={{ fontSize: 16, color: "rgba(255,255,255,0.6)", marginBottom: 28 }}>أنت جاهز لطلب قطع الغيار</p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
            width: "100%",
            maxWidth: 500,
            opacity: cardsOp,
          }}
        >
          {cards.map((c, i) => {
            const cardSpring = spring({
              frame: frame - sec(1.1) - i * 4,
              fps,
              config: { damping: 14, stiffness: 100 },
            });
            return (
              <div
                key={c.label}
                style={{
                  padding: 22,
                  borderRadius: 16,
                  background: "rgba(255,255,255,0.05)",
                  border: `1px solid ${COLORS.border}`,
                  textAlign: "center",
                  fontSize: 15,
                  fontWeight: 700,
                  color: "rgba(255,255,255,0.85)",
                  transform: `translateY(${interpolate(cardSpring, [0, 1], [30, 0])}px) rotateY(${c.rot * (1 - cardSpring)}deg) translateX(${c.x * (1 - cardSpring)}px)`,
                  boxShadow: "0 16px 40px rgba(0,0,0,0.35)",
                  backdropFilter: "blur(12px)",
                }}
              >
                {c.label}
              </div>
            );
          })}
        </div>
      </div>
    </StageShell>
  );
};
