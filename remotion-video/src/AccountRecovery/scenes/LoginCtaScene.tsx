import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { IconLock, IconPhone, IconStore, IconUser } from "../components/Icons";
import { AuthShell } from "../components/WizardUI";
import { LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

/** Real LoginPage recovery CTA — tabs + method + gold lock button. */
export const LoginCtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const clickAt = sec(2.8);
  const dim = frame >= sec(1.6);

  return (
    <AbsoluteFill style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, background: COLORS.panel }}>
      <AuthShell width={380}>
        <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
          <div
            style={{
              display: "flex",
              gap: 4,
              marginBottom: 14,
              padding: 4,
              borderRadius: 10,
              background: "rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 8,
                background: COLORS.gold,
                color: "#fff",
                fontWeight: 700,
                fontSize: 13,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                boxShadow: "0 4px 14px rgba(168,139,62,0.35)",
              }}
            >
              <IconUser size={15} color="#fff" />
              عميل
            </div>
            <div
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 8,
                color: "rgba(255,255,255,0.5)",
                fontWeight: 700,
                fontSize: 13,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <IconStore size={15} color="rgba(255,255,255,0.5)" />
              تاجر
            </div>
          </div>

          <div style={{ textAlign: "center", marginBottom: 12, opacity: dim ? 0.4 : 0.85, filter: dim ? "blur(1px)" : undefined }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#fff" }}>تسجيل الدخول</h2>
          </div>

          <div style={{ display: "flex", gap: 8, marginBottom: 10, opacity: dim ? 0.35 : 0.7, filter: dim ? "blur(1px)" : undefined }}>
            <div
              style={{
                flex: 1,
                padding: "11px 0",
                borderRadius: 12,
                border: `1px solid ${COLORS.gold}`,
                color: COLORS.gold400,
                fontSize: 13,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <IconPhone size={14} color={COLORS.gold400} />
              واتساب
            </div>
            <div
              style={{
                flex: 1,
                padding: "11px 0",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                color: "rgba(255,255,255,0.4)",
                fontSize: 13,
                textAlign: "center",
              }}
            >
              بريد
            </div>
          </div>

          <div
            style={{
              height: 46,
              borderRadius: 12,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)",
              marginBottom: 12,
              opacity: dim ? 0.3 : 0.55,
              filter: dim ? "blur(1px)" : undefined,
            }}
          />

          <div
            style={{
              minHeight: 48,
              borderRadius: 12,
              background: "linear-gradient(90deg, #866D2D, #C4A95C)",
              color: "#fff",
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 14,
              opacity: dim ? 0.3 : 0.7,
              filter: dim ? "blur(1px)" : undefined,
            }}
          >
            دخول
          </div>

          <p style={{ textAlign: "center", fontSize: 12, color: "rgba(255,255,255,0.45)", marginBottom: 8 }}>
            فقدت الوصول للجوال أو الإيميل؟
          </p>

          <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 60, y: 35 }}>
            <div
              style={{
                width: "100%",
                minHeight: 52,
                borderRadius: 12,
                background: "linear-gradient(90deg, #866D2D, #C4A95C)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 15,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                border: "2px solid rgba(196,169,92,0.7)",
                boxShadow:
                  frame >= clickAt && frame < clickAt + 6
                    ? `0 0 30px ${COLORS.goldGlow}`
                    : "0 4px 24px rgba(168,139,62,0.45)",
                transform: `scale(${interpolate(frame, [sec(1.6), sec(2.0)], [1, 1.02], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })})`,
                boxSizing: "border-box",
              }}
            >
              <IconLock size={20} color="#fff" />
              لا أستطيع الوصول إلى حسابي
            </div>
          </LocalClickTarget>
        </div>
      </AuthShell>
    </AbsoluteFill>
  );
};
