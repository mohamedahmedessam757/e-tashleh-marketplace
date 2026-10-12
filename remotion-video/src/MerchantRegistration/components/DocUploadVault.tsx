import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_STACK, sec } from "../timeline";

const DOCS = [
  { key: "cr", label: "السجل التجاري", short: "CR" },
  { key: "license", label: "الرخصة التجارية", short: "LIC" },
  { key: "id", label: "بطاقة الهوية", short: "ID" },
  { key: "iban", label: "شهادة الآيبان", short: "IBAN" },
  { key: "authLetter", label: "خطاب التفويض", short: "AUTH" },
] as const;

/**
 * Creative 2.5D upload vault: floating papers fly into a glowing inbox portal.
 * Each paper lands → corresponding platform row can sync via index timing.
 */
export const DocUploadVault: React.FC<{
  /** Local frame when first paper starts flying */
  startAt?: number;
  /** Frames between each paper */
  stagger?: number;
}> = ({ startAt = sec(1.2), stagger = 38 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const vaultPulse = 0.5 + 0.5 * Math.sin(frame / 10);

  const doneCount = DOCS.filter((_, i) => frame >= startAt + i * stagger + 22).length;
  const ring = interpolate(doneCount, [0, 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 200,
        borderRadius: 20,
        overflow: "hidden",
        background: "radial-gradient(ellipse at 50% 70%, #241f18 0%, #0f0e0c 70%)",
        border: "1px solid rgba(255,255,255,0.1)",
        boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
        perspective: 1000,
        fontFamily: FONT_STACK,
      }}
    >
      {/* Floor grid */}
      <div
        style={{
          position: "absolute",
          left: "5%",
          right: "5%",
          bottom: "-10%",
          height: "70%",
          opacity: 0.12,
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "36px 36px",
          transform: "perspective(600px) rotateX(62deg)",
          transformOrigin: "50% 100%",
        }}
      />

      {/* Upload vault / portal */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "58%",
          width: 160,
          height: 100,
          marginLeft: -80,
          marginTop: -50,
          transformStyle: "preserve-3d",
          transform: `rotateX(18deg) scale(${1 + vaultPulse * 0.02})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 16,
            background: "linear-gradient(180deg, rgba(168,139,62,0.25), rgba(26,24,20,0.95))",
            border: `1.5px solid rgba(196,169,92,${0.35 + vaultPulse * 0.25})`,
            boxShadow: `0 0 ${30 + vaultPulse * 20}px rgba(168,139,62,0.25), inset 0 0 30px rgba(168,139,62,0.08)`,
          }}
        />
        {/* Slot opening */}
        <div
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            top: 18,
            height: 10,
            borderRadius: 6,
            background: "#050504",
            border: "1px solid rgba(255,255,255,0.12)",
            boxShadow: "inset 0 4px 12px rgba(0,0,0,0.8)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 14,
            left: 0,
            right: 0,
            textAlign: "center",
            fontSize: 11,
            fontWeight: 800,
            color: COLORS.gold400,
            letterSpacing: "0.08em",
          }}
        >
          رفع آمن · {doneCount}/5
        </div>
      </div>

      {/* Progress ring around vault */}
      <svg
        width={200}
        height={200}
        style={{
          position: "absolute",
          left: "50%",
          top: "58%",
          marginLeft: -100,
          marginTop: -100,
          transform: "rotate(-90deg)",
          opacity: 0.7,
          pointerEvents: "none",
        }}
      >
        <circle cx={100} cy={100} r={78} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={3} />
        <circle
          cx={100}
          cy={100}
          r={78}
          fill="none"
          stroke={COLORS.gold400}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={2 * Math.PI * 78}
          strokeDashoffset={(1 - ring) * 2 * Math.PI * 78}
        />
      </svg>

      {/* Flying papers */}
      {DOCS.map((doc, i) => {
        const local = frame - (startAt + i * stagger);
        if (local < -5) return null;
        const fly = spring({
          frame: Math.max(0, local),
          fps,
          config: { damping: 16, stiffness: 70, mass: 0.85 },
        });
        // Start from right/top orbit → vault center
        const startX = 280 - (i % 3) * 40;
        const startY = -40 - (i % 2) * 30;
        const x = interpolate(fly, [0, 1], [startX, 0]);
        const y = interpolate(fly, [0, 1], [startY, 20]);
        const zRot = interpolate(fly, [0, 1], [18 - i * 4, 0]);
        const yRot = interpolate(fly, [0, 1], [-28, 0]);
        const scale = interpolate(fly, [0, 0.75, 1], [1, 0.85, 0.35]);
        const opacity = interpolate(fly, [0, 0.1, 0.85, 1], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const absorbed = fly > 0.92;

        return (
          <div
            key={doc.key}
            style={{
              position: "absolute",
              left: "50%",
              top: "42%",
              width: 92,
              height: 118,
              marginLeft: -46,
              marginTop: -59,
              transform: `translate(${x}px, ${y}px) rotateY(${yRot}deg) rotateZ(${zRot}deg) scale(${scale})`,
              transformStyle: "preserve-3d",
              opacity: absorbed ? 0 : opacity,
              zIndex: 5 + i,
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: 10,
                background: "linear-gradient(160deg, #f5f0e6 0%, #e8e0d0 100%)",
                border: "1px solid rgba(168,139,62,0.35)",
                boxShadow: "0 16px 32px rgba(0,0,0,0.35)",
                padding: 8,
                color: "#2a2418",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  fontSize: 9,
                  fontWeight: 900,
                  letterSpacing: "0.08em",
                  color: COLORS.gold600,
                  marginBottom: 6,
                }}
              >
                {doc.short}
              </div>
              <div style={{ fontSize: 10, fontWeight: 700, lineHeight: 1.3, direction: "rtl" }}>{doc.label}</div>
              <div
                style={{
                  marginTop: "auto",
                  height: 4,
                  borderRadius: 2,
                  background: "rgba(168,139,62,0.25)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${interpolate(fly, [0.2, 0.85], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}%`,
                    height: "100%",
                    background: COLORS.gold,
                  }}
                />
              </div>
            </div>
          </div>
        );
      })}

      <div
        style={{
          position: "absolute",
          top: 12,
          right: 14,
          padding: "5px 10px",
          borderRadius: 999,
          background: "rgba(0,0,0,0.45)",
          border: "1px solid rgba(255,255,255,0.1)",
          fontSize: 10,
          fontWeight: 600,
          color: "rgba(255,255,255,0.7)",
          direction: "rtl",
        }}
      >
          قبو المستندات
      </div>
    </div>
  );
};

export { DOCS as DOC_UPLOAD_ITEMS };
