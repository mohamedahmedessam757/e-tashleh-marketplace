import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle, IconFileText, IconUpload } from "./PlatformIcons";
import { COLORS, FONT_STACK } from "../timeline";

/** Matches VendorRegister step 5 document rows (cr, license, id, iban, authLetter). */
const DOCS = [
  { key: "cr", label: "السجل التجاري" },
  { key: "license", label: "الرخصة التجارية" },
  { key: "id", label: "بطاقة الهوية" },
  { key: "iban", label: "شهادة الآيبان" },
  { key: "authLetter", label: "خطاب التفويض" },
] as const;

export const DocRow: React.FC<{
  label: string;
  index: number;
  startUploadAt: number;
}> = ({ label, index, startUploadAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - 3 - index * 3),
    fps,
    config: { damping: 14, stiffness: 130 },
  });

  const uploadStart = startUploadAt + index * 4;
  const progress = interpolate(frame, [uploadStart, uploadStart + 10], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const uploading = frame >= uploadStart && progress < 100;
  const done = progress >= 100;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 12px",
        borderRadius: 12,
        background: "rgba(255,255,255,0.05)",
        border: `1px solid ${done ? "rgba(74,222,128,0.35)" : "rgba(255,255,255,0.1)"}`,
        opacity: enter,
        transform: `translateX(${interpolate(enter, [0, 1], [24, 0])}px)`,
        fontFamily: FONT_STACK,
        direction: "rtl",
        marginBottom: 6,
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: done ? "rgba(34,197,94,0.1)" : "rgba(255,255,255,0.05)",
          color: done ? "#4ade80" : "rgba(255,255,255,0.3)",
        }}
      >
        {done ? (
          <IconCheckCircle size={18} color="#4ade80" />
        ) : (
          <IconFileText size={18} color="rgba(255,255,255,0.35)" />
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h4 style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#fff" }}>{label}</h4>
          {uploading ? (
            <span style={{ fontSize: 10, color: COLORS.gold400 }}>{Math.round(progress)}%</span>
          ) : done ? (
            <span style={{ fontSize: 10, color: "#4ade80" }}>مكتمل</span>
          ) : (
            <span style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>PDF · JPG</span>
          )}
        </div>
        {uploading ? (
          <div
            style={{
              height: 3,
              marginTop: 6,
              background: "rgba(255,255,255,0.1)",
              borderRadius: 999,
              overflow: "hidden",
            }}
          >
            <div style={{ width: `${progress}%`, height: "100%", background: COLORS.gold }} />
          </div>
        ) : null}
        {(done || uploading) && (
          <div style={{ marginTop: 4, fontSize: 9, color: "rgba(255,255,255,0.35)" }}>
            تاريخ الانتهاء: {done ? "2027-12-31" : "…"}
          </div>
        )}
      </div>

      <div style={{ flexShrink: 0 }}>
        {!done ? (
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              border: "1px dashed rgba(255,255,255,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: uploading ? COLORS.gold400 : "rgba(255,255,255,0.4)",
            }}
          >
            <IconUpload size={14} color="currentColor" />
          </div>
        ) : (
          <div
            style={{
              width: 28,
              height: 28,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(255,255,255,0.45)",
            }}
          >
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

export const DocsCascade: React.FC<{ startUploadAt?: number }> = ({ startUploadAt = 18 }) => (
  <div style={{ display: "flex", flexDirection: "column" }}>
    {DOCS.map((doc, i) => (
      <DocRow key={doc.key} label={doc.label} index={i} startUploadAt={startUploadAt} />
    ))}
  </div>
);

export const ContractBlock: React.FC<{ checked?: boolean }> = ({ checked = false }) => {
  const frame = useCurrentFrame();
  const scrollY = interpolate(frame, [0, 40], [0, -70], { extrapolateRight: "clamp" });

  return (
    <div style={{ fontFamily: FONT_STACK, direction: "rtl", marginBottom: 12 }}>
      <div
        style={{
          height: 120,
          overflow: "hidden",
          borderRadius: 16,
          background: "rgba(255,255,255,0.05)",
          border: `1px solid ${COLORS.border}`,
          padding: 18,
          marginBottom: 12,
          position: "relative",
        }}
      >
        <h4
          style={{
            margin: "0 0 10px",
            fontSize: 15,
            fontWeight: 700,
            color: "#fff",
            borderBottom: "1px solid rgba(255,255,255,0.1)",
            paddingBottom: 8,
          }}
        >
          عقد الشراكة
        </h4>
        <div
          style={{
            transform: `translateY(${scrollY}px)`,
            fontSize: 12,
            color: "rgba(255,255,255,0.85)",
            lineHeight: 1.75,
            whiteSpace: "pre-wrap",
          }}
        >
          عقد الشراكة مع ELLIPP FZ LLC — يلتزم التاجر بتقديم قطع غيار أصلية ومستندات سارية، والالتزام بسياسات المنصة
          والتسليم خلال المدد المتفق عليها. كما يقر بصحة بيانات السجل التجاري والرخصة والهوية والآيبان وخطاب التفويض.
          يخضع الطلب لمراجعة الفريق قبل تفعيل المتجر على منصة إي تشليح.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: 14,
          borderRadius: 12,
          border: `1px solid ${checked ? "rgba(168,139,62,0.5)" : "rgba(255,255,255,0.1)"}`,
          background: checked ? "rgba(168,139,62,0.1)" : "rgba(255,255,255,0.05)",
          boxShadow: checked ? "0 0 15px rgba(168,139,62,0.1)" : "none",
        }}
      >
        <div
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            border: `1px solid ${checked ? COLORS.gold : "rgba(255,255,255,0.3)"}`,
            background: checked ? COLORS.gold : "transparent",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            flexShrink: 0,
          }}
        >
          {checked ? <IconCheckCircle size={16} color="#fff" /> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>أوافق على العقد والشروط</span>
          <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>
            بالموافقة تقر بأن بياناتك صحيحة وقابلة للمراجعة
          </span>
        </div>
      </div>
    </div>
  );
};
