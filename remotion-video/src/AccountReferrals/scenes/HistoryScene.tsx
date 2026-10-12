import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconHistory, IconSparkles, IconUsers, IconWallet } from "../components/Icons";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

const ROWS = [
  { name: "عبدالله م.", earned: "48.20", days: 142, active: true },
  { name: "فهد ع.", earned: "31.00", days: 96, active: true },
  { name: "محمد س.", earned: "12.50", days: 0, active: false },
];

/** ReferralHistoryCard fidelity — stats + rows. */
export const HistoryScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 95 } });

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
      <div
        style={{
          width: "100%",
          maxWidth: 680,
          borderRadius: 18,
          background: "rgba(26,24,20,0.9)",
          border: "1px solid rgba(255,255,255,0.08)",
          overflow: "hidden",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 20}px)`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            padding: "16px 18px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "linear-gradient(90deg, rgba(168,139,62,0.06), transparent)",
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "rgba(168,139,62,0.1)",
              border: "1px solid rgba(168,139,62,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconHistory size={18} color={COLORS.gold} />
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: "#fff" }}>سجل الإحالات</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", fontWeight: 700, marginTop: 2 }}>
              كل صديق دعوته خلال آخر 6 شهور
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          {[
            { icon: <IconUsers size={16} color={COLORS.blue400} />, label: "الأصدقاء", value: "12" },
            { icon: <IconWallet size={16} color={COLORS.gold400} />, label: "المكاسب", value: "186 AED" },
            { icon: <IconSparkles size={16} color={COLORS.emerald} />, label: "النشطة", value: "8" },
          ].map((s) => (
            <div key={s.label} style={{ padding: 14, display: "flex", alignItems: "center", gap: 10, borderInlineEnd: "1px solid rgba(255,255,255,0.05)" }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: "rgba(255,255,255,0.04)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {s.icon}
              </div>
              <div>
                <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>{s.label}</div>
                <div style={{ fontSize: 14, fontWeight: 900, color: "#fff" }}>{s.value}</div>
              </div>
            </div>
          ))}
        </div>

        {ROWS.map((r, i) => {
          const op = interpolate(frame, [sec(0.8) + i * 6, sec(0.8) + i * 6 + 8], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={r.name}
              style={{
                padding: "12px 16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottom: i < ROWS.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none",
                opacity: op,
                transform: `translateX(${(1 - op) * 16}px)`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    background: "linear-gradient(135deg, rgba(168,139,62,0.4), rgba(168,139,62,0.35))",
                  }}
                />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>{r.name}</div>
                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>
                    {r.active ? `${r.days} يوم متبقي` : "انتهت"}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: "left", direction: "ltr" }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.gold400 }}>+{r.earned}</div>
                <div
                  style={{
                    fontSize: 9,
                    fontWeight: 800,
                    color: r.active ? COLORS.emerald : "rgba(255,255,255,0.35)",
                    marginTop: 2,
                  }}
                >
                  {r.active ? "ACTIVE" : "EXPIRED"}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
