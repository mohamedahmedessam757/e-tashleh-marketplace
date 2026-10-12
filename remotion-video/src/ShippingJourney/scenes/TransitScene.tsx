import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconBell, IconCheck, IconCheckCircle2 } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Van } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Total road distance travelled (world px) between departure and arrival. */
const DIST = 4200;
const DEPART = sec(0.6);
const ARRIVE = sec(5.2);
const FAR = -3400;
const SPAN = 4400;
const VAN_Y = 230;

const progressAt = (f: number) => interpolate(f, [DEPART, ARRIVE], [0, 1], { ...cl, easing: Easing.bezier(0.45, 0, 0.25, 1) });
const offsetAt = (f: number) => progressAt(f) * DIST;
const wrapY = (base: number, off: number) => ((((base + off - FAR) % SPAN) + SPAN) % SPAN) + FAR;
const fog = (y: number) => interpolate(y, [FAR, FAR + 1100], [0, 1], cl);

/** Tracking gates the van passes — each one lights emerald AND fires a notification. */
const MILESTONES = [
  { t: 1.5, label: "طلعت من مركز الشحن" },
  { t: 2.9, label: "على الطريق الدولي" },
  { t: 4.3, label: "وصلت مستودع وجهتك" },
];

const BUILDINGS = Array.from({ length: 16 }, (_, i) => {
  const side = i % 2 === 0 ? -1 : 1;
  const k = Math.floor(i / 2);
  return { side, base: k * 550 + (side > 0 ? 260 : 0), sz: 150 + ((i * 73) % 230), sy: 200 + ((i * 41) % 120), tint: i % 3 };
});

const buildingFaces = (tint: number, op: number) => {
  const accent = tint === 0 ? "196,169,92" : tint === 1 ? "34,197,94" : "148,163,184";
  const windows = `repeating-linear-gradient(0deg, transparent 0 14px, rgba(${accent},0.2) 14px 20px), repeating-linear-gradient(90deg, transparent 0 16px, rgba(0,0,0,0.6) 16px 24px)`;
  return {
    faces: {
      top: { background: "linear-gradient(135deg, #2a2417, #17130c)", border: `1px solid rgba(${accent},0.25)` },
      front: { background: `${windows}, linear-gradient(180deg, #1d1812, #12100b)`, borderTop: `2px solid rgba(${accent},0.45)` },
      left: { background: `${windows}, linear-gradient(180deg, #17130c, #0d0b08)` },
      right: { background: `${windows}, linear-gradient(180deg, #14110b, #0b0906)` },
    },
    op,
  };
};

/**
 * Hero scene — real 3D chase camera behind the branded van on an endless international
 * road: buildings stream past, tracking gates light up emerald as it crosses them,
 * every gate fires a notification toast, and it parks at your local facility.
 * Same cinematic DNA as the praised BulkOrderJourney Ship scene — warm platform palette.
 */
export const TransitScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const off = offsetAt(frame);
  const prog = progressAt(frame);
  const arrived = frame >= ARRIVE;
  const moving = !arrived && frame > DEPART;

  const tilt = interpolate(frame, [0, ARRIVE, sec(6.6)], [70, 67, 63], cl);
  const orbit = interpolate(frame, [0, sec(2.5), ARRIVE, sec(6.6)], [-14, -4, 10, 20], { ...cl, easing: Easing.inOut(Easing.sin) });
  const worldTop = interpolate(frame, [ARRIVE, sec(6.6)], [56, 58], cl);

  const bob = moving ? Math.sin(frame / 3.2) * 1.6 : 0;
  const wheelAngle = (off / 26) * (180 / Math.PI);
  const facilityY = 150 - DIST + off;
  const arriveP = interpolate(frame, [ARRIVE, ARRIVE + 14], [0, 1], cl);

  // latest gate notification toast
  const activeGate = [...MILESTONES].reverse().find((m) => frame >= sec(m.t) && frame < sec(m.t + 2.4));
  const toast = spring({ frame: frame - (activeGate ? sec(activeGate.t) : 0), fps, config: { damping: 13, stiffness: 150 } });

  const hud = spring({ frame: frame - sec(0.4), fps, config: { damping: 15, stiffness: 70 } });

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          على الطريق الدولي… <span style={{ color: COLORS.gold400 }}>وكل محطة إشعار لك</span>
        </div>
        <StatusPill text={arrived ? "ARRIVED_AT_LOCAL_FACILITY · وصلت المنطقة المحلية" : "IN_TRANSIT_TO_DESTINATION · في الطريق"} color={arrived ? COLORS.emerald : COLORS.cyan} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1000, perspectiveOrigin: "50% 30%" }}>
        {/* سماء الليل — نجوم تلمع خفيف */}
        {[120, 300, 520, 760, 980, 1180, 1390, 1500].map((x, i) => (
          <div key={x} style={{ position: "absolute", left: x, top: 100 + ((i * 37) % 90), width: 2, height: 2, borderRadius: 999, background: "#fff", opacity: 0.2 + Math.sin(frame / 20 + i) * 0.15 }} />
        ))}

        <div style={{ position: "absolute", left: "50%", top: `${worldTop}%`, width: 0, height: 0, transformStyle: "preserve-3d", transform: `scale3d(0.62, 0.62, 0.62) rotateX(${tilt}deg) rotateZ(${orbit}deg)` }}>
          {/* الأرض الصحراوية — شبكة تمر مع السرعة */}
          <GroundDecal
            x={0}
            y={-1300}
            w={3600}
            h={5600}
            style={{
              background: `repeating-linear-gradient(0deg, rgba(196,169,92,0.05) 0 2px, transparent 2px 120px), repeating-linear-gradient(90deg, rgba(196,169,92,0.04) 0 2px, transparent 2px 120px), #0d0b08`,
              backgroundPosition: `0 ${off % 120}px, 0 0, 0 0`,
              maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)",
            }}
          />
          {/* الطريق */}
          <GroundDecal x={0} y={-1300} z={1} w={380} h={5600} style={{ background: "linear-gradient(90deg, #17130c, #1d1812 50%, #17130c)", borderLeft: "4px solid rgba(196,169,92,0.55)", borderRight: "4px solid rgba(196,169,92,0.55)", maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)" }} />
          {/* خط منتصف الطريق — يتحرك مع سرعة الفان */}
          <GroundDecal x={0} y={-1300} z={2} w={8} h={5600} style={{ background: "repeating-linear-gradient(180deg, rgba(228,204,150,0.65) 0 70px, transparent 70px 150px)", backgroundPosition: `0 ${off % 150}px`, maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)" }} />
          {/* حواف ذهبية ناعمة */}
          {[-196, 196].map((x) => (
            <GroundDecal key={x} x={x} y={-1300} z={2} w={3} h={5600} style={{ background: COLORS.gold400, boxShadow: `0 0 14px ${COLORS.goldGlow}`, opacity: 0.5, maskImage: "linear-gradient(180deg, transparent 0%, #000 22%)" }} />
          ))}

          {/* المباني تلف وتمر من الجنبين */}
          {BUILDINGS.map((b, i) => {
            const y = wrapY(b.base, off);
            if (y > 640) return null;
            if (facilityY > FAR && Math.abs(y - facilityY) < 420) return null;
            const { faces, op } = buildingFaces(b.tint, fog(y));
            return <Box3D key={i} x={b.side * 620} y={y} sx={200} sy={b.sy} sz={b.sz} faces={faces} opacity={op} />;
          })}

          {/* بوابات التتبع — تنور أخضر لحظة ما تعدي منها الفان */}
          {MILESTONES.map((m) => {
            const y = VAN_Y - offsetAt(sec(m.t)) + off;
            if (y < FAR || y > 900) return null;
            const passed = frame >= sec(m.t);
            const c = passed ? COLORS.emerald : COLORS.gold400;
            const glow = passed ? "rgba(34,197,94,0.6)" : COLORS.goldGlow;
            const pillar = { background: `linear-gradient(180deg, ${c}, rgba(23,19,12,0.9))`, boxShadow: `0 0 18px ${glow}` };
            const op = fog(y) * interpolate(frame, [sec(m.t) + 14, sec(m.t) + 26], [1, 0], cl);
            if (op <= 0) return null;
            return (
              <React.Fragment key={m.t}>
                <Box3D x={-232} y={y} sx={16} sy={16} sz={230} faces={{ front: pillar, left: pillar, right: pillar, top: { background: c } }} opacity={op} />
                <Box3D x={232} y={y} sx={16} sy={16} sz={230} faces={{ front: pillar, left: pillar, right: pillar, top: { background: c } }} opacity={op} />
                <Box3D x={0} y={y} z={230} sx={480} sy={16} sz={18} faces={{ front: { background: c, boxShadow: `0 0 24px ${glow}` }, top: { background: c }, back: { background: c } }} opacity={op} />
                <Billboard x={0} y={y} z={262} tilt={tilt} orbit={orbit} scale={1.55}>
                  <div style={{ opacity: op, display: "flex", alignItems: "center", gap: 8, padding: "8px 15px", borderRadius: 12, background: "rgba(23,19,12,0.9)", border: `1.5px solid ${c}`, boxShadow: `0 0 24px ${glow}`, fontSize: 15, fontWeight: 900, color: "#fff" }}>
                    {passed ? <IconCheckCircle2 size={16} color={c} /> : <div style={{ width: 9, height: 9, borderRadius: 999, background: c }} />}
                    {m.label}
                  </div>
                </Billboard>
              </React.Fragment>
            );
          })}

          {/* مستودع وجهتك — نهاية الرحلة الدولية */}
          {facilityY > FAR ? (
            <React.Fragment>
              <GroundDecal x={360} y={facilityY + 150} z={1} w={260} h={120} style={{ borderRadius: 18, background: `radial-gradient(ellipse, rgba(34,197,94,${0.15 + arriveP * 0.3}) 0%, transparent 70%)` }} />
              <Box3D
                x={360}
                y={facilityY}
                sx={230}
                sy={200}
                sz={190}
                opacity={fog(facilityY)}
                faces={{
                  top: { background: "linear-gradient(135deg, #3a2f18, #241d0f)", border: "1px solid rgba(196,169,92,0.5)" },
                  front: { background: "linear-gradient(180deg, #1c1710, #12100b)", borderTop: "3px solid rgba(196,169,92,0.7)" },
                  left: { background: "linear-gradient(180deg, #17130c, #0e0c09)" },
                  right: { background: "linear-gradient(180deg, #14110b, #0b0906)" },
                }}
                content={{
                  front: (
                    <React.Fragment>
                      <div style={{ position: "absolute", left: 26, right: 26, top: 24, height: 26, borderRadius: 6, background: "rgba(196,169,92,0.3)", boxShadow: "0 0 14px rgba(196,169,92,0.35)" }} />
                      <div style={{ position: "absolute", left: 14, top: 58, fontSize: 11, fontWeight: 900, color: COLORS.gold400, letterSpacing: "0.08em", fontFamily: "ui-monospace, monospace", direction: "ltr" }}>E-TASHLEH HUB</div>
                      <div style={{ position: "absolute", left: "50%", bottom: 0, width: 58, height: 96, transform: "translateX(-50%)", borderRadius: "8px 8px 0 0", background: `linear-gradient(180deg, rgba(34,197,94,${0.35 + arriveP * 0.45}), rgba(10,50,34,0.9))`, boxShadow: `0 0 ${20 + arriveP * 30}px rgba(34,197,94,${0.4 + arriveP * 0.4})` }} />
                    </React.Fragment>
                  ),
                }}
              />
              <Billboard x={360} y={facilityY} z={230} tilt={tilt} orbit={orbit} scale={1.55}>
                <div style={{ opacity: fog(facilityY), display: "flex", alignItems: "center", gap: 8, padding: "8px 15px", borderRadius: 12, background: arrived ? "rgba(6,30,20,0.92)" : "rgba(23,19,12,0.9)", border: `1.5px solid ${arrived ? COLORS.emerald : "rgba(196,169,92,0.7)"}`, boxShadow: arrived ? "0 0 30px rgba(34,197,94,0.55)" : "none", fontSize: 15, fontWeight: 900, color: "#fff", transform: `scale(${1 + arriveP * 0.12 - Math.max(0, arriveP - 0.6) * 0.3})` }}>
                  {arrived ? <IconCheck size={15} strokeWidth={3} color={COLORS.emerald} /> : null}
                  {arrived ? "وصلت مستودع منطقتك" : "مستودع وجهتك"}
                </div>
              </Billboard>
            </React.Fragment>
          ) : null}

          {/* ═══ الفان — الكاميرا تطارده من الخلف ═══ */}
          <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(0px, ${VAN_Y}px, ${bob}px)` }}>
            {/* ضوء أمام الفان على الطريق */}
            <GroundDecal x={0} y={-330} z={3} w={300} h={420} style={{ background: "radial-gradient(ellipse at 50% 100%, rgba(240,222,180,0.3) 0%, rgba(196,169,92,0.08) 45%, transparent 72%)" }} />
            {/* ظل + توهج تحت الفان */}
            <GroundDecal x={0} y={-20} z={3} w={210} h={400} style={{ borderRadius: 40, background: "radial-gradient(ellipse, rgba(0,0,0,0.75) 30%, rgba(196,169,92,0.16) 62%, transparent 75%)" }} />
            {/* ضوء الفرامل عند الوقوف */}
            {arrived ? <GroundDecal x={0} y={170} z={3} w={220} h={120} style={{ background: `radial-gradient(ellipse at 50% 0%, rgba(248,113,113,${0.35 * arriveP}) 0%, transparent 70%)` }} /> : null}

            {/* وسام التتبع فوق الفان */}
            <Billboard x={0} y={-70} z={210} tilt={tilt} orbit={orbit} scale={1.5}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "7px 13px", borderRadius: 999, background: "rgba(23,19,12,0.9)", border: "1px solid rgba(196,169,92,0.6)", boxShadow: `0 0 18px ${COLORS.goldGlow}` }}>
                <span style={{ fontSize: 13, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>SA-7741-26</span>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: "rgba(255,255,255,0.75)" }}>شحنتك على الطريق</span>
              </div>
            </Billboard>

            <Van x={0} y={0} angle={180} wheelSpin={wheelAngle} />
          </div>
        </div>

        {/* خطوط سرعة على الأطراف */}
        {moving
          ? [0, 1, 2, 3, 4, 5].map((i) => {
              const speed = interpolate(prog, [0, 0.3, 0.75, 1], [0, 1, 1, 0], cl);
              const y = 180 + ((i * 71) % 300);
              const x = (frame * 38 + i * 260) % 1800;
              return <div key={i} style={{ position: "absolute", top: y, left: i % 2 ? x - 200 : 1600 - x, width: 140, height: 2, background: "linear-gradient(90deg, transparent, rgba(228,204,150,0.5), transparent)", opacity: speed * 0.55 }} />;
            })
            : null}
      </div>

      {/* HUD التتبع — نفس روح البلك: قائمة محطات + شريط تقدم */}
      <div
        style={{
          position: "absolute",
          right: 26,
          top: 110,
          width: 280,
          padding: "14px 16px",
          borderRadius: 16,
          background: "rgba(21,19,16,0.88)",
          border: "1px solid rgba(196,169,92,0.4)",
          boxShadow: "0 18px 40px rgba(0,0,0,0.55)",
          opacity: hud,
          transform: `translateX(${interpolate(hud, [0, 1], [40, 0])}px)`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 900, color: "#fff" }}>تتبع شحنتك</span>
          <span style={{ fontSize: 11, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>SA-7741-26</span>
        </div>
        {[...MILESTONES, { t: 5.2, label: "مع المندوب قريب" }].map((m) => {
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
        <div style={{ position: "relative", marginTop: 10, height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
          <div style={{ width: `${Math.round(prog * 100)}%`, height: "100%", background: `linear-gradient(90deg, ${COLORS.gold}, ${arrived ? COLORS.emerald : COLORS.gold400})`, boxShadow: `0 0 12px ${COLORS.goldGlow}`, borderRadius: 999 }} />
        </div>
        <div style={{ marginTop: 6, fontSize: 11.5, fontWeight: 900, color: "rgba(255,255,255,0.6)", fontFamily: "ui-monospace, monospace", direction: "ltr", textAlign: "left" }}>{Math.round(prog * 100)}%</div>
      </div>

      {/* إشعار المحطة — ينبثق مع كل بوابة تعديها */}
      {activeGate ? (
        <div
          style={{
            position: "absolute",
            left: 140,
            bottom: 150,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "13px 17px",
            borderRadius: 14,
            background: "rgba(21,19,16,0.94)",
            border: "1px solid rgba(196,169,92,0.55)",
            boxShadow: "0 18px 40px rgba(0,0,0,0.55)",
            opacity: Math.min(1, toast * 1.4),
            transform: `translateY(${interpolate(toast, [0, 1], [20, 0])}px)`,
          }}
        >
          <div style={{ width: 30, height: 30, borderRadius: 999, background: "rgba(196,169,92,0.16)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <IconBell size={15} color={COLORS.gold400} />
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", letterSpacing: "0.08em" }}>تحديث شحنتك</div>
            <div style={{ fontSize: 15, fontWeight: 900, color: "#fff", whiteSpace: "nowrap" }}>{activeGate.label} ✓</div>
          </div>
        </div>
      ) : null}

      {/* خط الوصول */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, color: COLORS.emerald, opacity: interpolate(frame, [ARRIVE + 4, ARRIVE + 16], [0, 1], cl) }}>
        <IconCheckCircle2 size={18} color={COLORS.emerald} />
        وصلت لمستودع منطقتك — باقي خطوة وحدة لين بابك
      </div>
    </AbsoluteFill>
  );
};