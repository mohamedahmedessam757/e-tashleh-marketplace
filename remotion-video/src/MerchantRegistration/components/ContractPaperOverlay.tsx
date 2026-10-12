import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_STACK } from "../timeline";

const CONTRACT_BODY = `عقد الشراكة مع ELLIPP FZ LLC

الطرف الأول: ELLIPP FZ LLC
الطرف الثاني: مؤسسة النور للسيارات — يمثلها محمد أحمد

البند (1): يلتزم الطرف الثاني بتقديم قطع غيار سيارات أصلية أو مطابقة للمواصفات المعتمدة على منصة إي تشليح، مع ضمان صحة بيانات السجل التجاري والرخصة والهوية والآيبان وخطاب التفويض.

البند (2): يلتزم الطرف الثاني بالتسليم خلال المدد المتفق عليها، وبالرد على طلبات العملاء عبر النظام وفق سياسات الجودة والسلامة المعتمدة.

البند (3): تحتفظ المنصة بحق مراجعة المستندات وتفعيل أو إيقاف المتجر بناءً على نتائج التحقق، دون الإخلال بالتزامات الطرف الثاني القانونية.

البند (4): يقر الطرف الثاني بصحة جميع البيانات المدخلة في هذا العقد، وبموافقته على الشروط والأحكام وسياسة الخصوصية الخاصة بالمنصة.

البند (5): يسري هذا العقد من تاريخ التوقيع ويخضع لأنظمة دولة الإمارات / المنطقة المتفق عليها بين الطرفين.`;

/**
 * Pop-out contract paper — same creative language as GPS map overlay.
 */
export const ContractPaperOverlay: React.FC<{
  visibleFrom: number;
  visibleUntil: number;
}> = ({ visibleFrom, visibleUntil }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (frame < visibleFrom - 2 || frame > visibleUntil + 8) return null;

  const enter = spring({
    frame: Math.max(0, frame - visibleFrom),
    fps,
    config: { damping: 14, stiffness: 95, mass: 0.7 },
  });
  const exitT =
    frame >= visibleUntil
      ? interpolate(frame, [visibleUntil, visibleUntil + 14], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const opacity = interpolate(enter, [0, 1], [0, 1]) * (1 - exitT);
  const scale = interpolate(enter, [0, 1], [0.72, 1]) * interpolate(exitT, [0, 1], [1, 0.88]);
  const rotY = interpolate(enter, [0, 1], [18, 0]) + interpolate(exitT, [0, 1], [0, -10]);
  const scrollY = interpolate(frame, [visibleFrom + 10, visibleUntil - 8], [0, -160], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 30,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: `rgba(15,14,12,${0.62 * opacity})`,
        opacity,
        pointerEvents: "none",
        perspective: 1400,
      }}
    >
      <div
        style={{
          width: 640,
          height: 460,
          transform: `scale(${scale}) rotateY(${rotY}deg) rotateX(${interpolate(enter, [0, 1], [8, 2])}deg)`,
          transformStyle: "preserve-3d",
          borderRadius: 18,
          background: "linear-gradient(165deg, #2a261f 0%, #1a1814 55%, #141210 100%)",
          border: "1px solid rgba(196,169,92,0.35)",
          boxShadow:
            "0 40px 100px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04), inset 0 1px 0 rgba(255,255,255,0.08)",
          overflow: "hidden",
          fontFamily: FONT_STACK,
          direction: "rtl",
          position: "relative",
        }}
      >
        {/* Paper top gold bar */}
        <div
          style={{
            height: 4,
            background: `linear-gradient(90deg, transparent, ${COLORS.gold400}, transparent)`,
          }}
        />

        <div style={{ padding: "18px 22px 14px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <div style={{ fontSize: 11, color: COLORS.gold400, letterSpacing: "0.12em", fontWeight: 700 }}>
            ELLIPP FZ LLC · E-TASHLEH
          </div>
          <h3 style={{ margin: "6px 0 0", fontSize: 20, fontWeight: 800, color: "#fff" }}>
            عقد الشراكة مع ELLIPP FZ LLC
          </h3>
        </div>

        <div style={{ height: 300, overflow: "hidden", padding: "14px 22px", position: "relative" }}>
          <div
            style={{
              transform: `translateY(${scrollY}px)`,
              whiteSpace: "pre-wrap",
              fontSize: 13,
              lineHeight: 1.85,
              color: "rgba(255,255,255,0.88)",
            }}
          >
            {CONTRACT_BODY}
          </div>
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: 48,
              background: "linear-gradient(transparent, #1a1814)",
              pointerEvents: "none",
            }}
          />
        </div>

        {/* Wax seal */}
        <div
          style={{
            position: "absolute",
            left: 28,
            bottom: 22,
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: `radial-gradient(circle at 35% 30%, ${COLORS.gold400}, ${COLORS.gold600})`,
            border: "2px solid rgba(255,255,255,0.25)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 10,
            fontWeight: 900,
            color: "#1a1814",
            boxShadow: "0 8px 20px rgba(168,139,62,0.45)",
            transform: `scale(${spring({
              frame: Math.max(0, frame - visibleFrom - 20),
              fps,
              config: { damping: 10, stiffness: 140 },
            })})`,
          }}
        >
          ختم
        </div>
      </div>
    </div>
  );
};
