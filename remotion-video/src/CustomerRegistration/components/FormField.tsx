import React from "react";
import { useCurrentFrame } from "remotion";
import { COLORS, FONT_STACK } from "../timeline";

type IconType = "user" | "mail" | "phone";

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
};

/** Matches CustomerRegister InputField — icon on the right (RTL), glass input */
export const FormField: React.FC<{
  placeholder: string;
  value: string;
  focused?: boolean;
  icon: IconType;
  ltr?: boolean;
}> = ({ placeholder, value, focused = false, icon, ltr }) => {
  const frame = useCurrentFrame();
  const caretVisible = focused && frame % 28 < 14;

  return (
    <div
      style={{
        position: "relative",
        marginBottom: 14,
        fontFamily: FONT_STACK,
        direction: ltr ? "ltr" : "rtl",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "50%",
          [ltr ? "left" : "right"]: 16,
          transform: "translateY(-50%)",
          zIndex: 2,
          pointerEvents: "none",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width={20}
          height={20}
          fill="none"
          stroke={focused ? COLORS.gold : "rgba(255,255,255,0.4)"}
          strokeWidth={1.8}
        >
          {icons[icon]}
        </svg>
      </div>
      <div
        style={{
          width: "100%",
          background: "rgba(255,255,255,0.05)",
          border: `1px solid ${focused ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
          boxShadow: focused ? `0 0 0 2px rgba(168,139,62,0.25)` : "none",
          borderRadius: 12,
          padding: ltr ? "16px 16px 16px 48px" : "16px 48px 16px 16px",
          minHeight: 56,
          display: "flex",
          alignItems: "center",
          gap: 6,
          boxSizing: "border-box",
        }}
      >
        <span
          style={{
            fontSize: 15,
            color: value ? "#fff" : "rgba(255,255,255,0.4)",
            flex: 1,
            textAlign: ltr ? "left" : "right",
            fontFamily: ltr ? "monospace, IBM Plex Sans" : FONT_STACK,
          }}
        >
          {value || placeholder}
        </span>
        {focused ? (
          <div style={{ width: 2, height: 18, background: COLORS.gold400, opacity: caretVisible ? 1 : 0 }} />
        ) : null}
      </div>
    </div>
  );
};

/** Phone row matching Login/Register: country select + masked phone */
export const PhoneRow: React.FC<{
  countryCode: string;
  phoneFormatted: string;
  focused?: boolean;
}> = ({ countryCode, phoneFormatted, focused }) => {
  const mask = "5 XX XX XX XX";
  const remainder = mask.slice(phoneFormatted.length);

  return (
    <div style={{ display: "flex", gap: 8, direction: "ltr", marginBottom: 14 }}>
      <div
        style={{
          width: "32%",
          minWidth: 110,
          background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 12,
          padding: "16px 12px",
          color: "#fff",
          fontSize: 14,
          fontFamily: FONT_STACK,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span>🇸🇦 {countryCode}</span>
        <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 10 }}>▼</span>
      </div>
      <div
        style={{
          flex: 1,
          position: "relative",
          background: focused ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.05)",
          border: `1px solid ${focused ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
          borderRadius: 12,
          padding: "16px 16px 16px 48px",
          minHeight: 56,
          display: "flex",
          alignItems: "center",
          boxSizing: "border-box",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width={20}
          height={20}
          fill="none"
          stroke={focused ? COLORS.gold : "rgba(255,255,255,0.4)"}
          strokeWidth={1.8}
          style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)" }}
        >
          {icons.phone}
        </svg>
        <span style={{ fontSize: 17, letterSpacing: "0.08em", fontFamily: "monospace", color: phoneFormatted ? "#fff" : "transparent" }}>
          {phoneFormatted || "·"}
        </span>
        <span style={{ fontSize: 17, letterSpacing: "0.08em", fontFamily: "monospace", color: "rgba(255,255,255,0.2)" }}>
          {phoneFormatted.length === 0 ? mask : remainder}
        </span>
      </div>
    </div>
  );
};
