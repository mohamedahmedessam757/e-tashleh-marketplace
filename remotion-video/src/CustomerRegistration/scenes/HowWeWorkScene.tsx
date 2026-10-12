import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { LocalClickTarget, GoldButton } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/**
 * Pixel-faithful recreation of HowWeWorkScreen.tsx — the screen customers land on
 * after clicking "طلبات القطع للعملاء" on the current landing page.
 * Feature list + "كيف نعمل" outline button + "انتقل للطلب الآن" gold button.
 */

const FEATURES: { text: string; color: string; icon: React.ReactNode; isLink?: boolean }[] = [
  {
    text: "قطع غيار أصلية مستعملة (غير مجددة أو معاد إصلاحها)",
    color: "rgba(156,163,175,1)",
    icon: (
      <>
        <path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6l-2.8 2.8-2.1-2.1 2.9-2.7z" />
      </>
    ),
  },
  {
    text: "توصيل للخليج مع إمكانية الإرجاع والاستبدال",
    color: "rgba(251,146,60,1)",
    icon: (
      <>
        <rect x="2" y="7" width="13" height="10" rx="1" />
        <path d="M15 10h4l3 3v4h-7" />
        <circle cx="6" cy="19" r="1.6" />
        <circle cx="18" cy="19" r="1.6" />
      </>
    ),
  },
  {
    text: "الدفع آمن - لا تُصرف المبالغ للبائع إلا بعد استلامك القطعة والتأكد منها",
    color: "rgba(234,179,8,1)",
    icon: (
      <>
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <circle cx="12" cy="12.5" r="3" />
      </>
    ),
  },
  {
    text: "افحص قطعتك بالفيديو والصور مباشرة مع المتجر",
    color: "rgba(156,163,175,1)",
    icon: (
      <>
        <rect x="3" y="6" width="13" height="12" rx="2" />
        <path d="M16 10l5-3v10l-5-3" />
      </>
    ),
  },
  {
    text: "نوثّق المعاينة ونراجعها قبل الشحن لضمان التطابق",
    color: "rgba(212,212,216,1)",
    icon: (
      <>
        <path d="M9 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7l4-4z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
  },
  {
    text: "ضمان الشحن في الوقت المحدد وسياسة إرجاع سهلة",
    color: "rgba(34,197,94,1)",
    icon: <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />,
  },
  {
    text: "تُطبق الشروط والأحكام",
    color: "rgba(212,212,216,1)",
    isLink: true,
    icon: (
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
        <path d="M14 3v5h5" />
      </>
    ),
  },
];

/** HowWeWorkScreen — cursor lands on "انتقل للطلب الآن" */
export const HowWeWorkScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clickAt = sec(4.1);

  const enterT = interpolate(frame, [0, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const enterY = interpolate(enterT, [0, 1], [30, 0]);
  const enterScale = interpolate(enterT, [0, 1], [0.95, 1]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: COLORS.panel,
        fontFamily: FONT_STACK,
        direction: "rtl",
        overflow: "hidden",
        display: "flex",
        justifyContent: "center",
      }}
    >
      {/* Background grid — matches HowWeWorkScreen */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          pointerEvents: "none",
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 0%, rgba(168,139,62,0.1), transparent 60%)" }} />

      <div style={{ transform: `translateY(${enterY}px) scale(${enterScale})`, opacity: enterT, width: "100%" }}>
        <div style={{ maxWidth: 860, margin: "0 auto", padding: "56px 40px 0", position: "relative", zIndex: 1 }}>
          {/* Header */}
          <h1
            style={{
              fontSize: 30,
              fontWeight: 700,
              color: "#fff",
              textAlign: "center",
              margin: 0,
              lineHeight: 1.5,
              opacity: spring({ frame: frame - 2, fps, config: { damping: 14, stiffness: 90 } }),
            }}
          >
            معنا... تشاليح الإمارات توصلك وفلوسك بأمان 🚗
          </h1>

          {/* Features list */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 30 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 640, maxWidth: "100%" }}>
              {FEATURES.map((f, i) => {
                const s = spring({ frame: frame - 10 - i * 6, fps, config: { damping: 15, stiffness: 110 } });
                return (
                  <div
                    key={f.text}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 22,
                      padding: "10px 12px",
                      borderRadius: 12,
                      opacity: s,
                      transform: `translateY(${interpolate(s, [0, 1], [12, 0])}px)`,
                    }}
                  >
                    <div style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", width: 30 }}>
                      <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke={f.color} strokeWidth={1.5}>
                        {f.icon}
                      </svg>
                    </div>
                    <div style={{ color: "rgba(255,255,255,0.9)", fontSize: 16.5, lineHeight: 1.6, fontWeight: 500, textAlign: "right" }}>
                      {f.isLink ? (
                        <span style={{ borderBottom: "1px solid rgba(255,255,255,0.3)", paddingBottom: 2 }}>{f.text}</span>
                      ) : (
                        f.text
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 18,
              marginTop: 34,
              opacity: spring({ frame: frame - 50, fps, config: { damping: 14, stiffness: 90 } }),
            }}
          >
            <div
              style={{
                padding: "14px 32px",
                background: "transparent",
                border: `1px solid rgba(168,139,62,0.5)`,
                color: COLORS.gold400,
                borderRadius: 12,
                fontWeight: 700,
                fontSize: 16,
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <svg viewBox="0 0 24 24" width={19} height={19} fill="none" stroke={COLORS.gold400} strokeWidth={2}>
                <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
                <path d="M14 3v5h5" />
              </svg>
              كيف نعمل
            </div>

            <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 130, y: 90 }}>
              <GoldButton label="انتقل للطلب الآن" style={{ padding: "14px 40px", fontSize: 16 }} />
            </LocalClickTarget>
          </div>
        </div>

        {/* Footer strip — simplified LandingFooter */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 54,
            borderTop: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(26,24,20,0.9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 26,
            fontSize: 11,
            color: "rgba(255,255,255,0.4)",
          }}
        >
          <span>الرئيسية</span>
          <span>من نحن</span>
          <span>الأسئلة الشائعة</span>
          <span>تواصل معنا</span>
          <span style={{ color: "rgba(255,255,255,0.25)" }}>© إي تشليح</span>
        </div>
      </div>
    </div>
  );
};