import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconMail, IconShieldCheck } from "../components/Icons";
import { AnimatedCheckCircle, LocalClickTarget, PopMark } from "../components/Shared";
import { PathBadge } from "../fx";
import {
  AuthShell,
  FieldBox,
  OtpRow,
  PrimaryGold,
  RecoveryHeader,
} from "../components/WizardUI";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

type Beat = "claim" | "pending" | "mail" | "resume" | "contacts" | "otps" | "done";

/**
 * Case 3 — lost both. USER-FACING ONLY.
 * No admin dashboard. Resume code arrives via email notification metaphor.
 */
export const Path3Scene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const beat: Beat =
    frame < sec(4.5)
      ? "claim"
      : frame < sec(6.0)
        ? "pending"
        : frame < sec(7.5)
          ? "mail"
          : frame < sec(10.5)
            ? "resume"
            : frame < sec(14.6)
              ? "contacts"
              : frame < sec(16.7)
                ? "otps"
                : "done";

  const phone = "512345678".slice(0, Math.min(9, Math.floor(Math.max(0, frame - sec(0.3)) / 4.5)));
  const email = "old@email.com".slice(0, Math.min(12, Math.floor(Math.max(0, frame - sec(1.75)) / 4.5)));
  const token = "rcv_8F3K-91QM".slice(0, Math.min(12, Math.floor(Math.max(0, frame - sec(7.7)) / 4.5)));
  const newPhone = "598765432".slice(0, Math.min(9, Math.floor(Math.max(0, frame - sec(10.7)) / 4.5)));
  const newEmail = "fresh@mail.com".slice(0, Math.min(14, Math.floor(Math.max(0, frame - sec(12.2)) / 3)));
  const otpA = Math.min(6, Math.floor(Math.max(0, frame - sec(14.8)) / 4.5));
  const otpB = Math.min(6, Math.floor(Math.max(0, frame - sec(15.2)) / 4.5));

  const claimClick = sec(3.9);
  const linkClick = sec(5.5);
  const resumeClick = sec(9.9);
  const contactsClick = sec(14.0);
  const otpsClick = sec(16.2);

  const mailEnter = spring({
    frame: Math.max(0, frame - sec(3.25)),
    fps,
    config: { damping: 13, stiffness: 110 },
  });

  return (
    <AbsoluteFill style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, background: COLORS.panel, fontFamily: FONT_STACK }}>
      <PathBadge label="المسار ٣ · فقد الاتنين" frame={frame} from={2} color={COLORS.orange} />

      {beat === "mail" ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            perspective: 1200,
          }}
        >
          <div
            style={{
              width: 420,
              padding: 22,
              borderRadius: 20,
              background: "rgba(26,24,20,0.88)",
              border: "1px solid rgba(168,139,62,0.45)",
              backdropFilter: "blur(18px)",
              boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
              opacity: mailEnter,
              transform: `translateY(${(1 - mailEnter) * 50}px) rotateX(${(1 - mailEnter) * 12}deg) scale(${0.9 + mailEnter * 0.1})`,
              direction: "rtl",
              textAlign: "center",
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                margin: "0 auto 12px",
                borderRadius: 14,
                background: "rgba(168,139,62,0.15)",
                border: "1px solid rgba(168,139,62,0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconMail size={24} color={COLORS.gold400} />
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#fff" }}>وصل رمز الاستكمال لبريدك</div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", marginTop: 8, lineHeight: 1.5 }}>
              بعد اكتمال المراجعة يصلك الرمز على البريد المسجّل — بدون عرض أي لوحة داخلية.
            </div>
            <code
              style={{
                display: "inline-block",
                marginTop: 14,
                padding: "8px 12px",
                borderRadius: 8,
                background: "rgba(0,0,0,0.45)",
                color: COLORS.gold400,
                fontSize: 13,
                fontFamily: "ui-monospace, monospace",
                direction: "ltr",
              }}
            >
              rcv_8F3K-91QM-ETASH
            </code>
          </div>
        </div>
      ) : (
        <AuthShell width={440}>
          <RecoveryHeader title="استرجاع حساب العميل" />

          {beat === "claim" ? (
            <>
              <div
                style={{
                  background: COLORS.orangeSoft,
                  border: "1px solid rgba(249,115,22,0.3)",
                  color: "#fed7aa",
                  fontSize: 11,
                  borderRadius: 12,
                  padding: 11,
                  lineHeight: 1.5,
                  marginBottom: 12,
                }}
              >
                هذه عملية عالية الخطورة. أدخل الجوال والبريد المسجّلين مسبقاً فقط. ستراجع الإدارة الطلب ويُعلَّق السحب
                مؤقتاً.
              </div>
              <FieldBox label="رقم الجوال المسجّل (المدّعى)" value={phone} focused={frame < sec(1.75)} ltr prefix="+966" />
              <FieldBox label="البريد المسجّل" value={email} focused={frame >= sec(1.75)} ltr />
              <LocalClickTarget frame={frame} clickAt={claimClick} fromOffset={{ x: 130, y: 80 }}>
                <PrimaryGold label="إرسال طلب المراجعة" ready={email.length > 8} hit={frame >= claimClick && frame < claimClick + 5} />
              </LocalClickTarget>
            </>
          ) : null}

          {beat === "pending" ? (
            <div style={{ textAlign: "center", padding: "6px 0" }}>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <PopMark frame={frame} at={sec(4.6)}>
                  <IconShieldCheck size={40} color={COLORS.gold400} />
                </PopMark>
              </div>
              <p style={{ color: "#fff", fontWeight: 700, marginTop: 12, fontSize: 16 }}>
                طلب استعادة عالي الخطورة قيد المراجعة
              </p>
              <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>
                تم تعليق السحب حتى انتهاء المراجعة. لا يتم تغيير وسائل الدخول تلقائياً.
              </p>
              <div style={{ marginTop: 12, fontSize: 12, color: COLORS.gold400, textDecoration: "underline" }}>
                <LocalClickTarget frame={frame} clickAt={linkClick} fromOffset={{ x: -120, y: 60 }}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "6px 14px",
                      borderRadius: 8,
                      transform: frame >= linkClick && frame < linkClick + 5 ? "scale(0.95)" : "scale(1)",
                    }}
                  >
                    لدي رمز استكمال بعد الموافقة
                  </span>
                </LocalClickTarget>
              </div>
            </div>
          ) : null}

          {beat === "resume" ? (
            <>
              <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 10, lineHeight: 1.45 }}>
                أدخل رمز الاستكمال الذي وصل إلى بريدك المسجّل بعد موافقة الإدارة.
              </p>
              <FieldBox label="رمز الاستكمال من الإدارة" value={token} focused ltr />
              <LocalClickTarget frame={frame} clickAt={resumeClick} fromOffset={{ x: 130, y: 80 }}>
                <PrimaryGold label="متابعة" ready={token.length >= 10} hit={frame >= resumeClick && frame < resumeClick + 5} />
              </LocalClickTarget>
            </>
          ) : null}

          {beat === "contacts" ? (
            <>
              <div
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 12,
                  padding: 10,
                  marginBottom: 10,
                  fontSize: 12,
                  color: "rgba(255,255,255,0.7)",
                  direction: "ltr",
                  textAlign: "left",
                }}
              >
                <div style={{ color: "rgba(255,255,255,0.4)", marginBottom: 4, direction: "rtl", textAlign: "right" }}>
                  البيانات المسجّلة حالياً (مموّهة)
                </div>
                <div>الجوال: +9665••••678</div>
                <div>البريد: o***@email.com</div>
              </div>
              <FieldBox label="رقم الجوال الجديد" value={newPhone} focused={frame < sec(12.2)} ltr prefix="+966" />
              <FieldBox label="البريد الجديد" value={newEmail} focused={frame >= sec(12.2)} ltr />
              <LocalClickTarget frame={frame} clickAt={contactsClick} fromOffset={{ x: 130, y: 80 }}>
                <PrimaryGold label="إرسال رموز التحقق" ready={newEmail.includes("@")} hit={frame >= contactsClick && frame < contactsClick + 5} />
              </LocalClickTarget>
            </>
          ) : null}

          {beat === "otps" ? (
            <>
              <p style={{ textAlign: "center", fontSize: 11, color: "rgba(255,255,255,0.5)", marginBottom: 6 }}>
                رمز واتساب للجوال الجديد
              </p>
              <OtpRow filled={otpA} digits="381704" frame={frame} startAt={sec(14.8)} interval={4.5} />
              <p style={{ textAlign: "center", fontSize: 11, color: "rgba(255,255,255,0.5)", marginBottom: 6 }}>
                رمز الإيميل الجديد
              </p>
              <OtpRow filled={otpB} digits="926150" frame={frame} startAt={sec(15.2)} interval={4.5} />
              <LocalClickTarget frame={frame} clickAt={otpsClick} fromOffset={{ x: 130, y: 80 }}>
                <PrimaryGold label="تأكيد التحديث" ready={otpA >= 4} hit={frame >= otpsClick && frame < otpsClick + 5} />
              </LocalClickTarget>
            </>
          ) : null}

          {beat === "done" ? (
            <div
              style={{
                textAlign: "center",
                opacity: interpolate(frame, [sec(16.7), sec(17.3)], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              <AnimatedCheckCircle frame={frame} at={sec(16.8)} size={44} />
              <p style={{ color: "#fff", fontWeight: 700, marginTop: 12, lineHeight: 1.45 }}>
                تم تحديث وسائل الدخول بنجاح. يمكنك تسجيل الدخول الآن.
              </p>
              <div style={{ marginTop: 14 }}>
                <PrimaryGold label="تسجيل الدخول" ready />
              </div>
            </div>
          ) : null}
        </AuthShell>
      )}
    </AbsoluteFill>
  );
};
