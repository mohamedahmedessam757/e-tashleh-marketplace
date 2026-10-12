import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { OTPCountdown, OTPDigitRow } from "../components/OTPDigitRow";
import { LocalClickTarget, GoldButton } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

const OTP = "847291";

/** Exact OTPVerification — cursor lands on تحقق */
export const OTPVerifyScene: React.FC = () => {
  const frame = useCurrentFrame();
  const clickAt = sec(5.4);

  const filledCount = Math.min(6, Math.floor(Math.max(0, frame - sec(0.9)) / 7));
  const digits = OTP.slice(0, filledCount);
  const activeIndex = filledCount < 6 ? filledCount : -1;
  const countdown = Math.max(0, 598 - Math.floor(frame / 30));
  const slideIn = interpolate(frame, [0, 14], [40, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateX(${slideIn}px)` }}>
      <AuthShell enterFrom="bottom">
        <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: "#fff", margin: 0 }}>التحقق</h2>
            <div style={{ fontSize: 14, color: "rgba(255,255,255,0.6)", marginTop: 8 }}>
              تم إرسال رمز التحقق إلى واتساب الرقم المسجّل:
              <div style={{ color: COLORS.gold400, fontFamily: "monospace", marginTop: 6, fontSize: 17, direction: "ltr" }}>
                +966512345678
              </div>
            </div>
          </div>

          <OTPDigitRow digits={digits} activeIndex={activeIndex} />
          <OTPCountdown seconds={countdown} />

          <div style={{ marginTop: 22 }}>
            <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 100, y: 75 }}>
              <GoldButton
                label="تحقق"
                fullWidth
                ready={filledCount >= 6}
                hit={frame >= clickAt && frame < clickAt + 5}
              />
            </LocalClickTarget>
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTop: "1px solid rgba(255,255,255,0.05)",
              textAlign: "center",
              fontSize: 12,
              color: "rgba(34,197,94,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              opacity: interpolate(frame, [sec(2.5), sec(3.2)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            }}
          >
            <span>💬</span>
            <span>تم الإرسال إلى +966512345678</span>
          </div>
        </div>
      </AuthShell>
    </div>
  );
};
