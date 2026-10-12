import React from "react";
import { useCurrentFrame } from "remotion";
import { COLORS, FONT_STACK } from "../timeline";

type IconType = "user" | "mail" | "phone" | "store";

const icons: Record<IconType, React.ReactNode> = {
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
  phone: (
    <>
      <path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <circle cx="12" cy="18" r="1" />
    </>
  ),
  store: (
    <>
      <path d="M3 9l1-4h16l1 4" />
      <path d="M4 9v10h16V9" />
      <path d="M9 19v-6h6v6" />
    </>
  ),
};

export const FormField: React.FC<{
  placeholder: string;
  value: string;
  focused?: boolean;
  icon: IconType;
  ltr?: boolean;
  label?: string;
}> = ({ placeholder, value, focused = false, icon, ltr, label }) => {
  const frame = useCurrentFrame();
  const caretVisible = focused && frame % 28 < 14;

  return (
    <div style={{ marginBottom: 12, fontFamily: FONT_STACK, direction: ltr ? "ltr" : "rtl" }}>
      {label ? (
        <label style={{ display: "block", fontSize: 12, color: "#E8D8A8", marginBottom: 6, fontWeight: 500, direction: "rtl", textAlign: "right" }}>
          {label}
        </label>
      ) : null}
      <div style={{ position: "relative" }}>
        <div
          style={{
            position: "absolute",
            top: "50%",
            [ltr ? "left" : "right"]: 14,
            transform: "translateY(-50%)",
            zIndex: 2,
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width={18}
            height={18}
            fill="none"
            stroke={focused ? COLORS.gold : "rgba(255,255,255,0.4)"}
            strokeWidth={1.8}
          >
            {icons[icon]}
          </svg>
        </div>
        <div
          style={{
            background: "rgba(255,255,255,0.05)",
            border: `1px solid ${focused ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
            boxShadow: focused ? `0 0 0 2px rgba(168,139,62,0.25)` : "none",
            borderRadius: 12,
            padding: ltr ? "14px 14px 14px 44px" : "14px 44px 14px 14px",
            minHeight: 50,
            display: "flex",
            alignItems: "center",
            gap: 6,
            boxSizing: "border-box",
          }}
        >
          <span
            style={{
              fontSize: 14,
              color: value ? "#fff" : "rgba(255,255,255,0.4)",
              flex: 1,
              textAlign: ltr ? "left" : "right",
              fontFamily: ltr ? "monospace" : FONT_STACK,
            }}
          >
            {value || placeholder}
          </span>
          {focused ? (
            <div style={{ width: 2, height: 16, background: COLORS.gold400, opacity: caretVisible ? 1 : 0 }} />
          ) : null}
        </div>
      </div>
    </div>
  );
};

export const PhoneRow: React.FC<{ phoneFormatted: string; focused?: boolean }> = ({ phoneFormatted, focused }) => {
  const mask = "5 XX XX XX XX";
  const remainder = mask.slice(phoneFormatted.length);
  return (
    <div style={{ display: "flex", gap: 8, direction: "ltr", marginBottom: 12 }}>
      <div
        style={{
          width: "30%",
          minWidth: 100,
          background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 12,
          padding: "14px 10px",
          color: "#fff",
          fontSize: 13,
          fontFamily: FONT_STACK,
        }}
      >
        🇸🇦 +966
      </div>
      <div
        style={{
          flex: 1,
          position: "relative",
          background: "rgba(255,255,255,0.05)",
          border: `1px solid ${focused ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
          borderRadius: 12,
          padding: "14px 14px 14px 44px",
          minHeight: 50,
          display: "flex",
          alignItems: "center",
          boxSizing: "border-box",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width={18}
          height={18}
          fill="none"
          stroke={focused ? COLORS.gold : "rgba(255,255,255,0.4)"}
          strokeWidth={1.8}
          style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }}
        >
          {icons.phone}
        </svg>
        <span style={{ fontSize: 15, letterSpacing: "0.06em", fontFamily: "monospace", color: phoneFormatted ? "#fff" : "transparent" }}>
          {phoneFormatted || "·"}
        </span>
        <span style={{ fontSize: 15, letterSpacing: "0.06em", fontFamily: "monospace", color: "rgba(255,255,255,0.2)" }}>
          {phoneFormatted.length === 0 ? mask : remainder}
        </span>
      </div>
    </div>
  );
};
