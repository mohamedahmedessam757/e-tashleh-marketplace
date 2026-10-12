import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { IconCheck, IconCheckCircle2 } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, Box3D, GroundDecal, Wheel } from "../components/Box3D";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Total road distance travelled (world px) between departure and arrival. */
const DIST = 4200;
const DEPART = sec(0.6);
const ARRIVE = sec(5.2);
const FAR = -3400;
const SPAN = 4400;
const TRUCK_Y = 260;

const progressAt = (f: number) => interpolate(f, [DEPART, ARRIVE], [0, 1], { ...cl, easing: Easing.bezier(0.45, 0, 0.25, 1) });
const offsetAt = (f: number) => progressAt(f) * DIST;
const wrapY = (base: number, off: number) => ((((base + off - FAR) % SPAN) + SPAN) % SPAN) + FAR;
const fog = (y: number) => interpolate(y, [FAR, FAR + 1100], [0, 1], cl);

const MILESTONES = [
  { t: 1.5, label: "طلعت من المخزن" },
  { t: 2.7, label: "في الطريق للرياض" },
  { t: 4.0, label: "مع المندوب" },
];

const BUILDINGS = Array.from({ length: 16 }, (_, i) => {
  const side = i % 2 === 0 ? -1 : 1;
  const k = Math.floor(i / 2);
  return { side, base: k * 550 + (side > 0 ? 260 : 0), sz: 150 + ((i * 73) % 230), sy: 200 + ((i * 41) % 120), tint: i % 3 };
});

const buildingFaces = (tint: number, op: number) => {
  const accent = tint === 0 ? "196,169,92" : tint === 1 ? "168,139,62" : "142,121,80";
  const windows = `repeating-linear-gradient(0deg, transparent 0 14px, rgba(${accent},0.22) 14px 20px), repeating-linear-gradient(90deg, transparent 0 16px, rgba(0,0,0,0.6) 16px 24px)`;
  return {
    faces: {
      top: { background: "linear-gradient(135deg, #2a2418, #1a160f)", border: `1px solid rgba(${accent},0.25)` },
      front: { background: `${windows}, linear-gradient(180deg, #221c14, #14110c)`, borderTop: `2px solid rgba(${accent},0.45)` },
      left: { background: `${windows}, linear-gradient(180deg, #1c1812, #100e0a)` },
      right: { background: `${windows}, linear-gradient(180deg, #1a1610, #0e0c09)` },
    },
    op,
  };
};

/** Ship — مشهد 3D حقيقي: كاميرا مطاردة خلف شاحنة 3D على طريق ممتد للأفق، مباني 3D تمر جنبها،
 *  بوابات تتبع تنور أخضر لما تعدي منها، وفي الآخر توقف عند باب بيت العميل. */
export const ShipScene: React.FC = () => {
  const frame = useCurrentFrame();
  const off = offsetAt(frame);
  const prog = progressAt(frame);
  const arrived = frame >= ARRIVE;
  const moving = !arrived && frame > DEPART;
  const outForDelivery = frame >= sec(MILESTONES[2].t);

  const tilt = interpolate(frame, [0, ARRIVE, sec(6.6)], [70, 67, 63], cl);
  const orbit = interpolate(frame, [0, sec(2.5), ARRIVE, sec(6.6)], [-16, -4, 10, 22], { ...cl, easing: Easing.inOut(Easing.sin) });
  const worldTop = interpolate(frame, [ARRIVE, sec(6.6)], [56, 58], cl);

  const bob = moving ? Math.sin(frame / 3.2) * 1.6 : 0;
  const wheelAngle = (off / 26) * (180 / Math.PI);
  const houseY = 150 - DIST + off;
  const arriveP = interpolate(frame, [ARRIVE, ARRIVE + 14], [0, 1], cl);

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 30, fontWeight: 900, color: "#fff" }}>
          شحنة وحدة… <span style={{ color: COLORS.cyan }}>تتبع وحدة</span>
        </div>
        <StatusPill
          text={arrived ? "DELIVERED ✓ وصلت" : outForDelivery ? "OUT_FOR_DELIVERY · مع المندوب" : "SHIPPED · في الطريق"}
          color={arrived ? COLORS.emerald : outForDelivery ? COLORS.gold400 : COLORS.cyan}
        />
      </div>

      {/* المسرح ثلاثي الأبعاد */}
      <div
        style={{
          position: "relative",
          width: 1600,
          height: 600,
          borderRadius: 24,
          overflow: "hidden",
          border: "1px solid rgba(196,169,92,0.2)",
          boxShadow: "0 50px 110px rgba(0,0,0,0.55)",
          background: "radial-gradient(ellipse at 50% 0%, rgba(168,139,62,0.16) 0%, transparent 55%), linear-gradient(180deg, #0c0b09 0%, #141210 45%, #16140f 100%)",
          perspective: 1000,
          perspectiveOrigin: "50% 30%",
        }}
      >
        {/* نجوم السماء */}
        {[120, 300, 520, 760, 980, 1180, 1390, 1500].map((x, i) => (
          <div key={x} style={{ position: "absolute", left: x, top: 24 + ((i * 37) % 70), width: 2, height: 2, borderRadius: 999, background: "#fff", opacity: 0.25 + Math.sin(frame / 20 + i) * 0.2 }} />
        ))}

        {/* العالم */}
        <div style={{ position: "absolute", left: "50%", top: `${worldTop}%`, width: 0, height: 0, transformStyle: "preserve-3d", transform: `scale3d(0.6, 0.6, 0.6) rotateX(${tilt}deg) rotateZ(${orbit}deg)` }}>
          {/* الأرض */}
          <GroundDecal
            x={0}
            y={-1300}
            w={3600}
            h={5600}
            style={{
              background: `repeating-linear-gradient(0deg, rgba(196,169,92,0.06) 0 2px, transparent 2px 120px), repeating-linear-gradient(90deg, rgba(196,169,92,0.05) 0 2px, transparent 2px 120px), #100e0b`,
              backgroundPosition: `0 ${off % 120}px, 0 0, 0 0`,
              maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)",
            }}
          />
          {/* الطريق */}
          <GroundDecal x={0} y={-1300} z={1} w={380} h={5600} style={{ background: "linear-gradient(90deg, #16130e, #1e1a14 50%, #16130e)", borderLeft: "4px solid rgba(196,169,92,0.55)", borderRight: "4px solid rgba(196,169,92,0.55)", maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)" }} />
          {/* خط منتصف الطريق — يتحرك مع السرعة */}
          <GroundDecal x={0} y={-1300} z={2} w={8} h={5600} style={{ background: "repeating-linear-gradient(180deg, rgba(232,216,168,0.7) 0 70px, transparent 70px 150px)", backgroundPosition: `0 ${off % 150}px`, maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)" }} />
          {/* حواف نيون */}
          {[-196, 196].map((x) => (
            <GroundDecal key={x} x={x} y={-1300} z={2} w={3} h={5600} style={{ background: COLORS.cyan, boxShadow: `0 0 14px ${COLORS.cyan}`, opacity: 0.55, maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)" }} />
          ))}

          {/* المباني 3D */}
          {BUILDINGS.map((b, i) => {
            const y = wrapY(b.base, off);
            if (y > 640) return null;
            if (b.side > 0 && houseY > FAR && Math.abs(y - houseY) < 420) return null;
            const { faces, op } = buildingFaces(b.tint, fog(y));
            return <Box3D key={i} x={b.side * 620} y={y} sx={200} sy={b.sy} sz={b.sz} faces={faces} opacity={op} />;
          })}

          {/* بوابات التتبع — تنور أخضر لما تعدي الشاحنة منها */}
          {MILESTONES.map((m) => {
            const y = TRUCK_Y - offsetAt(sec(m.t)) + off;
            if (y < FAR || y > 900) return null;
            const passed = frame >= sec(m.t);
            const c = passed ? COLORS.emerald : COLORS.cyan;
            const glow = passed ? "rgba(34,197,94,0.6)" : "rgba(196,169,92,0.5)";
            const pillar = { background: `linear-gradient(180deg, ${c}, rgba(20,16,10,0.9))`, boxShadow: `0 0 18px ${glow}` };
            const op = fog(y) * interpolate(frame, [sec(m.t) + 14, sec(m.t) + 26], [1, 0], cl);
            if (op <= 0) return null;
            return (
              <React.Fragment key={m.t}>
                <Box3D x={-232} y={y} sx={16} sy={16} sz={230} faces={{ front: pillar, left: pillar, right: pillar, top: { background: c } }} opacity={op} />
                <Box3D x={232} y={y} sx={16} sy={16} sz={230} faces={{ front: pillar, left: pillar, right: pillar, top: { background: c } }} opacity={op} />
                <Box3D x={0} y={y} z={230} sx={480} sy={16} sz={18} faces={{ front: { background: c, boxShadow: `0 0 24px ${glow}` }, top: { background: c }, back: { background: c } }} opacity={op} />
                <Billboard x={0} y={y} z={262} tilt={tilt} orbit={orbit} scale={1.55}>
                  <div style={{ opacity: op, display: "flex", alignItems: "center", gap: 8, padding: "8px 15px", borderRadius: 12, background: "rgba(15,14,12,0.9)", border: `1.5px solid ${c}`, boxShadow: `0 0 24px ${glow}`, fontSize: 15, fontWeight: 900, color: "#fff" }}>
                    {passed ? <IconCheckCircle2 size={16} color={c} /> : <div style={{ width: 9, height: 9, borderRadius: 999, background: c }} />}
                    {m.label}
                  </div>
                </Billboard>
              </React.Fragment>
            );
          })}

          {/* بيت العميل */}
          {houseY > FAR ? (
            <React.Fragment>
              <GroundDecal x={360} y={houseY + 150} z={1} w={260} h={120} style={{ borderRadius: 18, background: `radial-gradient(ellipse, rgba(34,197,94,${0.15 + arriveP * 0.3}) 0%, transparent 70%)` }} />
              <Box3D
                x={360}
                y={houseY}
                sx={230}
                sy={200}
                sz={190}
                opacity={fog(houseY)}
                faces={{
                  top: { background: "linear-gradient(135deg, #3a2f18, #241d0f)", border: "1px solid rgba(196,169,92,0.5)" },
                  front: { background: "linear-gradient(180deg, #241e14, #16130e)", borderTop: "3px solid rgba(196,169,92,0.7)" },
                  left: { background: "linear-gradient(180deg, #1e1a12, #120f0c)" },
                  right: { background: "linear-gradient(180deg, #1c1812, #100e0a)" },
                }}
                content={{
                  front: (
                    <React.Fragment>
                      <div style={{ position: "absolute", left: 30, top: 34, width: 44, height: 40, borderRadius: 4, background: "rgba(196,169,92,0.35)", boxShadow: "0 0 16px rgba(196,169,92,0.4)" }} />
                      <div style={{ position: "absolute", right: 30, top: 34, width: 44, height: 40, borderRadius: 4, background: "rgba(196,169,92,0.35)", boxShadow: "0 0 16px rgba(196,169,92,0.4)" }} />
                      <div style={{ position: "absolute", left: "50%", bottom: 0, width: 58, height: 96, transform: "translateX(-50%)", borderRadius: "8px 8px 0 0", background: `linear-gradient(180deg, rgba(34,197,94,${0.35 + arriveP * 0.45}), rgba(16,80,60,0.9))`, boxShadow: `0 0 ${20 + arriveP * 30}px rgba(34,197,94,${0.4 + arriveP * 0.4})` }} />
                    </React.Fragment>
                  ),
                }}
              />
              <Billboard x={360} y={houseY} z={230} tilt={tilt} orbit={orbit} scale={1.55}>
                <div style={{ opacity: fog(houseY), display: "flex", alignItems: "center", gap: 8, padding: "8px 15px", borderRadius: 12, background: arrived ? "rgba(16,60,45,0.92)" : "rgba(15,14,12,0.9)", border: `1.5px solid ${arrived ? COLORS.emerald : "rgba(196,169,92,0.7)"}`, boxShadow: arrived ? "0 0 30px rgba(34,197,94,0.55)" : "none", fontSize: 15, fontWeight: 900, color: "#fff", transform: `scale(${1 + arriveP * 0.12 - Math.max(0, arriveP - 0.6) * 0.3})` }}>
                  {arrived ? <IconCheck size={15} strokeWidth={3} color={COLORS.emerald} /> : null}
                  {arrived ? "وصلت لعنوانك" : "عنوانك"}
                </div>
              </Billboard>
            </React.Fragment>
          ) : null}

          {/* ═══ الشاحنة 3D ═══ */}
          <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(0px, ${TRUCK_Y}px, ${bob}px)` }}>
            {/* ضوء الأمام على الطريق */}
            <GroundDecal x={0} y={-330} z={3} w={300} h={420} style={{ background: "radial-gradient(ellipse at 50% 100%, rgba(249,241,216,0.32) 0%, rgba(196,169,92,0.08) 45%, transparent 72%)" }} />
            {/* ظل + توهج تحت الشاحنة */}
            <GroundDecal x={0} y={-20} z={3} w={210} h={400} style={{ borderRadius: 40, background: "radial-gradient(ellipse, rgba(0,0,0,0.75) 30%, rgba(196,169,92,0.18) 62%, transparent 75%)" }} />
            {/* ضوء الفرامل على الأرض عند الوقوف */}
            {arrived ? <GroundDecal x={0} y={170} z={3} w={220} h={120} style={{ background: `radial-gradient(ellipse at 50% 0%, rgba(248,113,113,${0.35 * arriveP}) 0%, transparent 70%)` }} /> : null}

            {/* العجلات */}
            {[-78, 78].flatMap((x) =>
              [-150, 80].map((y) => (
                <React.Fragment key={`${x}${y}`}>
                  <Box3D x={x} y={y} z={2} sx={20} sy={48} sz={48} faces={{ front: { background: "#0b0b0c", borderRadius: 10 }, top: { background: "#141416" } }} />
                  <Wheel x={x + Math.sign(x) * 10.5} y={y} r={26} angle={wheelAngle} />
                </React.Fragment>
              )),
            )}

            {/* الشاصي */}
            <Box3D x={0} y={-30} z={24} sx={142} sy={340} sz={14} faces={{ top: { background: "#121418" }, front: { background: "#0e1013" }, left: { background: "#0e1013" }, right: { background: "#0e1013" } }} />

            {/* الصندوق الخلفي (الحمولة) */}
            <Box3D
              x={0}
              y={50}
              z={38}
              sx={156}
              sy={240}
              sz={156}
              faces={{
                top: { background: "linear-gradient(90deg, #2a2416, #322a1c 50%, #2a2416)", border: "1px solid rgba(196,169,92,0.35)" },
                front: { background: "linear-gradient(180deg, #2c2418, #1a150e)", border: "2px solid rgba(196,169,92,0.55)", boxShadow: "0 0 30px rgba(196,169,92,0.3)" },
                left: { background: "linear-gradient(180deg, #241e14, #16130e)", border: "1px solid rgba(196,169,92,0.3)" },
                right: { background: "linear-gradient(180deg, #221c14, #14110c)", border: "1px solid rgba(196,169,92,0.3)" },
              }}
              content={{
                front: (
                  <React.Fragment>
                    <div style={{ position: "absolute", left: "50%", top: 8, bottom: 8, width: 2, background: "rgba(196,169,92,0.5)" }} />
                    <div style={{ position: "absolute", left: 12, right: 12, top: 44, height: 3, background: "rgba(196,169,92,0.6)" }} />
                    <div style={{ position: "absolute", left: 0, right: 0, top: 56, textAlign: "center", fontSize: 13, fontWeight: 900, letterSpacing: "0.1em", color: COLORS.cyan, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>SA-9214</div>
                    <div style={{ position: "absolute", left: 0, right: 0, top: 78, textAlign: "center", fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.65)" }}>3 قطع · شحنة وحدة</div>
                    {[8, 128].map((l) => (
                      <div key={l} style={{ position: "absolute", left: l, bottom: 10, width: 20, height: 12, borderRadius: 3, background: arrived ? "#f87171" : "#b91c1c", boxShadow: arrived ? "0 0 18px #f87171" : "0 0 8px rgba(185,28,28,0.8)" }} />
                    ))}
                  </React.Fragment>
                ),
                left: <div style={{ position: "absolute", left: 18, right: 18, top: "45%", height: 4, background: COLORS.cyan, boxShadow: `0 0 12px ${COLORS.cyan}`, opacity: 0.8 }} />,
                right: <div style={{ position: "absolute", left: 18, right: 18, top: "45%", height: 4, background: COLORS.cyan, boxShadow: `0 0 12px ${COLORS.cyan}`, opacity: 0.8 }} />,
              }}
            />

            {/* الكابينة */}
            <Box3D
              x={0}
              y={-130}
              z={38}
              sx={150}
              sy={88}
              sz={118}
              faces={{
                top: { background: "linear-gradient(135deg, #322c22, #1e1a14)", border: "1px solid rgba(196,169,92,0.4)" },
                front: { background: "linear-gradient(180deg, #2a241c, #16130e)" },
                left: { background: "linear-gradient(180deg, #262016, #14110c)" },
                right: { background: "linear-gradient(180deg, #221c14, #120f0c)" },
              }}
              content={{
                left: <div style={{ position: "absolute", left: 8, right: 22, top: 10, height: 44, borderRadius: 6, background: "linear-gradient(135deg, rgba(249,241,216,0.4), rgba(196,169,92,0.12))" }} />,
                right: <div style={{ position: "absolute", left: 22, right: 8, top: 10, height: 44, borderRadius: 6, background: "linear-gradient(225deg, rgba(249,241,216,0.4), rgba(196,169,92,0.12))" }} />,
              }}
            />

            {/* تاغات القطع فوق الشاحنة — كل قطعة باسمها */}
            <Billboard x={0} y={50} z={250} tilt={tilt} orbit={orbit} scale={1.55}>
              <div style={{ display: "flex", gap: 7 }}>
                {["مكينة كامري", "صدام أمامي", "قير أوتوماتيك"].map((tag, i) => (
                  <div key={tag} style={{ opacity: interpolate(frame, [sec(0.4 + i * 0.18), sec(0.7 + i * 0.18)], [0, 1], cl), display: "flex", alignItems: "center", gap: 5, padding: "5px 11px", borderRadius: 999, fontSize: 12, fontWeight: 900, color: COLORS.gold400, background: "rgba(20,16,8,0.88)", border: "1px solid rgba(196,169,92,0.6)" }}>
                    <IconCheck size={11} strokeWidth={3} color={COLORS.gold400} />
                    {tag}
                  </div>
                ))}
              </div>
            </Billboard>
          </div>
        </div>

        {/* سرعة — خطوط حركة على الأطراف */}
        {moving
          ? [0, 1, 2, 3, 4, 5].map((i) => {
              const speed = interpolate(prog, [0, 0.3, 0.75, 1], [0, 1, 1, 0], cl);
              const y = 140 + ((i * 71) % 300);
              const x = (frame * 38 + i * 260) % 1800;
              return <div key={i} style={{ position: "absolute", top: y, left: i % 2 ? x - 200 : 1600 - x, width: 140, height: 2, background: "linear-gradient(90deg, transparent, rgba(249,241,216,0.5), transparent)", opacity: speed * 0.6 }} />;
            })
          : null}

        {/* HUD التتبع */}
        <div style={{ position: "absolute", right: 26, top: 24, width: 270, padding: "14px 16px", borderRadius: 16, background: "rgba(15,14,12,0.88)", border: "1px solid rgba(196,169,92,0.3)", boxShadow: "0 18px 40px rgba(0,0,0,0.5)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <span style={{ fontSize: 13.5, fontWeight: 900, color: "#fff" }}>تتبع الشحنة</span>
            <span style={{ fontSize: 11, fontWeight: 900, color: COLORS.cyan, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>SA-9214</span>
          </div>
          {[...MILESTONES, { t: 5.2, label: "وصلت لعنوانك" }].map((m) => {
            const done = frame >= sec(m.t);
            return (
              <div key={m.t} style={{ display: "flex", alignItems: "center", gap: 9, padding: "5px 0" }}>
                <div style={{ width: 18, height: 18, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: done ? COLORS.emerald : "transparent", border: `1.5px solid ${done ? COLORS.emerald : "rgba(255,255,255,0.25)"}` }}>
                  {done ? <IconCheck size={10} strokeWidth={3.5} color="#000" /> : null}
                </div>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: done ? "#fff" : "rgba(255,255,255,0.4)" }}>{m.label}</span>
              </div>
            );
          })}
          <div style={{ marginTop: 10, height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div style={{ width: `${prog * 100}%`, height: "100%", background: `linear-gradient(90deg, ${COLORS.cyan}, ${arrived ? COLORS.emerald : COLORS.cyan})`, boxShadow: `0 0 12px ${COLORS.cyan}` }} />
          </div>
          <div style={{ marginTop: 6, fontSize: 11.5, fontWeight: 900, color: "rgba(255,255,255,0.6)", fontFamily: "ui-monospace, monospace", direction: "ltr", textAlign: "left" }}>{Math.round(prog * 100)}%</div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, color: COLORS.emerald, opacity: interpolate(frame, [ARRIVE, ARRIVE + 12], [0, 1], cl) }}>
        <IconCheckCircle2 size={18} color={COLORS.emerald} />
        وصلت كل القطع مع بعض — جاهزة للمعاينة
      </div>
    </AbsoluteFill>
  );
};