import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { FormField, PhoneRow } from "../components/FormField";
import { LocalClickTarget, GoldButton } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

const NAME = "أحمد محمد";
const EMAIL = "ahmad@email.com";
const PHONE_RAW = "512345678";

const formatPhone = (raw: string) => {
  let formatted = "";
  if (raw.length > 0) formatted += raw[0];
  if (raw.length > 1) formatted += " " + raw.slice(1, 3);
  if (raw.length > 3) formatted += " " + raw.slice(3, 5);
  if (raw.length > 5) formatted += " " + raw.slice(5, 7);
  if (raw.length > 7) formatted += " " + raw.slice(7, 9);
  return formatted;
};

type FieldId = "name" | "email" | "phone";

/**
 * Strict sequential typing — one field at a time, slower pace
 * so viewers can clearly see each value fill (same feel as merchant form).
 */
export const RegisterFormScene: React.FC = () => {
  const frame = useCurrentFrame();

  const nameStart = sec(0.55);
  const nameRate = 5.2;
  const nameDone = nameStart + NAME.length * nameRate + 10;

  const emailStart = nameDone + 12;
  const emailRate = 5.0;
  const emailDone = emailStart + EMAIL.length * emailRate + 10;

  const phoneStart = emailDone + 12;
  const phoneRate = 5.2;
  const phoneDone = phoneStart + PHONE_RAW.length * phoneRate + 10;

  const termsAt = phoneDone + 16;
  const clickAt = termsAt + sec(1.15);

  const typedField = (full: string, start: number, rate: number, end: number) => {
    if (frame < start) return "";
    if (frame >= end) return full;
    const chars = Math.floor((frame - start) / rate);
    return full.slice(0, Math.min(full.length, chars));
  };

  const nameVal = typedField(NAME, nameStart, nameRate, nameDone);
  const emailVal = typedField(EMAIL, emailStart, emailRate, emailDone);
  const phoneRaw = typedField(PHONE_RAW, phoneStart, phoneRate, phoneDone);
  const phoneFormatted = formatPhone(phoneRaw);
  const termsChecked = frame >= termsAt;

  const active: FieldId | null =
    frame >= nameStart && frame < nameDone
      ? "name"
      : frame >= emailStart && frame < emailDone
        ? "email"
        : frame >= phoneStart && frame < phoneDone
          ? "phone"
          : null;

  // Soft glass morph-in — rises through the bloom veil
  const enterT = interpolate(frame, [0, 28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const enterY = interpolate(enterT, [0, 1], [36, 0]);
  const enterScale = interpolate(enterT, [0, 1], [0.94, 1]);
  const enterBlur = interpolate(enterT, [0, 0.55, 1], [16, 4, 0]);
  const enterOp = interpolate(enterT, [0, 0.35, 1], [0, 0.7, 1]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transform: `translateY(${enterY}px) scale(${enterScale})`,
        opacity: enterOp,
        filter: enterBlur > 0.15 ? `blur(${enterBlur}px)` : undefined,
        transformOrigin: "50% 45%",
      }}
    >
      <AuthShell enterFrom="none">
        <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: "#fff", margin: 0 }}>تسجيل حساب جديد</h2>
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", marginTop: 6 }}>أنشئ حسابك الآن واستمتع بخدماتنا</p>
          </div>

          <div
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 12,
              padding: "12px 14px",
              marginBottom: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <span style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", fontWeight: 500, textAlign: "center" }}>
              التحقق بخطوتين — اختر إرسال رمز التفعيل إلى بريدك الإلكتروني أو واتساب
            </span>
            <span style={{ color: COLORS.gold, fontSize: 14 }}>⚠</span>
          </div>

          <FormField placeholder="الاسم الكامل" value={nameVal} icon="user" focused={active === "name"} />
          <FormField placeholder="البريد الإلكتروني" value={emailVal} icon="mail" focused={active === "email"} ltr />
          <PhoneRow countryCode="+966" phoneFormatted={phoneFormatted} focused={active === "phone"} />

          <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 4px", marginBottom: 14 }}>
            <div
              style={{
                width: 22,
                height: 22,
                borderRadius: 4,
                border: `2px solid ${termsChecked ? COLORS.gold : "rgba(255,255,255,0.3)"}`,
                background: termsChecked ? "rgba(168,139,62,0.25)" : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                transform: termsChecked ? "scale(1.05)" : "scale(1)",
              }}
            >
              {termsChecked ? (
                <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke={COLORS.gold400} strokeWidth={3}>
                  <path d="M5 12l5 5L19 7" />
                </svg>
              ) : null}
            </div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", lineHeight: 1.55 }}>
              أوافق على{" "}
              <span style={{ color: COLORS.gold400, textDecoration: "underline", textUnderlineOffset: 4 }}>شروط الخدمة والخصوصية</span>
              {" "}الخاصة بالمنصة.
            </div>
          </div>

          <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 100, y: 80 }}>
            <GoldButton
              label="تسجيل"
              fullWidth
              ready={termsChecked}
              hit={frame >= clickAt && frame < clickAt + 5}
            />
          </LocalClickTarget>

          <div style={{ textAlign: "center", marginTop: 18, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
            <span style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>لديك حساب بالفعل؟ </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: COLORS.gold400 }}>تسجيل الدخول</span>
          </div>
        </div>
      </AuthShell>
    </div>
  );
};
