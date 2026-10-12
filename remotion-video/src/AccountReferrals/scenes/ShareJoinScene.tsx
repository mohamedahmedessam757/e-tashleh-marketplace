import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconCopy, IconShare2, IconUserPlus } from "../components/Icons";
import { LocalClick } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

const CODE = "ET7K2M";

/** Phone mockup shell with glow border + optional buzz shake. */
const Phone: React.FC<{
  tilt: number;
  glow: string;
  glowOpacity: number;
  buzz: number;
  opacity: number;
  enter: number;
  children: React.ReactNode;
}> = ({ tilt, glow, glowOpacity, buzz, opacity, enter, children }) => (
  <div
    style={{
      width: 244,
      height: 470,
      borderRadius: 36,
      background: "linear-gradient(160deg, #1A1814 0%, #0F0E0C 100%)",
      border: `1.5px solid ${glow}`,
      boxShadow: `0 34px 80px rgba(0,0,0,0.55), 0 0 ${24 * glowOpacity + 8}px rgba(34,197,94,${glowOpacity * 0.35})`,
      transform: `rotate(${tilt}deg) translateY(${buzz}px) scale(${0.94 + enter * 0.06})`,
      opacity,
      overflow: "hidden",
      position: "relative",
      flexShrink: 0,
    }}
  >
    {/* notch */}
    <div
      style={{
        position: "absolute",
        top: 10,
        left: "50%",
        transform: "translateX(-50%)",
        width: 78,
        height: 16,
        borderRadius: 999,
        background: "rgba(0,0,0,0.85)",
        border: "1px solid rgba(255,255,255,0.06)",
      }}
    />
    {/* home indicator */}
    <div
      style={{
        position: "absolute",
        bottom: 10,
        left: "50%",
        transform: "translateX(-50%)",
        width: 86,
        height: 4,
        borderRadius: 999,
        background: "rgba(255,255,255,0.14)",
      }}
    />
    {children}
  </div>
);

/**
 * Creative reimagining: the referral link physically FLIES from your phone to your
 * friend's phone, the friend gets a notification, a human cursor taps "قبول" and the
 * 6-month counter starts. Camera tracks the flight (see camera.ts).
 */
export const ShareJoinScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const shareAt = sec(2.0);
  const flyFrom = sec(2.5);
  const flyTo = sec(3.5);
  const arrive = flyTo;
  const acceptAt = sec(4.9);

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 95 } });
  const notif = spring({ frame: frame - sec(3.7), fps, config: { damping: 13, stiffness: 130 } });
  const accepted = spring({ frame: frame - acceptAt, fps, config: { damping: 12, stiffness: 120 } });
  const counter = spring({ frame: frame - sec(5.7), fps, config: { damping: 13, stiffness: 110 } });

  // Friend's phone buzzes when the link lands
  const buzz =
    frame >= arrive && frame < arrive + 16
      ? Math.sin((frame - arrive) * 1.9) * 4 * (1 - (frame - arrive) / 16)
      : 0;

  // Flying referral chip — arcs right → left
  const ft = interpolate(frame, [flyFrom, flyTo], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fx = interpolate(ft, [0, 1], [162, -162]);
  const fy = -Math.sin(ft * Math.PI) * 72;
  const frot = interpolate(ft, [0, 1], [7, -7]);
  const flying = frame >= flyFrom && frame <= flyTo + 2;

  const sparks = [
    { x: -120, y: -278, c: COLORS.gold400 },
    { x: -70, y: -320, c: COLORS.emerald },
    { x: 0, y: -342, c: COLORS.gold400 },
    { x: 70, y: -320, c: COLORS.blue400 },
    { x: 120, y: -278, c: COLORS.emerald },
    { x: 0, y: -252, c: COLORS.blue400 },
  ];

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 80, opacity: enter, transform: `translateY(${(1 - enter) * 20}px)` }}>
        {/* ─── أنت (right in RTL) ─── */}
        <Phone
          tilt={3.5}
          glow={accepted > 0.5 ? COLORS.emerald : "rgba(196,169,92,0.45)"}
          glowOpacity={accepted}
          buzz={0}
          opacity={1}
          enter={enter}
        >
          <div style={{ padding: "44px 16px 0", textAlign: "center" }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.blue400, letterSpacing: "0.1em" }}>أنت</div>
            <div
              style={{
                margin: "14px auto 0",
                width: 54,
                height: 54,
                borderRadius: 999,
                background: "linear-gradient(135deg, rgba(168,139,62,0.5), rgba(168,139,62,0.4))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconShare2 size={24} color="#fff" />
            </div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: 10 }}>رابط الإحالة جاهز</div>

            <div
              style={{
                margin: "16px 0",
                padding: "10px 12px",
                borderRadius: 12,
                background: "rgba(10,10,10,0.8)",
                border: "1px solid rgba(255,255,255,0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                direction: "ltr",
                fontFamily: "ui-monospace, monospace",
                fontSize: 13,
                fontWeight: 800,
                color: COLORS.blue400,
              }}
            >
              <IconCopy size={14} color="currentColor" />
              {CODE}
            </div>

            <LocalClick frame={frame} clickAt={shareAt} fromOffset={{ x: 90, y: 60 }}>
              <div
                style={{
                  padding: "13px 0",
                  borderRadius: 14,
                  background: COLORS.blue,
                  color: "#fff",
                  fontWeight: 900,
                  fontSize: 13,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  transform: frame >= shareAt && frame < shareAt + 5 ? "scale(0.94)" : "scale(1)",
                  boxShadow: "0 8px 24px rgba(168,139,62,0.4)",
                }}
              >
                <span style={{ opacity: frame >= shareAt - 2 && frame < shareAt + 12 ? 0 : 1, display: "inline-flex" }}>
                  <IconShare2 size={16} color="#fff" />
                </span>
                مشاركة الرابط
              </div>
            </LocalClick>

            <div style={{ marginTop: 14, fontSize: 10, color: "rgba(255,255,255,0.35)", fontWeight: 700 }}>
              {accepted > 0.5 ? "انضم صديقك بنجاح ✓" : "بانتظار مشاركة الرابط…"}
            </div>
          </div>
        </Phone>

        {/* ─── صديقك (left in RTL) ─── */}
        <Phone
          tilt={-3.5}
          glow={accepted > 0.5 ? COLORS.emerald : "rgba(196,169,92,0.4)"}
          glowOpacity={accepted}
          buzz={buzz}
          opacity={1}
          enter={enter}
        >
          <div style={{ padding: "44px 16px 0", textAlign: "center" }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.gold400, letterSpacing: "0.1em" }}>صديقك</div>

            {notif < 0.05 ? (
              <div style={{ marginTop: 90, fontSize: 11, color: "rgba(255,255,255,0.3)", fontWeight: 700 }}>
                هاتفه صامت… حتى يصل الرابط
              </div>
            ) : (
              <div
                style={{
                  margin: "16px 4px 0",
                  padding: "14px 12px",
                  borderRadius: 16,
                  background: "rgba(168,139,62,0.14)",
                  border: "1px solid rgba(196,169,92,0.35)",
                  opacity: notif,
                  transform: `translateY(${(1 - notif) * -16}px)`,
                  boxShadow: "0 12px 30px rgba(168,139,62,0.25)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "center" }}>
                  <IconUserPlus size={16} color={COLORS.blue400} />
                  <span style={{ fontSize: 12, fontWeight: 800, color: "#fff" }}>دعوة إحالة</span>
                </div>
                <div style={{ fontSize: 10, color: "rgba(255,255,255,0.55)", marginTop: 6, lineHeight: 1.5 }}>
                  صديقك يدعوك للانضمام إلى إي تشليح
                </div>
                <div
                  style={{
                    margin: "10px auto 0",
                    width: "fit-content",
                    padding: "5px 10px",
                    borderRadius: 8,
                    background: "rgba(0,0,0,0.5)",
                    fontFamily: "ui-monospace, monospace",
                    fontSize: 11,
                    fontWeight: 800,
                    color: COLORS.gold400,
                    direction: "ltr",
                  }}
                >
                  {CODE}
                </div>

                <LocalClick frame={frame} clickAt={acceptAt} fromOffset={{ x: 0, y: 90 }} accent={COLORS.emerald}>
                  <div
                    style={{
                      marginTop: 12,
                      padding: "11px 0",
                      borderRadius: 12,
                      background: accepted > 0.3 ? COLORS.emerald : COLORS.blue,
                      color: accepted > 0.3 ? "#000" : "#fff",
                      fontWeight: 900,
                      fontSize: 12,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      transform: frame >= acceptAt && frame < acceptAt + 5 ? "scale(0.94)" : "scale(1)",
                      boxShadow: accepted > 0.3 ? "0 8px 24px rgba(34,197,94,0.4)" : "0 8px 24px rgba(168,139,62,0.4)",
                    }}
                  >
                    <span style={{ opacity: frame >= acceptAt - 2 && frame < acceptAt + 12 ? 0 : 1, display: "inline-flex" }}>
                      {accepted > 0.3 ? <IconCheckCircle2 size={14} color="#000" /> : <IconUserPlus size={14} color="#fff" />}
                    </span>
                    {accepted > 0.3 ? "تم القبول" : "قبول الدعوة"}
                  </div>
                </LocalClick>
              </div>
            )}
          </div>
        </Phone>

        {/* ─── flying referral chip ─── */}
        {flying ? (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 0,
              height: 0,
              pointerEvents: "none",
              zIndex: 60,
            }}
          >
            <div
              style={{
                position: "absolute",
                transform: `translate(${fx}px, ${fy}px) rotate(${frot}deg)`,
                padding: "9px 16px",
                borderRadius: 12,
                background: `linear-gradient(90deg, ${COLORS.blue}, ${COLORS.gold400})`,
                color: "#000",
                fontFamily: "ui-monospace, monospace",
                fontSize: 13,
                fontWeight: 900,
                direction: "ltr",
                boxShadow: "0 14px 34px rgba(196,169,92,0.45), 0 0 20px rgba(168,139,62,0.35)",
                whiteSpace: "nowrap",
              }}
            >
              e-tashleh.net?ref={CODE}
            </div>
          </div>
        ) : null}

        {/* ─── confetti sparks — absolute overlay anchored to the FRIEND's phone (left) ─── */}
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 55 }}>
          {sparks.map((s, i) => {
            const at = acceptAt + 2 + i * 3;
            const p = spring({ frame: Math.max(0, frame - at), fps, config: { damping: 12, stiffness: 150 } });
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: `calc(50% - 162px + ${s.x}px)`,
                  top: `calc(50% + ${s.y}px)`,
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background: s.c,
                  boxShadow: `0 0 10px ${s.c}`,
                  opacity: p,
                  transform: `scale(${0.5 + p * 0.5})`,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* ─── counter chip ─── */}
      <div
        style={{
          position: "absolute",
          bottom: 64,
          left: "50%",
          transform: `translateX(-50%) translateY(${(1 - counter) * 20}px) scale(${0.9 + counter * 0.1})`,
          opacity: counter,
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "13px 22px",
          borderRadius: 16,
          background: "rgba(34,197,94,0.1)",
          border: "1px solid rgba(34,197,94,0.35)",
          boxShadow: "0 10px 30px rgba(34,197,94,0.15)",
        }}
      >
        <IconCheckCircle2 size={20} color={COLORS.emerald} />
        <span style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>بدأ عدّاد الـ 6 أشهر</span>
        <span style={{ fontSize: 12, color: COLORS.gold400, fontWeight: 800 }} dir="ltr">
          1% من كل طلب
        </span>
      </div>
    </AbsoluteFill>
  );
};