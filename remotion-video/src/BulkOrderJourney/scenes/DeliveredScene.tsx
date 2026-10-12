import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck, IconStar } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { IconClock, IconShield } from "../../OrderGuarantee/components/Icons";
import { Billboard, Box3D, GroundDecal } from "../components/Box3D";
import { BULK_PARTS, CartonLabel, CRATE, Crate3D, cardboardFaces } from "../components/Crate3D";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const LID_OPEN = sec(0.45);
const RISE_AT = [1.1, 1.55, 2.0];
const COMPLETE = sec(4.4);

/** Deterministic confetti burst for the completion beat. */
const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  angle: (i / 28) * Math.PI * 2 + (i % 3) * 0.17,
  dist: 260 + ((i * 53) % 220),
  size: 6 + (i % 4) * 2,
  color: i % 3 === 0 ? COLORS.gold400 : i % 3 === 1 ? COLORS.emerald : COLORS.cyan,
  spin: (i % 2 ? 1 : -1) * (180 + i * 12),
}));

/** Delivered — الصندوق نفسه (3D) عند باب بيتك: الغطاء ينفتح على مفصّلته،
 *  وكل قطعة تطلع من حجرتها لحالها وتنمسح بحلقة فحص خضراء «سليمة ✓»،
 *  وبعدها التقييم ومهلة الـ24 ساعة، وختام «اكتمل الطلب». */
export const DeliveredScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { CD, FLOOR_Z, WALL_TOP, SLOT_X } = CRATE;

  const tilt = interpolate(frame, [0, sec(6)], [62, 57], cl);
  const orbit = interpolate(frame, [0, sec(2.4), sec(6)], [24, 14, 6], { ...cl, easing: Easing.inOut(Easing.sin) });

  const lidSp = spring({ frame: frame - LID_OPEN, fps, config: { damping: 12, stiffness: 120 } });
  const lidAngle = interpolate(lidSp, [0, 1], [0, 116]);
  const doorGlow = interpolate(frame, [0, sec(0.6)], [0.3, 1], cl);
  const completed = frame >= COMPLETE;

  const titleSp = spring({ frame: frame - 2, fps, config: { damping: 13, stiffness: 150 } });
  const ratingSp = spring({ frame: frame - sec(2.7), fps, config: { damping: 14, stiffness: 120 } });
  const windowSp = spring({ frame: frame - sec(3.2), fps, config: { damping: 14, stiffness: 120 } });
  const burst = interpolate(frame, [COMPLETE, COMPLETE + 26], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: titleSp, transform: `translateY(${interpolate(titleSp, [0, 1], [-24, 0])}px)`, zIndex: 20, marginBottom: -30 }}>
        <div style={{ fontSize: 36, fontWeight: 900, color: "#fff" }}>
          وصلت لباب بيتك! <span style={{ color: COLORS.emerald }}>وكل قطعة سليمة بمحلها</span>
        </div>
        <StatusPill text={completed ? "COMPLETED ✓ الطلب اكتمل" : "DELIVERED · تم التسليم"} color={completed ? COLORS.emerald : COLORS.cyan} />
      </div>

      <div style={{ position: "relative", width: 1600, height: 740, perspective: 1500, perspectiveOrigin: "50% 26%" }}>
        <div style={{ position: "absolute", left: "50%", top: "64%", width: 0, height: 0, transformStyle: "preserve-3d", transform: `scale3d(0.62, 0.62, 0.62) rotateX(${tilt}deg) rotateZ(${orbit}deg)` }}>
          {/* أرضية المدخل */}
          <GroundDecal x={0} y={-200} w={2400} h={1600} style={{ background: "radial-gradient(ellipse at 50% 30%, rgba(51,41,22,0.55) 0%, rgba(15,13,10,0.25) 45%, transparent 70%)" }} />
          <GroundDecal x={420} y={-255} z={1} w={300} h={90} style={{ borderRadius: 14, background: "linear-gradient(90deg, #2b2418, #3a3020 50%, #2b2418)", border: "2px solid rgba(196,169,92,0.35)" }}>
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 900, color: "rgba(196,169,92,0.55)" }}>حيّاك</div>
          </GroundDecal>
          {/* ظل الصندوق */}
          <GroundDecal x={20} y={24} z={2} w={820} h={480} style={{ borderRadius: 60, background: "radial-gradient(ellipse, rgba(0,0,0,0.8) 35%, transparent 72%)" }} />

          {/* واجهة البيت + الباب */}
          <Box3D
            x={0}
            y={-CD / 2 - 230}
            sx={1500}
            sy={40}
            sz={560}
            faces={{
              front: { background: "linear-gradient(180deg, #3a342a 0%, #26221b 100%)", borderTop: "4px solid rgba(196,169,92,0.5)" },
              top: { background: "#2f2a22" },
              left: { background: "#16130f" },
              right: { background: "#16130f" },
            }}
            content={{
              front: (
                <React.Fragment>
                  <div style={{ position: "absolute", inset: 0, opacity: 0.08, background: "repeating-linear-gradient(0deg, rgba(255,255,255,0.6) 0 1px, transparent 1px 48px), repeating-linear-gradient(90deg, rgba(255,255,255,0.6) 0 1px, transparent 1px 96px)" }} />
                  {/* الباب */}
                  <div style={{ position: "absolute", left: "78%", bottom: 0, width: 240, height: 380, transform: "translateX(-50%)", borderRadius: "120px 120px 0 0", border: `5px solid rgba(196,169,92,${0.5 + doorGlow * 0.4})`, background: `linear-gradient(180deg, rgba(196,169,92,${0.12 * doorGlow}), rgba(20,16,10,0.95))`, boxShadow: `0 0 ${50 * doorGlow}px rgba(196,169,92,${0.45 * doorGlow}), inset 0 0 60px rgba(196,169,92,${0.15 * doorGlow})` }}>
                    <div style={{ position: "absolute", left: 22, top: "52%", width: 14, height: 14, borderRadius: 999, background: COLORS.gold400, boxShadow: `0 0 12px ${COLORS.gold400}` }} />
                    <div style={{ position: "absolute", left: "50%", top: 40, transform: "translateX(-50%)", fontSize: 26, fontWeight: 900, color: "rgba(196,169,92,0.75)", fontFamily: "ui-monospace, monospace" }}>12</div>
                  </div>
                  {/* إضاءات الجدار */}
                  {[-200, 200].map((dx) => (
                    <React.Fragment key={dx}>
                      <div style={{ position: "absolute", left: `calc(78% + ${dx}px)`, top: 150, width: 26, height: 40, transform: "translateX(-50%)", borderRadius: 8, background: "#f5d78e", boxShadow: `0 0 ${40 * doorGlow}px rgba(245,215,142,${0.8 * doorGlow})` }} />
                      <div style={{ position: "absolute", left: `calc(78% + ${dx}px)`, top: 190, width: 200, height: 260, transform: "translateX(-50%)", background: `radial-gradient(ellipse at 50% 0%, rgba(245,215,142,${0.16 * doorGlow}) 0%, transparent 70%)` }} />
                    </React.Fragment>
                  ))}
                </React.Fragment>
              ),
            }}
          />

          <Crate3D lidAngle={lidAngle}>
            {BULK_PARTS.map((p, i) => {
              const t = RISE_AT[i];
              const riseSp = spring({ frame: frame - sec(t), fps, config: { damping: 13, stiffness: 95 } });
              const restZ = WALL_TOP + 70 + i * 6;
              const bob = riseSp > 0.98 ? Math.sin((frame - sec(t)) / 11) * 7 : 0;
              const z = interpolate(riseSp, [0, 1], [FLOOR_Z, restZ]) + bob;
              const show = frame >= sec(t) - 1;
              const checked = frame >= sec(t + 0.75);
              const spin = riseSp * (i - 1) * 14 + (checked ? Math.sin((frame - sec(t)) / 24) * 6 : 0);
              const scanP = interpolate(frame, [sec(t + 0.3), sec(t + 0.75)], [0, 1], cl);
              const scanZ = z + scanP * p.sz;
              return (
                <React.Fragment key={p.label}>
                  <Box3D
                    x={SLOT_X[i]}
                    y={0}
                    z={show ? z : FLOOR_Z}
                    sx={p.sx}
                    sy={p.sy}
                    sz={p.sz}
                    extraTransform={`rotateZ(${spin}deg)`}
                    faces={cardboardFaces(checked)}
                    content={{
                      top: <CartonLabel label={p.label} code={p.code} ok={checked} />,
                      front: <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 14, background: "rgba(196,169,92,0.5)" }} />,
                    }}
                  />
                  {/* حلقة الفحص — تمسح الكرتونة من تحت لفوق */}
                  {scanP > 0 && scanP < 1 ? (
                    <GroundDecal x={SLOT_X[i]} y={0} z={scanZ} w={p.sx + 50} h={p.sy + 50} style={{ borderRadius: 18, border: `3px solid ${COLORS.emerald}`, boxShadow: `0 0 26px ${COLORS.emerald}, inset 0 0 26px rgba(34,197,94,0.4)`, background: "rgba(34,197,94,0.08)" }} />
                  ) : null}
                  {checked ? (
                    <Billboard x={SLOT_X[i]} y={0} z={z + p.sz + 40} tilt={tilt} orbit={orbit} scale={1.3}>
                      <div style={{ opacity: interpolate(frame, [sec(t + 0.75), sec(t + 0.95)], [0, 1], cl), transform: `scale(${interpolate(frame, [sec(t + 0.75), sec(t + 0.95)], [0.7, 1], cl)})`, display: "flex", alignItems: "center", gap: 7, padding: "6px 13px", borderRadius: 999, fontSize: 13.5, fontWeight: 900, color: COLORS.emerald, background: "rgba(6,30,22,0.94)", border: `1.5px solid ${COLORS.emerald}`, boxShadow: "0 0 20px rgba(34,197,94,0.5)" }}>
                        <IconCheck size={13} strokeWidth={3.5} color={COLORS.emerald} />
                        {p.label} — سليمة
                      </div>
                    </Billboard>
                  ) : null}
                </React.Fragment>
              );
            })}
          </Crate3D>
        </div>

        {/* بطاقة التقييم — يمين */}
        {ratingSp > 0.01 ? (
          <div style={{ position: "absolute", right: 70, top: 300, opacity: ratingSp, transform: `perspective(900px) rotateY(${interpolate(ratingSp, [0, 1], [-50, -10])}deg) translateX(${interpolate(ratingSp, [0, 1], [80, 0])}px)`, zIndex: 12 }}>
            <div style={{ width: 290, padding: "18px 20px", borderRadius: 20, background: "linear-gradient(160deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))", border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 30px 60px rgba(0,0,0,0.55)", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>وش رأيك بالتجربة؟</div>
              <div style={{ display: "flex", gap: 8 }}>
                {[0, 1, 2, 3, 4].map((i) => {
                  const sp = spring({ frame: frame - sec(3.0 + i * 0.12), fps, config: { damping: 10, stiffness: 180 } });
                  return (
                    <div key={i} style={{ transform: `scale(${interpolate(sp, [0, 1], [0, 1])}) rotate(${interpolate(sp, [0, 1], [-90, 0])}deg)`, filter: sp > 0.9 ? `drop-shadow(0 0 8px ${COLORS.amber})` : "none" }}>
                      <IconStar size={28} color={COLORS.amber} />
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.45)" }}>تقييمك لكل تاجر يفيد غيرك</div>
            </div>
          </div>
        ) : null}

        {/* مهلة الـ24 ساعة — يسار */}
        {windowSp > 0.01 ? (
          <div style={{ position: "absolute", left: 70, top: 300, opacity: windowSp, transform: `perspective(900px) rotateY(${interpolate(windowSp, [0, 1], [50, 10])}deg) translateX(${interpolate(windowSp, [0, 1], [-80, 0])}px)`, zIndex: 12 }}>
            <div style={{ width: 310, padding: "18px 20px", borderRadius: 20, background: "linear-gradient(160deg, rgba(168,139,62,0.16), rgba(168,139,62,0.04))", border: "1px solid rgba(168,139,62,0.5)", boxShadow: "0 30px 60px rgba(0,0,0,0.55), 0 0 30px rgba(196,169,92,0.15)", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ position: "relative", width: 56, height: 56, flexShrink: 0 }}>
                <svg width={56} height={56} style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
                  <circle cx={28} cy={28} r={24} fill="none" stroke="rgba(196,169,92,0.2)" strokeWidth={4} />
                  <circle cx={28} cy={28} r={24} fill="none" stroke={COLORS.gold400} strokeWidth={4} strokeLinecap="round" strokeDasharray={150.8} strokeDashoffset={150.8 * interpolate(frame, [sec(3.3), sec(4.3)], [1, 0], cl)} />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <IconClock size={22} color={COLORS.gold400} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>معك 24 ساعة للإرجاع والنزاع</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.5)", display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <IconShield size={12} color="rgba(255,255,255,0.45)" />
                  وكل قطعة لها ضمانها حسب عرض تاجرها
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* كونفيتي الاكتمال */}
        {burst > 0 && burst < 1
          ? CONFETTI.map((c, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: 800 + Math.cos(c.angle) * c.dist * burst,
                  top: 330 + Math.sin(c.angle) * c.dist * burst * 0.7 + burst * burst * 120,
                  width: c.size,
                  height: c.size * 0.5,
                  borderRadius: 2,
                  background: c.color,
                  opacity: 1 - burst,
                  transform: `rotate(${c.spin * burst}deg)`,
                  zIndex: 14,
                }}
              />
            ))
          : null}
      </div>
    </AbsoluteFill>
  );
};