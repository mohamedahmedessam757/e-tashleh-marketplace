import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { RoleSelectScene } from "./RoleSelectScene";
import { LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/**
 * Pixel-faithful recreation of CustomerShippingNotice (PolicyNoticeDialog):
 * the modal that appears when the customer button is clicked on the landing page.
 * Prohibited-for-shipping parts (red cards) + non-returnable products (gold cards)
 * + "فهمت، متابعة" confirm button.
 */

const PROHIBITED = [
  "زجاج السيارات",
  "أحزمة الأمان",
  "الوسائد الهوائية",
  "أنظمة الفرامل وأجزاؤها",
  "البطاريات السائلة",
  "الكفرات المستعملة",
  "الأسلاك والضفائر الكهربائية",
  "القطع المقلدة والقطع غير الأصلية",
  "المنتجات الممنوعة في بلدك أو تحتاج لتصاريح.",
];

const NON_RETURNABLE = [
  "القطع الكهربائية",
  "الأفياش",
  "السيور",
  "المنتجات التي جرى استخدامها او تعديلها او تلفها او تضررها",
];

const MODAL_SCALE = 1.0;

/** CustomerShippingNotice — cursor lands on "فهمت، متابعة" */
export const ShippingNoticeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clickAt = sec(3.4);

  const dim = interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const snap = spring({ frame: frame - 2, fps, config: { damping: 17, stiffness: 170, mass: 0.8 } });
  const modalY = interpolate(snap, [0, 1], [90, 0]);
  const modalScale = interpolate(snap, [0, 1], [0.92, 1]) * MODAL_SCALE;
  const modalOp = interpolate(frame, [2, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* Dimmed landing page behind the dialog */}
      <div style={{ position: "absolute", inset: 0 }}>
        <RoleSelectScene frozen />
      </div>
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(6px)", opacity: dim }} />

      {/* Dialog — PolicyNoticeDialog */}
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            width: 512,
            maxHeight: 704,
            display: "flex",
            flexDirection: "column",
            borderRadius: 24,
            border: "1px solid rgba(168,139,62,0.3)",
            background: "#1A1814",
            boxShadow: "0 40px 90px rgba(0,0,0,0.7)",
            opacity: modalOp,
            transform: `translateY(${modalY}px) scale(${modalScale})`,
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 12,
              padding: 20,
              borderBottom: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  flexShrink: 0,
                  borderRadius: "50%",
                  background: "rgba(168,139,62,0.15)",
                  border: "1px solid rgba(168,139,62,0.4)",
                  color: COLORS.gold400,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke={COLORS.gold400} strokeWidth={2}>
                  <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                </svg>
              </div>
              <h2 style={{ fontSize: 18, fontWeight: 900, color: "#fff", margin: 0, lineHeight: 1.4 }}>
                القطع المحظورة للشحن إلى السعودية:
              </h2>
            </div>
            {/* CloseIconButton — glowing red X */}
            <div
              style={{
                width: 40,
                height: 40,
                flexShrink: 0,
                borderRadius: 12,
                background: "rgba(239,68,68,0.15)",
                color: "rgba(248,113,113,1)",
                border: "1px solid rgba(239,68,68,0.4)",
                boxShadow: "0 0 14px rgba(239,68,68,0.45)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </div>
          </div>

          {/* Body */}
          <div style={{ flex: 1, minHeight: 0, padding: 20, overflow: "hidden" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {PROHIBITED.map((item, i) => {
                const s = spring({ frame: frame - 8 - i * 2, fps, config: { damping: 16, stiffness: 140 } });
                return (
                  <div
                    key={item}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      borderRadius: 12,
                      border: "1px solid rgba(239,68,68,0.2)",
                      background: "rgba(239,68,68,0.05)",
                      padding: "10px 14px",
                      fontSize: 13.5,
                      color: "rgba(255,255,255,0.85)",
                      lineHeight: 1.5,
                      opacity: s,
                      transform: `translateY(${interpolate(s, [0, 1], [8, 0])}px)`,
                    }}
                  >
                    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="rgba(248,113,113,1)" strokeWidth={2} style={{ flexShrink: 0, marginTop: 2 }}>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M5.6 5.6l12.8 12.8" />
                    </svg>
                    <span>{item}</span>
                  </div>
                );
              })}
            </div>

            <h3
              style={{
                marginTop: 18,
                marginBottom: 8,
                fontSize: 13.5,
                fontWeight: 900,
                color: COLORS.gold400,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke={COLORS.gold400} strokeWidth={2}>
                <path d="M7 7h10v6a5 5 0 0 1-10 0V7z" />
                <path d="M7 8H4a3 3 0 0 0 3 3" />
                <path d="M17 8h3a3 3 0 0 1-3 3" />
                <path d="M10 20h4" />
                <path d="M12 13v7" />
                <path d="M8 3h8" />
              </svg>
              المنتجات الغير قابلة للإرجاع:
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {NON_RETURNABLE.map((item, i) => {
                const s = spring({ frame: frame - 28 - i * 2, fps, config: { damping: 16, stiffness: 140 } });
                return (
                  <div
                    key={item}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      borderRadius: 12,
                      border: "1px solid rgba(168,139,62,0.2)",
                      background: "rgba(168,139,62,0.05)",
                      padding: "10px 14px",
                      fontSize: 13.5,
                      color: "rgba(255,255,255,0.85)",
                      lineHeight: 1.5,
                      opacity: s,
                      transform: `translateY(${interpolate(s, [0, 1], [8, 0])}px)`,
                    }}
                  >
                    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke={COLORS.gold400} strokeWidth={2} style={{ flexShrink: 0, marginTop: 2 }}>
                      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
                      <path d="M21 3v5h-5" />
                      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
                      <path d="M3 21v-5h5" />
                    </svg>
                    <span>{item}</span>
                  </div>
                );
              })}
            </div>

            <p style={{ marginTop: 14, fontSize: 11, color: "rgba(255,255,255,0.5)" }}>تطبق الشروط والاحكام.</p>
          </div>

          {/* Footer */}
          <div style={{ padding: 20, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
            <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 150, y: 110 }}>
              <button
                style={{
                  width: "100%",
                  borderRadius: 12,
                  padding: "12px 0",
                  fontWeight: 900,
                  fontSize: 15,
                  color: "#1A1814",
                  background: "linear-gradient(135deg, #D9BE6F, #A88B3E)",
                  border: "none",
                  cursor: "pointer",
                  fontFamily: FONT_STACK,
                  transform: frame >= clickAt && frame < clickAt + 5 ? "scale(0.97)" : "scale(1)",
                }}
              >
                فهمت، متابعة
              </button>
            </LocalClickTarget>
          </div>
        </div>
      </div>
    </div>
  );
};