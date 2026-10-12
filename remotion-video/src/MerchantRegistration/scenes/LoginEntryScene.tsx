import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { IconMail, IconMessage } from "../components/PlatformIcons";
import { GoldButton, LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/** LoginPage forcedRole=merchant — exact platform copy. */
export const LoginEntryScene: React.FC = () => {
  const frame = useCurrentFrame();
  const clickAt = sec(3.4);
  const registerOp = interpolate(frame, [sec(1.6), sec(2.2)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const registerPulse = frame >= sec(2.3) ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;

  return (
    <AuthShell enterFrom="none" width={400}>
      <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: "#fff", margin: 0 }}>تاجر</h2>
          <p style={{ fontSize: 14, color: "rgba(255,255,255,0.6)", marginTop: 6 }}>أهلاً بك مجدداً</p>
        </div>

        <div
          style={{
            background: "rgba(255,255,255,0.05)",
            borderRadius: 12,
            padding: 14,
            border: "1px solid rgba(255,255,255,0.1)",
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 12, color: "#E8D8A8", marginBottom: 10, fontWeight: 500 }}>
            اختر وسيلة استلام كود التفعيل:
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <RadioRow label="استلام الكود عبر واتساب" active icon="wa" />
            <RadioRow label="استلام الكود عبر الإيميل" active={false} icon="mail" />
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, direction: "ltr", marginBottom: 8 }}>
          <div
            style={{
              width: "34%",
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 12,
              padding: "12px 8px",
              color: "#fff",
              fontSize: 12,
            }}
          >
            🇸🇦 +966
          </div>
          <div
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 12,
              padding: "12px",
              color: "rgba(255,255,255,0.25)",
              fontFamily: "monospace",
              fontSize: 14,
            }}
          >
            5 XX XX XX XX
          </div>
        </div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginBottom: 14, direction: "ltr", textAlign: "left" }}>
          +966 ·
        </div>

        <GoldButton label="دخول" fullWidth ready={frame >= sec(0.6)} />

        <div
          style={{
            textAlign: "center",
            marginTop: 16,
            paddingTop: 14,
            borderTop: "1px solid rgba(255,255,255,0.06)",
            opacity: registerOp,
          }}
        >
          <span style={{ display: "block", fontSize: 12, color: "rgba(255,255,255,0.5)", marginBottom: 8 }}>
            ليس لديك حساب؟
          </span>
          <LocalClickTarget frame={frame} clickAt={clickAt} style={{ display: "inline-block" }} fromOffset={{ x: 90, y: 70 }}>
            <span
              style={{
                display: "inline-block",
                fontSize: 13,
                fontWeight: 700,
                color: COLORS.gold400,
                padding: "8px 22px",
                borderRadius: 999,
                border: "1px solid rgba(168,139,62,0.35)",
                background: `rgba(168,139,62,${0.08 + registerPulse * 0.12})`,
                boxShadow: registerPulse > 0 ? `0 0 ${12 + registerPulse * 16}px ${COLORS.goldGlow}` : "none",
                transform: `scale(${1 + registerPulse * 0.03})`,
              }}
            >
              سجل الآن
            </span>
          </LocalClickTarget>
        </div>
      </div>
    </AuthShell>
  );
};

const RadioRow: React.FC<{ label: string; active: boolean; icon: "wa" | "mail" }> = ({ label, active, icon }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
    <div
      style={{
        width: 18,
        height: 18,
        borderRadius: "50%",
        border: `1px solid ${active ? COLORS.gold : "rgba(255,255,255,0.3)"}`,
        background: active ? COLORS.gold : "transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {active ? <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#000" }} /> : null}
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 8, color: active ? "#fff" : "rgba(255,255,255,0.55)" }}>
      {icon === "wa" ? <IconMessage size={16} color="currentColor" /> : <IconMail size={16} color="currentColor" />}
      <span style={{ fontSize: 12 }}>{label}</span>
    </div>
  </div>
);
