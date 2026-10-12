import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  IconCheckCircle2,
  IconCopy,
  IconMessageCircle,
  IconSend,
  IconShare2,
  IconStar,
  IconTrophy,
  IconUserPlus,
  IconUsers,
  IconMail,
} from "../components/Icons";
import { LocalClick } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

const CODE = "ET7K2M";
const URL = `e-tashleh.net/register?ref=${CODE}`;

/** Customer Referral Center — staggered human entrance, real cursor copy → invite, count-ups. */
export const CustomerHubScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const copyAt = sec(3.8);
  const inviteAt = sec(5.4);
  const copied = frame >= copyAt;
  const invited = frame >= inviteAt;

  const st = (delay: number) => spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 14, stiffness: 110 } });
  const head = st(2);
  const card = st(8);
  const socialBase = sec(1.2);
  const total12 = Math.round(interpolate(frame, [sec(0.9), sec(1.8)], [0, 12], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const active8 = Math.round(interpolate(frame, [sec(1.1), sec(2.0)], [0, 8], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  const social = [
    { color: "#25D366", icon: <IconMessageCircle size={22} color="#fff" /> },
    { color: "#0088cc", icon: <IconSend size={22} color="#fff" /> },
    { color: "#333", icon: <IconUsers size={22} color="#fff" /> },
    { color: "#1877F2", icon: <IconUsers size={22} color="#fff" /> },
    { color: "#EA4335", icon: <IconMail size={22} color="#fff" /> },
    { color: "#EAB308", icon: <IconShare2 size={22} color="#000" /> },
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
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 720 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginBottom: 16,
            opacity: head,
            transform: `translateY(${(1 - head) * 18}px)`,
          }}
        >
          <div
            style={{
              padding: 12,
              borderRadius: 16,
              background: "rgba(168,139,62,0.1)",
              border: "1px solid rgba(168,139,62,0.2)",
              transform: `scale(${0.9 + head * 0.1})`,
            }}
          >
            <IconTrophy size={26} color={COLORS.gold} />
          </div>
          <div>
            <div style={{ fontSize: 26, fontWeight: 800, color: "#fff" }}>مركز الإحالات</div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
              شارك النجاح مع أصدقائك واحصل على مكافآت
            </div>
          </div>
        </div>

        <div
          style={{
            position: "relative",
            borderRadius: 20,
            border: "1px solid rgba(59,130,246,0.25)",
            background: "linear-gradient(135deg, rgba(168,139,62,0.1), transparent 55%)",
            padding: 22,
            overflow: "hidden",
            boxShadow: "0 24px 60px rgba(0,0,0,0.4)",
            opacity: card,
            transform: `translateY(${(1 - card) * 26}px)`,
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -40,
              right: -40,
              width: 160,
              height: 160,
              borderRadius: "50%",
              background: "rgba(168,139,62,0.15)",
              filter: "blur(50px)",
            }}
          />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, position: "relative" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: COLORS.blue400, fontSize: 11, fontWeight: 800, letterSpacing: "0.15em" }}>
              <IconShare2 size={14} color={COLORS.blue400} />
              نظام الإحالات
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ padding: "6px 12px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <div style={{ fontSize: 9, color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>الإجمالي</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: COLORS.gold, fontFamily: "ui-monospace, monospace" }}>{total12}</div>
              </div>
              <div style={{ padding: "6px 12px", borderRadius: 12, background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
                <div style={{ fontSize: 9, color: "rgba(34,197,94,0.5)", fontWeight: 700 }}>النشطة</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: COLORS.emerald, fontFamily: "ui-monospace, monospace" }}>{active8}</div>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "rgba(10,10,10,0.8)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 14,
              overflow: "hidden",
              marginBottom: 12,
            }}
          >
            <div style={{ flex: 1, padding: "14px 16px", fontFamily: "ui-monospace, monospace", fontSize: 12, color: COLORS.blue400, direction: "ltr", textAlign: "left" }}>
              {URL}
            </div>
            <LocalClick frame={frame} clickAt={copyAt} fromOffset={{ x: -110, y: 70 }}>
              <div
                style={{
                  padding: "14px 18px",
                  borderLeft: "1px solid rgba(255,255,255,0.1)",
                  background: "rgba(255,255,255,0.05)",
                  color: copied ? COLORS.emerald : "rgba(255,255,255,0.45)",
                  transform: frame >= copyAt && frame < copyAt + 5 ? "scale(0.92)" : "scale(1)",
                }}
              >
                <span style={{ opacity: frame >= copyAt - 2 && frame < copyAt + 12 ? 0 : 1, display: "inline-flex" }}>
                {copied ? <IconCheckCircle2 size={18} color={COLORS.emerald} /> : <IconCopy size={18} color="currentColor" />}
              </span>
              </div>
            </LocalClick>
          </div>

          <LocalClick frame={frame} clickAt={inviteAt} fromOffset={{ x: 0, y: 130 }} accent={COLORS.emerald}>
            <div
              style={{
                width: "100%",
                padding: "14px 0",
                borderRadius: 14,
                background: copied ? COLORS.emerald : COLORS.blue,
                color: copied ? "#000" : "#fff",
                fontWeight: 900,
                fontSize: 12,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                marginBottom: 16,
                boxShadow: copied ? "0 8px 28px rgba(34,197,94,0.35)" : "0 8px 28px rgba(168,139,62,0.35)",
                transform: `scale(${frame >= inviteAt && frame < inviteAt + 5 ? 0.97 : 1})`,
                boxSizing: "border-box",
              }}
            >
              <span style={{ opacity: frame >= inviteAt - 2 && frame < inviteAt + 12 ? 0 : 1, display: "inline-flex" }}>
                {invited ? <IconCheckCircle2 size={16} color="#000" /> : <IconUserPlus size={16} color="#fff" />}
              </span>
              {invited ? "تم إرسال الدعوة ✓" : "دعوة صديق الآن"}
            </div>
          </LocalClick>

          <div style={{ display: "flex", justifyContent: "center", gap: 12, marginBottom: 14 }}>
            {social.map((s, i) => {
              const p = spring({ frame: Math.max(0, frame - socialBase - i * 4), fps, config: { damping: 13, stiffness: 150 } });
              return (
                <div
                  key={i}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: `linear-gradient(135deg, ${s.color}, ${s.color}cc)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: p,
                    transform: `scale(${0.5 + p * 0.5}) translateY(${(1 - p) * 10}px)`,
                    boxShadow: `0 8px 20px ${s.color}44`,
                  }}
                >
                  {s.icon}
                </div>
              );
            })}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {[
              {
                icon: <IconStar size={12} color={COLORS.blue400} />,
                label: "المكافأة",
                labelColor: COLORS.blue400,
                value: "1% من عمولة المنصة لمدة 6 أشهر",
                delay: 18,
              },
              {
                icon: null,
                label: "الصلاحية",
                labelColor: COLORS.gold400,
                value: "180 يوم من تسجيل الصديق",
                delay: 22,
              },
            ].map((b) => {
              const p = st(b.delay);
              return (
                <div
                  key={b.label}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.06)",
                    opacity: p,
                    transform: `translateY(${(1 - p) * 14}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, color: b.labelColor, marginBottom: 6 }}>
                    {b.icon}
                    <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.12em" }}>{b.label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", fontWeight: 700, lineHeight: 1.45 }}>{b.value}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};