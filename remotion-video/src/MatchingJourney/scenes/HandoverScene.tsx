import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCamera, IconVideo } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const SENT_AT = 4.2;
/** Merchant proof set: photo, video, and the delivery signature. */
const PROOF = ["صورة القطعة", "فيديو للقطعة", "توقيع الاستلام"];

const SignatureSquiggle: React.FC<{ color: string }> = ({ color }) => (
  <svg width={44} height={22} viewBox="0 0 44 22" fill="none">
    <path d="M2 16 C8 4, 12 4, 14 12 C15 17, 11 19, 15 18 C22 16, 24 6, 27 12 C29 17, 26 19, 31 16 C35 13, 38 12, 42 14" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
  </svg>
);

/**
 * Merchant uploads proof → the customer's status card flips to VERIFICATION.
 * Layout: merchant card on the right (first in RTL reading), status card on the
 * left, upload stream flowing between them, and the carton sliding along a
 * clearly-lit lane on the 3D floor (merchant side → platform side).
 */
export const HandoverScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sent = frame >= sec(SENT_AT);
  const swap = spring({ frame: frame - sec(SENT_AT), fps, config: { damping: 15, stiffness: 140 } });
  const travel = interpolate(frame, [sec(3.2), sec(5.9)], [0, 1], cl);
  const tilt = 58;
  const orbit = Math.sin(frame / 41) * 1.6;
  const beamOn = interpolate(frame, [sec(2.0), sec(2.8)], [0, 1], cl);

  // upload stream dots: right → left (merchant → platform)
  const dots = [0, 1, 2, 3, 4].map((i) => {
    const p = 1 - (((frame / 24 + i * 0.2) % 1) + 1) % 1;
    return { p, i };
  });
  // lane chevrons flow in the carton's direction
  const chev = [0, 1, 2, 3].map((i) => {
    const p = (((frame / 26 + i * 0.25) % 1) + 1) % 1;
    return { p, i };
  });

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 54, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 37, fontWeight: 900, color: "#fff" }}>
          التاجر يوثّق قطعته… <span style={{ color: COLORS.gold400 }}>وأنت تشوف الحالة</span>
        </div>
        <StatusPill text={sent ? "VERIFICATION · قيد المطابقة" : "PREPARED · جاهزة للتسليم"} color={sent ? COLORS.emerald : COLORS.gold400} />
      </div>

      {/* merchant proof card — right side */}
      <div style={{ position: "absolute", right: 110, top: 168, width: 440, padding: 22, borderRadius: 22, background: "rgba(26,24,20,0.94)", border: "1px solid rgba(196,169,92,0.45)", boxShadow: "0 30px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.07)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.gold400 }}>من جهة التاجر</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.35)" }}>ورشة الخليج · جدة</div>
        </div>
        <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 14 }}>توثيق القطعة</div>
        <div style={{ display: "flex", gap: 10 }}>
          {PROOF.map((s, i) => {
            const pop = spring({ frame: frame - sec(0.4 + i * 0.38), fps, config: { damping: 12, stiffness: 160 } });
            const flash = interpolate(frame, [sec(0.4 + i * 0.38), sec(0.4 + i * 0.38) + 7], [0.85, 0], cl);
            const uploaded = sent || frame >= sec(2.4 + i * 0.3);
            return (
              <div key={s} style={{ flex: 1, height: 118, borderRadius: 12, background: "rgba(196,169,92,0.1)", border: `1px solid ${uploaded ? COLORS.gold400 + "88" : "rgba(196,169,92,0.3)"}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, opacity: pop, transform: `translateY(${interpolate(pop, [0, 1], [18, 0])}px)`, overflow: "hidden", position: "relative" }}>
                <div style={{ height: 26, display: "flex", alignItems: "center" }}>
                  {i === 0 ? <IconCamera size={22} color={COLORS.gold400} /> : i === 1 ? <IconVideo size={22} color={COLORS.gold400} /> : <SignatureSquiggle color={COLORS.gold400} />}
                </div>
                <span style={{ fontSize: 11, fontWeight: 800, textAlign: "center" }}>{s}</span>
                {uploaded ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 900, color: COLORS.emerald }}>
                    ✓ وصلت
                  </div>
                ) : null}
                <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: flash, pointerEvents: "none" }} />
              </div>
            );
          })}
        </div>
      </div>

      {/* upload stream between the cards */}
      <div style={{ position: "absolute", left: 570, top: 300, width: 770, height: 150, pointerEvents: "none" }}>
        <div style={{ position: "absolute", top: 62, left: 0, right: 0, height: 3, borderRadius: 3, background: `linear-gradient(90deg, ${COLORS.emerald}aa, ${COLORS.gold400}77)`, opacity: beamOn, boxShadow: `0 0 14px ${COLORS.gold400}55` }} />
        {dots.map(({ p, i }) => (
          <div key={i} style={{ position: "absolute", left: `${p * 100}%`, top: 56 + Math.sin(p * Math.PI) * -24, width: 10, height: 10, borderRadius: 999, background: COLORS.gold400, boxShadow: `0 0 12px ${COLORS.goldGlow}`, opacity: beamOn * Math.sin(p * Math.PI) }} />
        ))}
        <div style={{ position: "absolute", top: 84, left: 0, right: 0, textAlign: "center", fontSize: 13, fontWeight: 800, color: "rgba(255,255,255,0.45)", opacity: beamOn }}>
          رفع الصور والتوثيق إلى المنصة
        </div>
      </div>

      {/* customer status card — left side, clean crossfade on the change */}
      <div style={{ position: "absolute", left: 110, top: 168, width: 430, padding: "22px 24px", borderRadius: 22, background: "rgba(26,24,20,0.94)", border: `1px solid ${sent ? COLORS.emerald + "66" : "rgba(196,169,92,0.35)"}`, boxShadow: sent ? `0 0 40px rgba(34,197,94,0.15), 0 30px 60px rgba(0,0,0,0.5)` : "0 30px 60px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "rgba(255,255,255,0.45)", marginBottom: 10 }}>حالة طلبك</div>
        <div style={{ position: "relative", height: 44 }}>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", opacity: 1 - swap, transform: `translateY(${-interpolate(swap, [0, 1], [0, 14])}px)` }}>
            <span style={{ fontSize: 30, fontWeight: 900, color: "#fff" }}>تم التجهيز</span>
          </div>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", opacity: swap, transform: `translateY(${interpolate(swap, [0, 1], [14, 0])}px)` }}>
            <span style={{ fontSize: 30, fontWeight: 900, color: COLORS.emerald }}>قيد المطابقة</span>
          </div>
        </div>
        <div style={{ marginTop: 10, fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.55)", lineHeight: 1.6 }}>
          {sent ? "القطعة دخلت الفحص. فلوسك لسا محفوظة عند المنصة." : "التاجر خلّص التجهيز وبيسلّمها للمطابقة."}
        </div>
        {sent ? (
          <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 8, color: COLORS.emerald, fontWeight: 900, fontSize: 13, opacity: swap }}>
            <div style={{ width: 8, height: 8, borderRadius: 999, background: COLORS.emerald, boxShadow: `0 0 10px ${COLORS.emerald}` }} />
            VERIFICATION
          </div>
        ) : null}
      </div>

      {/* 3D floor stage — a lit lane the carton slides along (merchant → platform) */}
      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 62%", pointerEvents: "none" }}>
        <World tilt={tilt} orbit={orbit} scale={0.8} top="74%">
          <Floor />
          <FloorGlow y={40} color={COLORS.gold400} r={430} opacity={0.5} />
          <FloorGlow y={40} color={COLORS.gold600} r={280} opacity={0.3} />
          {/* the lane */}
          <GroundDecal
            x={75}
            y={40}
            w={640}
            h={140}
            style={{
              borderRadius: 24,
              background: `linear-gradient(180deg, rgba(36,29,15,0.85), rgba(15,14,12,0.9))`,
              border: `2px solid ${COLORS.gold400}88`,
              boxShadow: `0 0 34px ${COLORS.goldGlow}, inset 0 0 30px rgba(168,139,62,0.12)`,
            }}
          >
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 22 }}>
              {chev.map(({ p, i }) => (
                <div key={i} style={{ position: "absolute", top: "50%", left: `${(1 - p) * 92 + 4}%`, transform: "translateY(-50%)", width: 0, height: 0, borderTop: "11px solid transparent", borderBottom: "11px solid transparent", borderRight: `16px solid ${COLORS.gold400}`, opacity: 0.7 * Math.sin(p * Math.PI) }} />
              ))}
            </div>
          </GroundDecal>
          <Carton x={interpolate(travel, [0, 1], [300, -150])} y={40} z={6 + Math.abs(Math.sin(travel * Math.PI * 3)) * 5} />
        </World>
      </div>
    </AbsoluteFill>
  );
};