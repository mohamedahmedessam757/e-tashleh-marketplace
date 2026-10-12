import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck } from "../../OrderJourney/components/Icons";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const PATH = ["تجهيز", "قيد المطابقة", "مطابقة", "جاهزة للشحن", "انشحنت"];
const BRANCH = ["غير مطابقة", "تصحيح ٤٨ س", "إعادة الفحص"];

/** Closing ribbon of the statuses the customer actually sees. */
export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const title = spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 130 } });
  const line = interpolate(frame, [sec(0.5), sec(1.6)], [0, 1], cl);
  const btn = spring({ frame: frame - sec(3.6), fps, config: { damping: 14, stiffness: 120 } });
  const shine = ((frame % 90) / 90) * 140 - 20;

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ textAlign: "center", opacity: title, transform: `translateY(${interpolate(title, [0, 1], [20, 0])}px)` }}>
        <div style={{ fontSize: 48, fontWeight: 900 }}>
          قطعتك ما تطلع <span style={{ color: COLORS.gold400 }}>إلا وهي صح</span>
        </div>
        <div style={{ marginTop: 8, fontSize: 18, fontWeight: 700, color: "rgba(255,255,255,0.55)" }}>دورة المطابقة قدامك — من غير أي شغل داخلي</div>
      </div>
      {/* connecting line */}
      <div style={{ position: "relative", height: 0, width: 900 }}>
        <div style={{ position: "absolute", top: -22, left: "50%", transform: "translateX(-50%)", width: `${line * 92}%`, height: 3, borderRadius: 999, background: `linear-gradient(90deg, transparent, ${COLORS.emerald}, ${COLORS.emerald}, transparent)`, boxShadow: `0 0 14px ${COLORS.emerald}66` }} />
      </div>
      <div style={{ display: "flex", gap: 14 }}>
        {PATH.map((label, i) => {
          const pop = spring({ frame: frame - sec(0.4 + i * 0.24), fps, config: { damping: 12, stiffness: 150 } });
          return (
            <div key={label} style={{ opacity: pop, transform: `translateY(${interpolate(pop, [0, 1], [18, 0])}px)`, width: 152, padding: "16px 10px", borderRadius: 16, textAlign: "center", background: "rgba(255,255,255,0.05)", border: `1px solid ${COLORS.emerald}77`, boxShadow: `0 0 16px ${COLORS.emerald}18` }}>
              <div style={{ width: 28, height: 28, margin: "0 auto 8px", borderRadius: 999, background: COLORS.emerald, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 12px ${COLORS.emerald}66` }}>
                <IconCheck size={14} color="#04281c" strokeWidth={3} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 900 }}>{label}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 12, opacity: interpolate(frame, [sec(1.9), sec(2.5)], [0, 1], cl), transform: `translateY(${interpolate(frame, [sec(1.9), sec(2.5)], [12, 0], cl)}px)` }}>
        {BRANCH.map((label) => (
          <div key={label} style={{ padding: "10px 14px", borderRadius: 999, border: "1px solid rgba(251,191,36,0.55)", color: "#fbbf24", fontWeight: 900, fontSize: 14 }}>{label}</div>
        ))}
        <div style={{ padding: "10px 14px", borderRadius: 999, border: "1px solid rgba(248,113,113,0.55)", color: "#f87171", fontWeight: 900, fontSize: 14 }}>رفض ثانٍ = إلغاء واسترداد</div>
      </div>
      <div style={{ position: "relative", overflow: "hidden", opacity: btn, transform: `translateY(${interpolate(btn, [0, 1], [22, 0])}px)`, padding: "17px 30px", borderRadius: 16, background: `linear-gradient(90deg, ${COLORS.gold}, ${COLORS.gold400})`, fontSize: 21, fontWeight: 900, color: "#241c08", boxShadow: `0 14px 34px ${COLORS.goldGlow}` }}>
        اطلب وارتاح — e-tashleh.net
        <div style={{ position: "absolute", top: -20, bottom: -20, left: `${shine}%`, width: 90, transform: "rotate(14deg)", background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent)" }} />
      </div>
    </AbsoluteFill>
  );
};