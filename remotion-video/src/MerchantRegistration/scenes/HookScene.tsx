import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { IconStore } from "../components/PlatformIcons";
import { GoldGlowOrb } from "../fx/glassPanel";
import { COLORS, FONT_STACK, sec } from "../timeline";

const STEPS = [
  { n: "01", label: "الحساب" },
  { n: "02", label: "التحقق" },
  { n: "03", label: "المتجر" },
  { n: "04", label: "العقد" },
  { n: "05", label: "المستندات" },
];

/** Merchant-signature hook — store icon + KYC rail, not customer word-stagger clone. */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hero = spring({ frame, fps, config: { damping: 11, stiffness: 85 } });
  const rail = interpolate(frame, [sec(1.4), sec(2.8)], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const titleOp = interpolate(frame, [sec(0.6), sec(1.2)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const subOp = interpolate(frame, [sec(1.8), sec(2.4)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const floatY = Math.sin(frame / 18) * 6;
  const orbit = (frame / 90) * Math.PI * 2;

  return (
    <AbsoluteFill
      style={{
        background: COLORS.shell,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      <GoldGlowOrb x="62%" y="22%" size={720} color="rgba(232,122,45,0.16)" />
      <GoldGlowOrb x="18%" y="78%" size={420} color="rgba(168,139,62,0.08)" />

      {/* Soft perspective floor grid */}
      <div
        style={{
          position: "absolute",
          inset: "45% -10% -20%",
          opacity: 0.07,
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          transform: "perspective(600px) rotateX(58deg)",
          transformOrigin: "50% 0%",
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 22,
          zIndex: 2,
          transform: `translateY(${floatY}px)`,
        }}
      >
        {/* Floating store badge assembling around logo */}
        <div style={{ position: "relative", width: 200, height: 200 }}>
          {[0, 1, 2].map((i) => {
            const a = orbit + (i * Math.PI * 2) / 3;
            const r = 78;
            const op = interpolate(frame, [4 + i * 4, 18 + i * 4], [0, 0.7], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: 100 + Math.cos(a) * r - 6,
                  top: 100 + Math.sin(a) * r - 6,
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  background: i === 0 ? "#E87A2D" : COLORS.gold400,
                  opacity: op,
                  boxShadow: `0 0 16px ${i === 0 ? "rgba(232,122,45,0.7)" : COLORS.goldGlow}`,
                }}
              />
            );
          })}

          <div
            style={{
              position: "absolute",
              inset: 20,
              borderRadius: 28,
              background: "#050504",
              border: "1px solid rgba(232,122,45,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 0 80px rgba(232,122,45,0.3), 0 28px 50px rgba(0,0,0,0.55)",
              transform: `scale(${0.78 + hero * 0.22})`,
              overflow: "hidden",
            }}
          >
            <Img src={staticFile("logo-full.webp")} style={{ width: 130, height: 130, objectFit: "contain" }} />
          </div>

          <div
            style={{
              position: "absolute",
              right: -4,
              bottom: 8,
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "linear-gradient(135deg, rgba(232,122,45,0.95), rgba(200,100,35,0.9))",
              border: "1px solid rgba(255,255,255,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 12px 28px rgba(232,122,45,0.4)",
              transform: `scale(${spring({ frame: frame - 10, fps, config: { damping: 10, stiffness: 140 } })})`,
            }}
          >
            <IconStore size={26} color="#fff" />
          </div>
        </div>

        <div
          style={{
            fontFamily: FONT_STACK,
            direction: "rtl",
            textAlign: "center",
            opacity: titleOp,
            transform: `translateY(${interpolate(titleOp, [0, 1], [20, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 40, fontWeight: 800, color: "#fff", letterSpacing: "-0.02em" }}>
            من متجر… إلى تاجر موثّق
          </div>
          <div
            style={{
              marginTop: 10,
              fontSize: 16,
              color: "rgba(255,255,255,0.55)",
              opacity: subOp,
            }}
          >
            رحلة تفعيل كاملة — حساب، موقع، عقد، ومستندات
          </div>
        </div>

        {/* KYC step rail — unique merchant visual metaphor */}
        <div
          style={{
            width: 560,
            opacity: subOp,
            fontFamily: FONT_STACK,
            direction: "rtl",
          }}
        >
          <div
            style={{
              height: 4,
              borderRadius: 999,
              background: "rgba(255,255,255,0.08)",
              overflow: "hidden",
              marginBottom: 14,
            }}
          >
            <div
              style={{
                width: `${rail}%`,
                height: "100%",
                background: "linear-gradient(90deg, #E87A2D, #C4A95C)",
                boxShadow: "0 0 20px rgba(232,122,45,0.45)",
              }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            {STEPS.map((s, i) => {
              const active = rail >= (i / (STEPS.length - 1)) * 100;
              const pop = spring({
                frame: frame - sec(1.5) - i * 5,
                fps,
                config: { damping: 14, stiffness: 120 },
              });
              return (
                <div
                  key={s.n}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    opacity: pop,
                    transform: `translateY(${interpolate(pop, [0, 1], [12, 0])}px)`,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: active ? "#fb923c" : "rgba(255,255,255,0.25)",
                      marginBottom: 4,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {s.n}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: active ? "#fff" : "rgba(255,255,255,0.35)",
                    }}
                  >
                    {s.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
