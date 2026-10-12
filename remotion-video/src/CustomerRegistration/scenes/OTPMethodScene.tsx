import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { OTPMethodCard } from "../components/OTPMethodCard";
import { LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/** Exact OTPMethodSelection — cursor lands on WhatsApp card */
export const OTPMethodScene: React.FC = () => {
  const frame = useCurrentFrame();
  const clickAt = sec(3.8);
  const morph = interpolate(frame, [0, 16], [0.88, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const blur = interpolate(frame, [0, 14], [10, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const zoom = frame >= clickAt
    ? interpolate(frame, [clickAt, clickAt + 16], [1, 1.25], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 1;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        transform: `scale(${morph * zoom})`,
        transformOrigin: "50% 45%",
      }}
    >
      <AuthShell enterFrom="bottom">
        <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: "#fff", margin: 0 }}>طريقة التحقق</h2>
            <div style={{ fontSize: 14, color: "rgba(255,255,255,0.6)", marginTop: 8 }}>
              <div style={{ fontWeight: 700, color: "#fff", fontSize: 16, marginBottom: 4 }}>أحمد محمد</div>
              كيف تود استلام رمز التحقق؟
              <div style={{ color: COLORS.gold400, fontFamily: "monospace", marginTop: 6, direction: "ltr" }}>ahmad@email.com</div>
            </div>
          </div>

          <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 120, y: 90 }}>
            <OTPMethodCard
              type="whatsapp"
              title="عبر واتساب"
              subtitle="WhatsApp"
              selected={frame >= clickAt}
              highlight={frame >= sec(2.2)}
              delay={4}
            />
          </LocalClickTarget>
          <OTPMethodCard type="email" title="عبر البريد" subtitle="Email" delay={10} />
        </div>
      </AuthShell>
    </div>
  );
};
