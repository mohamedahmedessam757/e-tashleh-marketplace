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

type Beat = "phone" | "otp1" | "verified" | "email" | "otp2" | "done";

/** Case 2 — has phone only → replace email. Cursor presses every real button, beats wait for typing. */
export const Path2Scene: React.FC = () => {
  const frame = useCurrentFrame();

  const phoneClick = sec(2.2);
  const otp1Click = sec(4.3);
  const verClick = sec(5.8);
  const emailClick = sec(9.1);
  const otp2Click = sec(11.2);

  const beat: Beat =
    frame < sec(2.8)
      ? "phone"
      : frame < sec(4.9)
        ? "otp1"
        : frame < sec(6.3)
          ? "verified"
          : frame < sec(9.7)
            ? "email"
            : frame < sec(11.7)
              ? "otp2"
              : "done";

  const phone = "512345678".slice(0, Math.min(9, Math.floor(Math.max(0, frame - sec(0.3)) / 5)));
  const email = "new@email.com".slice(0, Math.min(13, Math.floor(Math.max(0, frame - sec(6.5)) / 5)));
  const otp1 = Math.min(6, Math.floor(Math.max(0, frame - sec(2.95)) / 5));
  const otp2 = Math.min(6, Math.floor(Math.max(0, frame - sec(9.85)) / 5));

  return (
    <AbsoluteFill style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, background: COLORS.panel, fontFamily: FONT_STACK }}>
      <PathBadge label="المسار ٢ · لديك الجوال فقط" frame={frame} from={2} />
      <AuthShell width={420}>
        <RecoveryHeader title="استرجاع حساب التاجر" />

        {beat === "phone" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10, lineHeight: 1.45 }}>
              أدخل رقم الجوال المسجّل لتحديد الحساب. سنرسل رمز التحقق عبر واتساب.
            </p>
            <FieldBox label="رقم الجوال المسجّل" value={phone} focused ltr prefix="+966" />
            <LocalClickTarget frame={frame} clickAt={phoneClick} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="إرسال الرمز" ready={phone.length >= 8} hit={frame >= phoneClick && frame < phoneClick + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "otp1" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10 }}>
              أدخل الرمز المرسل إلى <span style={{ color: COLORS.gold400, fontWeight: 700 }} dir="ltr">+9665••••678</span>
            </p>
            <OtpRow filled={otp1} digits="195273" frame={frame} startAt={sec(2.95)} interval={5} />
            <LocalClickTarget frame={frame} clickAt={otp1Click} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="تحقق" ready={otp1 >= 5} hit={frame >= otp1Click && frame < otp1Click + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "verified" ? (
          <div style={{ textAlign: "center", padding: "8px 0" }}>
            <AnimatedCheckCircle frame={frame} at={sec(5.0)} size={40} />
            <p style={{ color: "#fff", fontWeight: 700, marginTop: 12 }}>تم التحقق من هويتك بنجاح.</p>
            <div style={{ marginTop: 14 }}>
              <LocalClickTarget frame={frame} clickAt={verClick} fromOffset={{ x: 120, y: 80 }}>
                <PrimaryGold label="متابعة" ready hit={frame >= verClick && frame < verClick + 5} />
              </LocalClickTarget>
            </div>
          </div>
        ) : null}

        {beat === "email" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10, lineHeight: 1.45 }}>
              أدخل البريد الإلكتروني الجديد الذي ترغب في إضافته بدلاً من البريد الإلكتروني القديم.
            </p>
            <FieldBox label="البريد الإلكتروني الجديد" value={email} focused ltr />
            <LocalClickTarget frame={frame} clickAt={emailClick} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="إرسال الرمز" ready={email.includes("@")} hit={frame >= emailClick && frame < emailClick + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "otp2" ? (
          <>
            <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10 }}>
              أدخل الرمز المرسل إلى <span style={{ color: COLORS.gold400, fontWeight: 700 }} dir="ltr">n***@email.com</span>
            </p>
            <OtpRow filled={otp2} digits="604812" frame={frame} startAt={sec(9.85)} interval={5} />
            <LocalClickTarget frame={frame} clickAt={otp2Click} fromOffset={{ x: 120, y: 80 }}>
              <PrimaryGold label="تأكيد التحديث" ready={otp2 >= 5} hit={frame >= otp2Click && frame < otp2Click + 5} />
            </LocalClickTarget>
          </>
        ) : null}

        {beat === "done" ? (
          <div
            style={{
              textAlign: "center",
              opacity: interpolate(frame, [sec(11.7), sec(12.1)], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            <AnimatedCheckCircle frame={frame} at={sec(11.8)} size={44} />
            <p style={{ color: "#fff", fontWeight: 700, marginTop: 12, lineHeight: 1.45 }}>
              تم تحديث البريد الإلكتروني بنجاح.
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