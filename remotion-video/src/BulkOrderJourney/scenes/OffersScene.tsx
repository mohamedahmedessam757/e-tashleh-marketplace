import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconPackage } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { IconStore } from "../../OrderGuarantee/components/Icons";
import { Card } from "../components/Bulk";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type Offer = { merchant: string; city: string; price: number; best?: boolean; t: number };
type Col = { part: string; offers: Offer[] };

const COLS: Col[] = [
  {
    part: "مكينة كامري",
    offers: [
      { merchant: "ورشة الخليج", city: "جدة", price: 4800, t: 1.2 },
      { merchant: "معرض الرياض للتشاليح", city: "الرياض", price: 4500, best: true, t: 1.7 },
      { merchant: "تشليح الدمام", city: "الدمام", price: 5200, t: 2.2 },
    ],
  },
  {
    part: "صدام أمامي",
    offers: [
      { merchant: "معرض الرياض للتشاليح", city: "الرياض", price: 950, t: 2.0 },
      { merchant: "تشليح الدمام", city: "الدمام", price: 850, best: true, t: 2.5 },
    ],
  },
  {
    part: "قير أوتوماتيك",
    offers: [
      { merchant: "ورشة الخليج", city: "جدة", price: 2300, best: true, t: 2.9 },
      { merchant: "معرض الرياض للتشاليح", city: "الرياض", price: 2450, t: 3.3 },
    ],
  },
];

/** كل قطعة بتُختار لحالها — ما فيه رقم إجمالي مجمّع.
 *  التوقيت متزامن مع punches الكاميرا في camera.ts (3.6 / 4.5 / 5.4). */
const selT = (ci: number) => 3.6 + ci * 0.9;

/** غبار ذهبي عائم — طبقة عمق 2.5D خلف الأعمدة. */
const DepthOrbs: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {[
      { x: -620, y: -180, s: 130, o: 0.1, d: 0 },
      { x: 640, y: -260, s: 90, o: 0.08, d: 2.1 },
      { x: -520, y: 260, s: 70, o: 0.07, d: 4.2 },
      { x: 560, y: 300, s: 110, o: 0.06, d: 5.6 },
    ].map((o, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: o.s,
          height: o.s,
          borderRadius: 999,
          background: `radial-gradient(circle, rgba(196,169,92,${o.o}) 0%, transparent 70%)`,
          transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y + Math.sin(frame / 50 + o.d) * 14}px))`,
          filter: "blur(2px)",
        }}
      />
    ))}
  </AbsoluteFill>
);

/** Offers — كل قطعة في الطلب المجمع لها مساحة خاصة بيها: عروضها تطر،
 *  وانت تختار أحسن عرض لكل قطعة لحالها (بدون أي إجمالي مجمّع). */
export const OffersScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const allSelected = frame >= sec(selT(2) + 0.9);

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, fontFamily: FONT_STACK, direction: "rtl", perspective: 1400 }}>
      <DepthOrbs frame={frame} />

      <div style={{ display: "flex", alignItems: "center", gap: 14, transform: "translateZ(60px)" }}>
        <div style={{ fontSize: 30, fontWeight: 900, color: "#fff" }}>
          عروض على <span style={{ color: COLORS.gold400 }}>كل قطعة</span> — وانت تختار
        </div>
        <StatusPill
          text={allSelected ? "AWAITING_SELECTION · اخترت الأفضل لكل قطعة ✓" : "COLLECTING_OFFERS · جاري تجميع العروض"}
          color={allSelected ? COLORS.gold400 : COLORS.blue}
        />
      </div>

      {/* per-part zones — كل قطعة لوحدها في عمق 2.5D */}
      <div style={{ display: "flex", gap: 22, alignItems: "flex-start", transformStyle: "preserve-3d" }}>
        {COLS.map((col, ci) => {
          const selP = interpolate(frame, [sec(selT(ci)), sec(selT(ci) + 0.4)], [0, 1], cl);
          const mid = ci === 1;
          return (
            <div
              key={col.part}
              style={{
                width: 372,
                display: "flex",
                flexDirection: "column",
                gap: 9,
                transformStyle: "preserve-3d",
                transform: `translateZ(${mid ? 46 : 0}px) rotateY(${mid ? 0 : ci === 0 ? 3.5 : -3.5}deg) translateY(${Math.sin(frame / 46 + ci * 2.2) * 5}px)`,
              }}
            >
              <Card frame={frame} from={0.35 + ci * 0.15} fps={fps} style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: 9, direction: "rtl" }}>
                <IconPackage size={15} color={COLORS.cyan} />
                <span style={{ fontSize: 14.5, fontWeight: 900, color: "#fff" }}>{col.part}</span>
                <span style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.35)", marginRight: "auto" }}>{col.offers.length} عروض</span>
              </Card>
              {col.offers.map((o) => {
                const appear = frame >= sec(o.t);
                if (!appear) return null;
                const p = interpolate(frame, [sec(o.t), sec(o.t + 0.35)], [0, 1], cl);
                const best = frame >= sec(selT(ci)) && o.best;
                return (
                  <div
                    key={o.merchant + o.price}
                    style={{
                      opacity: p,
                      transform: `translateX(${-interpolate(p, [0, 1], [30, 0])}px) scale(${interpolate(p, [0, 1], [0.95, best ? 1.02 : 1])})`,
                      padding: "12px 15px",
                      borderRadius: 14,
                      background: best ? "rgba(168,139,62,0.13)" : "rgba(255,255,255,0.04)",
                      border: `1.5px solid ${best ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
                      boxShadow: best ? `0 0 30px ${COLORS.goldGlow}` : "none",
                      display: "flex",
                      alignItems: "center",
                      gap: 11,
                      direction: "rtl",
                    }}
                  >
                    <div style={{ width: 38, height: 38, borderRadius: 11, background: best ? "rgba(168,139,62,0.18)" : "rgba(255,255,255,0.06)", border: `1px solid ${best ? "rgba(168,139,62,0.5)" : "rgba(255,255,255,0.1)"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <IconStore size={17} color={best ? COLORS.gold400 : "rgba(255,255,255,0.5)"} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 900, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{o.merchant}</div>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.4)" }}>{o.city}</div>
                    </div>
                    <div style={{ textAlign: "left" }}>
                      <div style={{ fontSize: 18, fontWeight: 900, color: best ? COLORS.gold400 : "#fff", fontFamily: "ui-monospace, monospace", direction: "ltr" }}>
                        {o.price.toLocaleString("en-US")}
                      </div>
                      <div style={{ fontSize: 9.5, fontWeight: 800, color: "rgba(255,255,255,0.35)", letterSpacing: "0.1em" }}>AED</div>
                    </div>
                    {best ? <IconCheckCircle2 size={17} color={COLORS.gold400} /> : null}
                  </div>
                );
              })}
              {/* اختيارك لهذه القطعة — tag لكل قطعة على حدة (بدون إجمالي) */}
              {frame >= sec(selT(ci) + 0.25) ? (
                <div
                  style={{
                    opacity: selP,
                    transform: `translateY(${interpolate(selP, [0, 1], [10, 0])}px)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "9px 14px",
                    borderRadius: 12,
                    background: "rgba(168,139,62,0.14)",
                    border: `1.5px solid ${COLORS.gold}`,
                    boxShadow: `0 0 26px ${COLORS.goldGlow}`,
                    direction: "rtl",
                  }}
                >
                  <IconCheckCircle2 size={14} color={COLORS.gold400} />
                  <span style={{ fontSize: 12, fontWeight: 900, color: "rgba(255,255,255,0.85)" }}>اختيارك لهذه القطعة</span>
                  <span style={{ fontSize: 15, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>
                    {(col.offers.find((o) => o.best)?.price ?? 0).toLocaleString("en-US")}
                  </span>
                  <span style={{ fontSize: 9.5, fontWeight: 800, color: "rgba(255,255,255,0.35)" }}>AED</span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* خط تعليمي — الشحن يجمّعهم، بس الاختيار والدفع لكل قطعة لحالها */}
      {frame >= sec(6.9) ? (
        <div
          style={{
            opacity: interpolate(frame, [sec(6.9), sec(7.4)], [0, 1], cl),
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 20px",
            borderRadius: 13,
            background: "rgba(59,130,246,0.09)",
            border: "1px solid rgba(59,130,246,0.3)",
            direction: "rtl",
            transform: `translateZ(70px) translateY(${interpolate(frame, [sec(6.9), sec(7.4)], [12, 0], cl)}px)`,
          }}
        >
          <IconPackage size={15} color={COLORS.blue} />
          <span style={{ fontSize: 12.5, fontWeight: 800, color: "rgba(147,197,253,0.9)" }}>
            كل قطعة اختيارها لوحدها — بعدين تتجمع كلها في شحنة وحدة باسمك
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};