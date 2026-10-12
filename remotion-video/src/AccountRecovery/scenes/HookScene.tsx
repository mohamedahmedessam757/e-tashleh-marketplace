import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconLock, IconShieldAlert, IconShieldCheck } from "../components/Icons";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

/** Full-bleed kinetic hook — three floating glass icons, vertically centered. */
export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = spring({ frame, fps, config: { damping: 14, stiffness: 95 } });
  const b = spring({ frame: frame - 8, fps, config: { damping: 14, stiffness: 90 } });
  const c = spring({ frame: frame - 16, fps, config: { damping: 16, stiffness: 85 } });
  const title = interpolate(frame, [sec(1.2), sec(2.0)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const panel = (enter: number, rotY: number, child: React.ReactNode, w = 150) => (
    <div
      style={{
        width: w,
        height: 118,
        borderRadius: 18,
        background: "rgba(26,24,20,0.55)",
        border: "1px solid rgba(196,169,92,0.35)",
        backdropFilter: "blur(16px)",
        boxShadow: "0 20px 50px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)",
        opacity: enter,
        transform: `translateY(${(1 - enter) * 36}px) rotateY(${rotY * (1 - enter * 0.35)}deg) scale(${0.88 + enter * 0.12})`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {child}
    </div>
  );

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        fontFamily: FONT_STACK,
        direction: "rtl",
        perspective: 1400,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 36,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 22,
          transformStyle: "preserve-3d",
        }}
      >
        {panel(a, -14, <IconLock size={40} color={COLORS.gold400} />)}
        {panel(b, 0, <IconShieldCheck size={46} color={COLORS.gold400} />, 168)}
        {panel(c, 14, <IconShieldAlert size={40} color={COLORS.gold400} />)}
      </div>

      <div
        style={{
          textAlign: "center",
          opacity: title,
          transform: `translateY(${interpolate(title, [0, 1], [18, 0])}px)`,
        }}
      >
        <div style={{ fontSize: 40, fontWeight: 800, color: "#fff" }}>ثلاث طرق للرجوع</div>
        <div style={{ fontSize: 18, color: COLORS.gold400, marginTop: 10, fontWeight: 600 }}>
          كل اختيار → مسار واضح · حسابك محمي
        </div>
      </div>
    </AbsoluteFill>
  );
};
