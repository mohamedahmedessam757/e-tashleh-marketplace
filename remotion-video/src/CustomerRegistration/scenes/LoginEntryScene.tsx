import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { LocalClickTarget, GoldButton } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/** Exact LoginPage — cursor lands on سجل الآن */
export const LoginEntryScene: React.FC = () => {
  const frame = useCurrentFrame();
  const clickAt = sec(4.6);
  const methodOp = interpolate(frame, [sec(0.3), sec(0.9)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const registerOp = interpolate(frame, [sec(2.4), sec(3.1)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const registerPulse = frame >= sec(3.2) ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;

  // Soft dissolve after click — scale into glow, blur, lift (no harsh 3D flip)
  const exitT = frame >= clickAt
    ? interpolate(frame, [clickAt, clickAt + 28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;
  const exitScale = interpolate(exitT, [0, 1], [1, 1.06]);
  const exitY = interpolate(exitT, [0, 1], [0, -18]);
  const exitBlur = interpolate(exitT, [0, 1], [0, 14]);
  const exitOp = interpolate(exitT, [0, 0.55, 1], [1, 0.55, 0]);
  const pillBloom = interpolate(exitT, [0, 0.4, 1], [0, 1.4, 2.2], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transform: `translateY(${exitY}px) scale(${exitScale})`,
        opacity: exitOp,
        filter: exitBlur > 0.2 ? `blur(${exitBlur}px)` : undefined,
        transformOrigin: "50% 78%",
      }}
    >
      <AuthShell enterFrom="scale">
        <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <h2 style={{ fontSize: 24, fontWeight: 700, color: "#fff", margin: 0 }}>عميل</h2>
            <p style={{ fontSize: 14, color: "rgba(255,255,255,0.6)", marginTop: 8 }}>أهلاً بك مجدداً</p>
          </div>

          <div
            style={{
              background: "rgba(255,255,255,0.05)",
              borderRadius: 12,
              padding: 16,
              border: "1px solid rgba(255,255,255,0.1)",
              marginBottom: 20,
              opacity: methodOp,
            }}
          >
            <label style={{ display: "block", fontSize: 13, color: "#E8D8A8", marginBottom: 12, fontWeight: 500 }}>
              اختر وسيلة استلام كود التفعيل:
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <RadioRow label="استلام الكود عبر واتساب" active />
              <RadioRow label="استلام الكود عبر الإيميل" active={false} />
            </div>
          </div>

          <div style={{ textAlign: "center", marginBottom: 12, direction: "ltr" }}>
            <div style={{ fontSize: 12, color: "rgba(232,216,168,0.5)", marginBottom: 4 }}>رقم الجوال</div>
            <div style={{ fontSize: 20, fontFamily: "monospace", fontWeight: 700, letterSpacing: "0.12em", color: "rgba(255,255,255,0.2)" }}>
              +966 5 XX XX XX XX
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, direction: "ltr", marginBottom: 20 }}>
            <div
              style={{
                width: "32%",
                minWidth: 100,
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 12,
                padding: "14px 10px",
                color: "#fff",
                fontSize: 13,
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
                padding: "14px 14px 14px 44px",
                position: "relative",
                color: "rgba(255,255,255,0.15)",
                fontFamily: "monospace",
                fontSize: 16,
                letterSpacing: "0.08em",
              }}
            >
              <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: COLORS.gold }}>☎</span>
              5 XX XX XX XX
            </div>
          </div>

          <GoldButton label="دخول" fullWidth ready={frame >= sec(1.2)} />

          <div style={{ marginTop: 18, textAlign: "center" }}>
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginBottom: 8 }}>فقدت الوصول للجوال أو الإيميل؟</p>
            <div
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: 12,
                background: `linear-gradient(90deg, ${COLORS.gold600}, ${COLORS.gold400})`,
                color: "#fff",
                fontWeight: 700,
                fontSize: 14,
                border: "2px solid rgba(196,169,92,0.7)",
                boxSizing: "border-box",
              }}
            >
              🔒 لا أستطيع الوصول إلى حسابي
            </div>
          </div>

          <div
            style={{
              textAlign: "center",
              marginTop: 22,
              paddingTop: 18,
              borderTop: "1px solid rgba(255,255,255,0.05)",
              opacity: registerOp,
            }}
          >
            <span style={{ display: "block", fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 10 }}>ليس لديك حساب؟</span>
            <LocalClickTarget frame={frame} clickAt={clickAt} style={{ display: "inline-block" }} fromOffset={{ x: 90, y: 70 }}>
              <span
                style={{
                  display: "inline-block",
                  fontSize: 13,
                  fontWeight: 700,
                  color: COLORS.gold400,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  padding: "8px 24px",
                  borderRadius: 999,
                  border: "1px solid rgba(168,139,62,0.3)",
                  background: `rgba(168,139,62,${0.08 + registerPulse * 0.12})`,
                  boxShadow:
                    exitT > 0
                      ? `0 0 ${28 + pillBloom * 40}px rgba(196,169,92,${0.35 + exitT * 0.45})`
                      : registerPulse > 0
                        ? `0 0 ${16 + registerPulse * 20}px ${COLORS.goldGlow}`
                        : "none",
                  transform: `scale(${(1 + registerPulse * 0.04) * (1 + exitT * 0.35)})`,
                }}
              >
                سجل الآن
              </span>
            </LocalClickTarget>
          </div>
        </div>
      </AuthShell>
    </div>
  );
};

const RadioRow: React.FC<{ label: string; active: boolean }> = ({ label, active }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
    <div
      style={{
        width: 20,
        height: 20,
        borderRadius: "50%",
        border: `1px solid ${active ? COLORS.gold : "rgba(255,255,255,0.3)"}`,
        background: active ? COLORS.gold : "transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {active ? <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#000" }} /> : null}
    </div>
    <span style={{ fontSize: 14, color: active ? "#fff" : "rgba(255,255,255,0.6)" }}>{label}</span>
  </div>
);
