import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { MerchantProgress } from "../components/MerchantProgress";
import { IconMail, IconMessage } from "../components/PlatformIcons";
import { GoldButton, LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

const OTP = "847291";

/** VendorRegister step 2 — OTPMethodSelection then OTPVerification. */
export const OTPScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const methodPhase = frame < sec(2.8);
  const clickWa = sec(2.1);
  const clickVerify = sec(6.0);
  const filled = methodPhase ? 0 : Math.min(6, Math.floor(Math.max(0, frame - sec(3.0)) / 9));
  const digits = OTP.slice(0, filled);

  return (
    <AuthShell enterFrom="none" wide width={560}>
      <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
        <MerchantProgress activeStep={1} />

        {methodPhase ? (
          <>
            <div style={{ textAlign: "center", marginBottom: 18 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#fff", margin: 0 }}>طريقة التحقق</h2>
              <div style={{ fontSize: 14, color: "rgba(255,255,255,0.6)", marginTop: 8 }}>
                <div style={{ color: "#fff", fontWeight: 700, fontSize: 16, marginBottom: 4 }}>محمد أحمد</div>
                كيف تود استلام رمز التحقق؟
                <div style={{ color: COLORS.gold400, fontFamily: "monospace", marginTop: 6, direction: "ltr" }}>
                  store@email.com
                </div>
              </div>
            </div>
            <LocalClickTarget frame={frame} clickAt={clickWa} fromOffset={{ x: 110, y: 80 }}>
              <MethodCard type="whatsapp" selected={frame >= clickWa} highlight={frame >= sec(1.0)} />
            </LocalClickTarget>
            <MethodCard type="email" />
          </>
        ) : (
          <>
            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#fff", margin: 0 }}>التحقق</h2>
              <p style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", marginTop: 8, lineHeight: 1.5 }}>
                تم إرسال رمز التحقق إلى واتساب الرقم المسجّل:
                <div style={{ color: COLORS.gold400, fontFamily: "monospace", marginTop: 6, direction: "ltr" }}>
                  +966 5 12 34 56 78
                </div>
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", direction: "ltr", marginBottom: 14 }}>
              {digits.padEnd(6, " ").split("").slice(0, 6).map((ch, i) => {
                const filledDigit = ch.trim().length > 0;
                const pop = filledDigit
                  ? spring({
                      frame: Math.max(0, frame - sec(3.0) - i * 8),
                      fps,
                      config: { damping: 10, stiffness: 160 },
                    })
                  : 0;
                return (
                  <div
                    key={i}
                    style={{
                      width: 44,
                      height: 52,
                      borderRadius: 10,
                      background: "rgba(255,255,255,0.05)",
                      border: `2px solid ${filledDigit ? COLORS.gold400 : COLORS.border}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 20,
                      fontWeight: 700,
                      color: COLORS.gold400,
                      fontFamily: "monospace",
                      transform: `translateY(${interpolate(pop, [0, 1], [-16, 0])}px) scale(${interpolate(pop, [0, 1], [0.75, 1])})`,
                    }}
                  >
                    {ch.trim()}
                  </div>
                );
              })}
            </div>
            <div style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.4)", marginBottom: 12 }}>
              صلاحية الرمز: 04:32
            </div>
            <LocalClickTarget frame={frame} clickAt={clickVerify} fromOffset={{ x: 90, y: 70 }}>
              <GoldButton
                label="تحقق"
                fullWidth
                ready={filled >= 6}
                hit={frame >= clickVerify && frame < clickVerify + 5}
              />
            </LocalClickTarget>
          </>
        )}
      </div>
    </AuthShell>
  );
};

const MethodCard: React.FC<{ type: "whatsapp" | "email"; selected?: boolean; highlight?: boolean }> = ({
  type,
  selected = false,
  highlight = false,
}) => {
  const frame = useCurrentFrame();
  const isWa = type === "whatsapp";
  const accent = isWa ? "#22c55e" : COLORS.gold400;
  const pulse = highlight ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 16,
        borderRadius: 12,
        background: isWa ? "rgba(34,197,94,0.05)" : "rgba(168,139,62,0.05)",
        border: `1px solid ${selected || highlight ? accent : isWa ? "rgba(34,197,94,0.1)" : "rgba(168,139,62,0.1)"}`,
        boxShadow: highlight ? `0 0 ${14 + pulse * 16}px ${isWa ? "rgba(34,197,94,0.3)" : COLORS.goldGlow}` : "none",
        marginBottom: 10,
        direction: "rtl",
        fontFamily: FONT_STACK,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: isWa ? "rgba(34,197,94,0.1)" : "rgba(168,139,62,0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: accent,
          }}
        >
          {isWa ? <IconMessage size={20} color={accent} /> : <IconMail size={20} color={accent} />}
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>
            {isWa ? "عبر واتساب" : "عبر البريد"}
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>{isWa ? "WhatsApp" : "Email"}</div>
        </div>
      </div>
      <div
        style={{
          width: 20,
          height: 20,
          borderRadius: "50%",
          border: `2px solid ${selected ? accent : "rgba(255,255,255,0.15)"}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {selected ? <div style={{ width: 10, height: 10, borderRadius: "50%", background: accent }} /> : null}
      </div>
    </div>
  );
};
