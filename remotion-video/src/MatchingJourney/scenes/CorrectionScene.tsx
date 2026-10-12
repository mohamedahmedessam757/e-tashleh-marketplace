import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck } from "../../OrderJourney/components/Icons";
import { IconClock, IconRefreshCcw } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** First miss: the part travels back along a lit return lane to the merchant,
 *  a 48h countdown runs, money stays, then a new matching cycle starts. */
export const CorrectionScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const back = interpolate(frame, [sec(0.5), sec(1.9)], [0, 1], cl);
  const fixing = frame >= sec(2.4) && frame < sec(5.0);
  const resend = frame >= sec(5.0);
  const ring = interpolate(frame, [sec(2.2), sec(5.0)], [1, 0.35], cl);
  const cycle = spring({ frame: frame - sec(5.4), fps, config: { damping: 13, stiffness: 140 } });
  const tilt = 58;
  const orbit = Math.sin(frame / 45) * 1.5;
  const status = resend ? "CORRECTION_SUBMITTED · أُعيدت للمطابقة" : fixing ? "CORRECTION_PERIOD · فترة التصحيح" : "NON_MATCHING · غير مطابقة";
  const color = resend ? COLORS.gold400 : "#fbbf24";
  const warnPulse = fixing ? 0.75 + Math.sin(frame / 9) * 0.25 : 1;

  // lane chevrons flow in the carton's direction (left → right, back to the merchant)
  const chev = [0, 1, 2, 3].map((i) => {
    const p = (((frame / 24 + i * 0.25) % 1) + 1) % 1;
    return { p, i };
  });

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          ما طابقت… <span style={{ color: "#fbbf24" }}>ترجع للتاجر ٤٨ ساعة</span>
        </div>
        <StatusPill text={status} color={color} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.84} top="66%">
          <Floor />
          <FloorGlow color="#fbbf24" r={260} opacity={0.28} />
          {/* the lit return lane */}
          <GroundDecal
            x={-10}
            y={40}
            w={600}
            h={130}
            style={{
              borderRadius: 24,
              background: "linear-gradient(180deg, rgba(36,29,15,0.85), rgba(15,14,12,0.9))",
              border: "2px solid rgba(251,191,36,0.6)",
              boxShadow: `0 0 30px rgba(251,191,36,0.25), inset 0 0 30px rgba(251,191,36,0.1)`,
            }}
          >
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 22 }}>
              {chev.map(({ p, i }) => (
                <div key={i} style={{ position: "absolute", top: "50%", left: `${p * 92 + 4}%`, transform: "translateY(-50%)", width: 0, height: 0, borderTop: "11px solid transparent", borderBottom: "11px solid transparent", borderLeft: `16px solid #fbbf24`, opacity: 0.7 * Math.sin(p * Math.PI) }} />
              ))}
            </div>
          </GroundDecal>
          {/* merchant bay marker at the end of the lane */}
          <GroundDecal x={280} y={40} w={150} h={110} style={{ borderRadius: 16, border: `2px dashed #fbbf2488`, opacity: 0.7 }} />
          <Carton x={interpolate(back, [0, 1], [-260, 250])} y={40} z={6 + Math.abs(Math.sin(back * Math.PI * 3)) * 5} tone="bad" />
        </World>
      </div>

      {/* 48h countdown card */}
      <div style={{ position: "absolute", left: 150, top: 200, width: 310, padding: 18, borderRadius: 18, background: "rgba(26,24,20,0.94)", border: "1px solid rgba(251,191,36,0.45)", boxShadow: `0 0 ${fixing ? 34 : 0}px rgba(251,191,36,0.18)`, opacity: warnPulse }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative", width: 66, height: 66 }}>
            <svg width={66} height={66} style={{ transform: "rotate(-90deg)" }}>
              <circle cx={33} cy={33} r={27} fill="none" stroke="rgba(251,191,36,0.2)" strokeWidth={5} />
              <circle cx={33} cy={33} r={27} fill="none" stroke="#fbbf24" strokeWidth={5} strokeLinecap="round" strokeDasharray={170} strokeDashoffset={170 * (1 - ring)} style={{ filter: "drop-shadow(0 0 6px rgba(251,191,36,0.7))" }} />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <IconClock size={22} color="#fbbf24" />
            </div>
          </div>
          <div>
            <div style={{ fontSize: 23, fontWeight: 900 }}>٤٨ ساعة</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.55)" }}>مهلة التصحيح</div>
          </div>
        </div>
        <div style={{ marginTop: 12, fontSize: 14, fontWeight: 800, color: fixing ? COLORS.gold400 : "rgba(255,255,255,0.7)" }}>
          {fixing ? "التاجر يبدّل القطعة ويعيد الصور…" : resend ? "انرسلت من جديد" : "رجعت لورشة التاجر"}
        </div>
      </div>

      {/* cycle card */}
      <div style={{ position: "absolute", right: 150, top: 220, width: 350, padding: 18, borderRadius: 18, background: "rgba(21,19,16,0.94)", border: `1px solid ${resend ? COLORS.gold400 : "rgba(255,255,255,0.12)"}`, boxShadow: resend ? `0 0 30px ${COLORS.goldGlow}` : "none", opacity: Math.max(0.4, cycle), transform: `translateX(${interpolate(cycle, [0, 1], [-20, 0])}px)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "rgba(255,255,255,0.45)" }}>دورة المطابقة</div>
          {resend ? <IconRefreshCcw size={18} color={COLORS.gold400} /> : null}
        </div>
        <div style={{ marginTop: 6, fontSize: 30, fontWeight: 900, color: resend ? COLORS.gold400 : "#fff" }}>{resend ? "الدورة ٢" : "الدورة ١"}</div>
        <div style={{ marginTop: 8, fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.6)", lineHeight: 1.6 }}>
          السجل القديم يبقى. الفحص الجديد يبدأ من أول. فلوسك ما تتحرك.
        </div>
        {resend ? (
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8, color: COLORS.gold400, fontWeight: 900, opacity: cycle }}>
            <IconCheck size={15} color={COLORS.gold400} /> رجعت قيد المطابقة
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};