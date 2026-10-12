import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconStore } from "../components/PlatformIcons";
import { AuthShell } from "../components/AuthShell";
import { COLORS, FONT_STACK, sec } from "../timeline";

/** VendorRegister step 6 pending — exact copy + عودة للرئيسية */
export const PendingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stamp = spring({ frame, fps, config: { damping: 12, stiffness: 110, mass: 0.55 } });
  const textOp = interpolate(frame, [sec(0.6), sec(1.2)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AuthShell enterFrom="none" wide width={560}>
      <div
        style={{
          textAlign: "center",
          padding: "28px 12px",
          fontFamily: FONT_STACK,
          direction: "rtl",
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: "50%",
            background: "rgba(168,139,62,0.1)",
            border: "1px solid rgba(168,139,62,0.3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 22px",
            transform: `scale(${stamp})`,
          }}
        >
          <IconStore size={48} color={COLORS.gold400} />
        </div>

        <h2 style={{ fontSize: 26, fontWeight: 800, color: "#fff", margin: "0 0 10px" }}>طلبك قيد المراجعة</h2>
        <p
          style={{
            fontSize: 15,
            color: "rgba(255,255,255,0.6)",
            lineHeight: 1.6,
            maxWidth: 360,
            margin: "0 auto",
            opacity: textOp,
          }}
        >
          سيقوم فريقنا بمراجعة بياناتك والرد عليك قريباً.
        </p>

        <div
          style={{
            marginTop: 28,
            display: "inline-block",
            padding: "12px 28px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.1)",
            border: "1px solid rgba(255,255,255,0.12)",
            color: "rgba(255,255,255,0.85)",
            fontSize: 14,
            fontWeight: 600,
            opacity: textOp,
          }}
        >
          عودة للرئيسية
        </div>
      </div>
    </AuthShell>
  );
};
