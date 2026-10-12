import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck } from "./PlatformIcons";
import { COLORS, FONT_STACK } from "../timeline";

const STEPS = ["الحساب", "التحقق", "المتجر", "العقد", "المستندات"] as const;

/**
 * VendorRegister-style step circles.
 * No under-track line (it was covering the labels).
 */
export const MerchantProgress: React.FC<{ activeStep: number }> = ({ activeStep }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        marginBottom: 16,
        padding: "0 4px 4px",
        position: "relative",
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        {STEPS.map((label, i) => {
          const stepNum = i + 1;
          const isActive = activeStep + 1 >= stepNum;
          const isCompleted = activeStep + 1 > stepNum;
          const pop = spring({ frame: frame - i * 2, fps, config: { damping: 16, stiffness: 120 } });

          return (
            <div
              key={label}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: 70,
                opacity: pop,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  background: isActive ? COLORS.gold : COLORS.stepIdle,
                  border: `2px solid ${isActive ? COLORS.gold400 : "rgba(255,255,255,0.12)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: isActive ? "#fff" : "rgba(255,255,255,0.3)",
                  fontSize: 12,
                  fontWeight: 700,
                  transform: `scale(${isActive ? 1.08 : 1})`,
                  boxShadow: isActive ? "0 6px 16px rgba(0,0,0,0.35)" : "none",
                }}
              >
                {isCompleted ? <IconCheck size={13} color="#fff" /> : stepNum}
              </div>
              <span
                style={{
                  marginTop: 8,
                  fontSize: 10,
                  fontWeight: 700,
                  color: isActive ? COLORS.gold400 : "rgba(255,255,255,0.25)",
                  textAlign: "center",
                  lineHeight: 1.2,
                }}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
