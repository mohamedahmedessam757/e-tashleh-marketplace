import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AnimatedCheckCircle, LocalClickTarget } from "../components/Shared";
import { PathBadge } from "../fx";
import {
  AuthShell,
  FieldBox,
  OtpRow,
  PrimaryGold,
  RecoveryHeader,
} from "../components/WizardUI";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

type Beat = "email" | "otp1" | "verified" | "phone" | "otp2" | "done";

/** Case 1 — has email access → replace phone. Cursor presses every real button, beats wait for typing. */
export const Path1Scene: React.FC = () => {
  const frame = useCurrentFrame();

  const emailClick = sec(3.1);
  const otp1Click = sec(5.2);
  const verClick = sec(6.7);
  const phoneClick = sec(9.3);
  const otp2Click = sec(11.4);

  const beat: Beat =
    frame < sec(3.7)
      ? "email"
      : frame < sec(5.8)
        ? "otp1"
        : frame < sec(7.2)
          ? "verified"
          : frame < sec(9.9)
            ? "phone"
            : frame < sec(11.9)
              ? "otp2"
              : "done";

  // Typing: ~5 frames per character — visible, focused input.
  const email = "user@email.com".slice(
    0,
    Math.min(14, Math.floor(Math.max(0, frame - sec(0.35)) / 5)),
  );
  const phone = "512345678".slice(0, Math.min(9, Math.floor(Math.max(0, frame - sec(7.4)) / 5)));
  const otp1 = Math.min(6, Math.floor(Math.max(0, frame - sec(3.85)) / 5));
  const otp2 = Math.min(6, Math.floor(Math.max(0, frame - sec(10.05)) / 5));

  return (
    <AbsoluteFill style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, background: COLORS.panel, fontFamily: FONT_STACK }}>
      <PathBadge label="المسار ١ · لديك الإيميل" frame={frame} from={2} />
      <AuthShell width={420}>
        <RecoveryHeader title="استرجاع حساب العميل" />

        {beat === "email" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10, lineHeight: 1.45 }}>
              أدخل البريد الإلكتروني المسجّل لتحديد الحساب. سنرسل رمز التحقق إلى هذا البريد.
            </p>
            <FieldBox label="البريد الإلكتروني المسجّل" value={email} focused ltr />
            <LocalClickTarget frame={frame} clickAt={emailClick} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="إرسال الرمز" ready={email.length > 8} hit={frame >= emailClick && frame < emailClick + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "otp1" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10 }}>
              أدخل الرمز المرسل إلى <span style={{ color: COLORS.gold400, fontWeight: 700 }} dir="ltr">u***@email.com</span>
            </p>
            <OtpRow filled={otp1} frame={frame} startAt={sec(3.85)} interval={5} />
            <p style={{ textAlign: "center", fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 10 }}>ينتهي خلال 2:48</p>
            <LocalClickTarget frame={frame} clickAt={otp1Click} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="تحقق" ready={otp1 >= 5} hit={frame >= otp1Click && frame < otp1Click + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "verified" ? (
          <div style={{ textAlign: "center", padding: "8px 0" }}>
            <AnimatedCheckCircle frame={frame} at={sec(5.9)} size={40} />
            <p style={{ color: "#fff", fontWeight: 700, marginTop: 12 }}>تم التحقق من هويتك بنجاح.</p>
            <div style={{ marginTop: 14 }}>
              <LocalClickTarget frame={frame} clickAt={verClick} fromOffset={{ x: 120, y: 80 }}>
                <PrimaryGold label="متابعة" ready hit={frame >= verClick && frame < verClick + 5} />
              </LocalClickTarget>
            </div>
          </div>
        ) : null}

        {beat === "phone" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10, lineHeight: 1.45 }}>
              أدخل رقم الجوال الجديد الذي ترغب في إضافته بدلاً من رقم الجوال القديم.
            </p>
            <FieldBox label="رقم الجوال الجديد" value={phone} focused ltr prefix="+966" />
            <LocalClickTarget frame={frame} clickAt={phoneClick} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="إرسال الرمز" ready={phone.length >= 8} hit={frame >= phoneClick && frame < phoneClick + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "otp2" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10 }}>
              أدخل الرمز المرسل إلى <span style={{ color: COLORS.gold400, fontWeight: 700 }} dir="ltr">+9665••••678</span>
            </p>
            <OtpRow filled={otp2} digits="739104" frame={frame} startAt={sec(10.05)} interval={5} />
            <LocalClickTarget frame={frame} clickAt={otp2Click} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="تأكيد التحديث" ready={otp2 >= 5} hit={frame >= otp2Click && frame < otp2Click + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "done" ? (
          <div
            style={{
              textAlign: "center",
              opacity: interpolate(frame, [sec(11.9), sec(12.3)], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            <AnimatedCheckCircle frame={frame} at={sec(12.0)} size={44} />
            <p style={{ color: "#fff", fontWeight: 700, marginTop: 12, lineHeight: 1.45 }}>
              تم تحديث رقم الجوال بنجاح.
            </p>
            <div style={{ marginTop: 14 }}>
              <PrimaryGold label="تسجيل الدخول" ready />
            </div>
          </div>
        ) : null}
      </AuthShell>
    </AbsoluteFill>
  );
};