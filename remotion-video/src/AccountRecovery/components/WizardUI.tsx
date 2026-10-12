import React from "react";
import { Img, interpolate, staticFile } from "remotion";
import { COLORS, FONT_STACK } from "../timeline";
import { IconLock } from "./Icons";

/** Faithful AuthLayout + wizard cardShell chrome. */
export const AuthShell: React.FC<{
  children: React.ReactNode;
  width?: number;
}> = ({ children, width = 420 }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "18px 24px",
      direction: "rtl",
      fontFamily: FONT_STACK,
      overflow: "hidden",
    }}
  >
    <div style={{ width: "100%", maxWidth: width, position: "relative", zIndex: 1 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "rgba(255,255,255,0.6)",
            fontSize: 13,
            padding: "7px 12px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.04)",
          }}
        >
          <span>→</span>
          <span>عودة</span>
        </div>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            background: "rgba(255,255,255,0.1)",
            border: "1px solid rgba(255,255,255,0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backdropFilter: "blur(8px)",
          }}
        >
          <Img
            src={staticFile("logo.webp")}
            style={{ width: 28, height: 28, objectFit: "contain", filter: "brightness(0) invert(1)" }}
          />
        </div>
        <div
          style={{
            padding: "6px 12px",
            borderRadius: 999,
            border: "1px solid rgba(255,255,255,0.12)",
            color: "rgba(255,255,255,0.55)",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          AR
        </div>
      </div>

      <div
        style={{
          background: "rgba(26,24,20,0.82)",
          backdropFilter: "blur(18px)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 22,
          padding: "16px 18px",
          position: "relative",
          overflow: "hidden",
          boxShadow: "0 28px 70px rgba(0,0,0,0.5)",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            background: "linear-gradient(90deg, transparent, rgba(168,139,62,0.5), transparent)",
            opacity: 0.55,
          }}
        />
        {children}
      </div>

      <div
        style={{
          marginTop: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          fontSize: 10,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.28)",
          fontFamily: "ui-monospace, monospace",
        }}
      >
        <div style={{ width: 7, height: 7, borderRadius: 999, background: "#22c55e" }} />
        Secure 256-bit SSL Connection
      </div>
    </div>
  </div>
);

export const RecoveryHeader: React.FC<{ title?: string }> = ({
  title = "استرجاع حساب العميل",
}) => (
  <div style={{ textAlign: "center", marginBottom: 14 }}>
    <div
      style={{
        width: 44,
        height: 44,
        margin: "0 auto 10px",
        borderRadius: 14,
        background: "rgba(168,139,62,0.15)",
        border: "1px solid rgba(168,139,62,0.3)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <IconLock size={20} color={COLORS.gold400} />
    </div>
    <h1 style={{ fontSize: 19, fontWeight: 700, color: "#fff", margin: 0 }}>{title}</h1>
    <p style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: 7, lineHeight: 1.45 }}>
      حماية الحسابات وأموال العملاء هي أولويتنا
    </p>
  </div>
);

export const YesNoRow: React.FC<{
  yesHit?: boolean;
  noHit?: boolean;
  highlight?: "yes" | "no" | null;
}> = ({ yesHit, noHit, highlight }) => (
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
    <div
      style={{
        minHeight: 48,
        borderRadius: 12,
        border: `1px solid ${highlight === "yes" ? "rgba(168,139,62,0.55)" : "rgba(168,139,62,0.4)"}`,
        background: highlight === "yes" ? "rgba(168,139,62,0.28)" : "rgba(168,139,62,0.15)",
        color: "#fde68a",
        fontWeight: 700,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transform: yesHit ? "scale(0.96)" : "scale(1)",
        boxShadow: yesHit ? `0 0 22px ${COLORS.goldGlow}` : "none",
      }}
    >
      نعم
    </div>
    <div
      style={{
        minHeight: 48,
        borderRadius: 12,
        border: `1px solid ${highlight === "no" ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.15)"}`,
        background: highlight === "no" ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)",
        color: "rgba(255,255,255,0.85)",
        fontWeight: 700,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transform: noHit ? "scale(0.96)" : "scale(1)",
        boxShadow: noHit ? "0 0 18px rgba(255,255,255,0.15)" : "none",
      }}
    >
      لا
    </div>
  </div>
);

export const PrimaryGold: React.FC<{
  label: string;
  hit?: boolean;
  ready?: boolean;
}> = ({ label, hit, ready = true }) => (
  <div
    style={{
      width: "100%",
      minHeight: 48,
      borderRadius: 12,
      background: "linear-gradient(90deg, #A88B3E, #C4A95C)",
      color: "#000",
      fontWeight: 700,
      fontSize: 15,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      opacity: ready ? 1 : 0.45,
      transform: hit ? "scale(0.96)" : "scale(1)",
      boxShadow: hit ? `0 0 28px ${COLORS.goldGlow}` : "0 4px 18px rgba(168,139,62,0.3)",
    }}
  >
    {label}
  </div>
);

export const FieldBox: React.FC<{
  label: string;
  value: string;
  focused?: boolean;
  ltr?: boolean;
  prefix?: string;
}> = ({ label, value, focused, ltr, prefix }) => (
  <div style={{ marginBottom: 10 }}>
    <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginBottom: 5, textAlign: "start" }}>{label}</div>
    <div
      style={{
        minHeight: 46,
        borderRadius: 12,
        background: "rgba(0,0,0,0.4)",
        border: `1px solid ${focused ? COLORS.gold : "rgba(255,255,255,0.15)"}`,
        boxShadow: focused ? "0 0 0 2px rgba(168,139,62,0.22)" : "none",
        padding: "11px 14px",
        color: value ? "#fff" : "rgba(255,255,255,0.25)",
        fontSize: 14,
        direction: ltr ? "ltr" : "rtl",
        fontFamily: ltr ? "ui-monospace, monospace" : FONT_STACK,
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      {prefix ? <span style={{ color: "rgba(255,255,255,0.45)" }}>{prefix}</span> : null}
      <span style={{ flex: 1 }}>{value || "—"}</span>
    </div>
  </div>
);

export const OtpRow: React.FC<{
  filled: number;
  digits?: string;
  /** Animation: pass frame + when the first digit lands so digits pop in one by one. */
  frame?: number;
  startAt?: number;
  interval?: number;
}> = ({ filled, digits = "482915", frame, startAt, interval = 5 }) => (
  <div style={{ display: "flex", justifyContent: "center", gap: 6, direction: "ltr", marginBottom: 10 }}>
    {Array.from({ length: 6 }, (_, i) => {
      const pop =
        frame != null && startAt != null
          ? interpolate(frame - (startAt + i * interval), [0, 6], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : i < filled
            ? 1
            : 0;
      const on = frame != null && startAt != null ? i < filled : i < filled;
      return (
        <div
          key={i}
          style={{
            width: 38,
            height: 46,
            borderRadius: 10,
            background: "rgba(0,0,0,0.4)",
            border: `1px solid ${on ? COLORS.gold : "rgba(255,255,255,0.15)"}`,
            boxShadow: i === filled - 1 ? "0 0 0 2px rgba(168,139,62,0.25)" : "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 17,
            fontWeight: 700,
            color: "#fff",
            fontFamily: "ui-monospace, monospace",
            opacity: pop,
            transform: `scale(${0.55 + pop * 0.45})`,
          }}
        >
          {on ? digits[i] : ""}
        </div>
      );
    })}
  </div>
);
