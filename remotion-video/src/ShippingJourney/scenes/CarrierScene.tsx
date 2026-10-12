import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconTruck } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Carton, Floor, FloorGlow, PulseRing, Van, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const PLATFORM = { x: -330, y: 60 };
const ROAD_X = 150;
const VAN_SCALE = 1.3;
const SCAN_END = 1.4; // s — scan ring finishes, tracking flips live
/** Carton rests inside the trailer at this offset from the van center (hidden by its walls). */
const CARTON_IN_VAN = { x: 0, y: 80 };

/**
 * Carrier pickup — مشهد جديد بالكامل: منصة تسليم مضيئة.
 * حلقة ماسحة تعدي على الكرتون → التتبع يتفعّل → هولوجرام لايف بخريطة مصغرة يطلع فوقه
 * → الفان ييجي على الطريق اللي جنبه → الكرتون يدخل فيه → الفان يمشي لين الأفق،
 * والمشهد اللي بعده بيكمل بنفس لقطة المطاردة خلف الفان — مفيش أي قطع منطقي.
 */
export const CarrierScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const picked = frame >= sec(SCAN_END);

  // scan ring — rises over the carton once, then the tone flips ok
  const scanP = interpolate(frame, [sec(0.3), sec(SCAN_END)], [0, 1], { ...cl, easing: Easing.inOut(Easing.sin) });
  const scanZ = Math.sin(scanP * Math.PI) * 135;

  // carton hovers gently on the platform
  const hoverZ = 10 + Math.sin(frame / 24) * 4;

  // hologram tracking panel above the carton
  const holo = spring({ frame: frame - sec(1.8), fps, config: { damping: 15, stiffness: 90 } });
  const holoFade = interpolate(frame, [sec(4.4), sec(4.8)], [1, 0], cl);
  const holoBob = Math.sin(frame / 27) * 6;
  // live mini-route van icon — loops every 2.5s
  const routeP = frame >= sec(2.2) ? (((frame - sec(2.2)) % 75) / 75) : 0;

  // van slides in along the road, the carton glides into it, then it drives toward the horizon
  const vanInY = interpolate(frame, [sec(4.2), sec(4.7)], [820, 60], { ...cl, easing: Easing.out(Easing.cubic) });
  const vanOutY = interpolate(frame, [sec(5.0), sec(5.8)], [60, -880], { ...cl, easing: Easing.in(Easing.cubic) });
  const vanY = frame < sec(4.2) ? 820 : frame < sec(5.0) ? vanInY : vanOutY;
  const vanDeparting = frame >= sec(5.0);

  const loadX = interpolate(frame, [sec(4.6), sec(5.1)], [PLATFORM.x, ROAD_X], cl);
  const loadY = interpolate(frame, [sec(4.6), sec(5.1)], [PLATFORM.y, 140], cl);
  const cartonX = vanDeparting ? ROAD_X : frame >= sec(4.6) ? loadX : PLATFORM.x;
  const cartonY = vanDeparting ? vanY + CARTON_IN_VAN.y : frame >= sec(4.6) ? loadY : PLATFORM.y;

  const chip = spring({ frame: frame - sec(3.4), fps, config: { damping: 14, stiffness: 120 } });
  const glowPulse = 0.24 + Math.sin(frame / 12) * 0.08;

  const tilt = 60 + Math.sin(frame / 47) * 1.4;
  const orbit = -6 + Math.sin(frame / 45) * 1.4;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          شركة الشحن <span style={{ color: COLORS.emerald }}>تستلم… ويتفعّل التتبع</span>
        </div>
        <StatusPill text={picked ? "PICKED_UP_BY_CARRIER · تم الاستلام" : "AWAITING_CARRIER_PICKUP · بانتظار الناقل"} color={picked ? COLORS.emerald : "#fbbf24"} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 38%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.84} top="62%">
          <Floor />

          {/* الطريق — الفان بيدخل منه ويكمل فيه لين الأفق (نفس طريق مشهد الطريق) */}
          <GroundDecal x={ROAD_X} y={-500} w={250} h={2100} style={{ background: "linear-gradient(90deg, #17130c, #1d1812 50%, #17130c)", borderLeft: "3px solid rgba(196,169,92,0.45)", borderRight: "3px solid rgba(196,169,92,0.45)", maskImage: "linear-gradient(180deg, transparent 0%, #000 25%)" }} />
          <GroundDecal x={ROAD_X} y={-500} w={8} h={2100} style={{ background: "repeating-linear-gradient(180deg, rgba(228,204,150,0.5) 0 60px, transparent 60px 130px)", maskImage: "linear-gradient(180deg, transparent 0%, #000 25%)" }} />

          <FloorGlow x={PLATFORM.x} y={PLATFORM.y} color={picked ? COLORS.emerald : COLORS.gold} r={260} opacity={picked ? glowPulse + 0.1 : glowPulse * 0.7} />

          {/* منصة التسليم — حلقات متوهجة تحت الكرتون */}
          <GroundDecal x={PLATFORM.x} y={PLATFORM.y} w={430} h={430} style={{ borderRadius: "50%", border: "2px solid rgba(196,169,92,0.4)", opacity: 0.75 }} />
          <GroundDecal x={PLATFORM.x} y={PLATFORM.y} w={340} h={340} style={{ borderRadius: "50%", border: `2px dashed ${picked ? COLORS.emerald : "rgba(196,169,92,0.55)"}`, opacity: 0.7 }} />
          <PulseRing frame={frame} color={picked ? COLORS.emerald : COLORS.gold} period={58} r={120} max={260} x={PLATFORM.x} y={PLATFORM.y} />

          {/* حلقة الماسحة تعدي على الكرتون مرة وحدة */}
          {scanP > 0 && scanP < 1 ? (
            <React.Fragment>
              <GroundDecal x={PLATFORM.x} y={PLATFORM.y} w={250} h={250} z={scanZ} style={{ borderRadius: "50%", border: `3px solid ${COLORS.gold400}`, boxShadow: `0 0 24px ${COLORS.goldGlow}`, opacity: 0.9 }} />
              <GroundDecal x={PLATFORM.x} y={PLATFORM.y} w={286} h={286} z={scanZ - 6} style={{ borderRadius: "50%", border: "2px solid rgba(34,197,94,0.5)", boxShadow: "0 0 18px rgba(34,197,94,0.35)", opacity: 0.7 }} />
            </React.Fragment>
          ) : null}

          <Carton x={cartonX} y={cartonY} z={hoverZ} tone={picked ? "ok" : null} />

          {/* هولوجرام التتبع اللايف فوق الكرتون */}
          {holo > 0.02 && holoFade > 0 ? (
            <Billboard x={cartonX} y={cartonY} z={215 + holoBob} tilt={tilt} orbit={orbit} scale={1.35}>
              <div
                style={{
                  width: 420,
                  padding: "16px 20px",
                  borderRadius: 16,
                  background: "rgba(21,19,16,0.9)",
                  border: `1.5px solid ${picked ? COLORS.emerald : "rgba(196,169,92,0.55)"}`,
                  boxShadow: `0 0 30px ${picked ? "rgba(34,197,94,0.3)" : COLORS.goldGlow}, 0 24px 50px rgba(0,0,0,0.5)`,
                  opacity: Math.min(1, holo * 1.2) * holoFade,
                  transform: `translateY(${interpolate(holo, [0, 1], [30, 0])}px)`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <div style={{ width: 9, height: 9, borderRadius: 999, background: COLORS.emerald, boxShadow: `0 0 10px ${COLORS.emerald}`, opacity: 0.5 + Math.abs(Math.sin(frame / 9)) * 0.5 }} />
                    <span style={{ fontSize: 13, fontWeight: 900, color: COLORS.emerald }}>تتبع لايف</span>
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 900, color: COLORS.gold400, fontFamily: "ui-monospace, monospace", direction: "ltr" }}>SA-7741-26</span>
                </div>
                <div style={{ marginTop: 10, height: 26, background: "repeating-linear-gradient(90deg, rgba(196,169,92,0.85) 0 2px, transparent 2px 5px)", borderRadius: 3 }} />
                {/* الخريطة المصغرة — أيقونة الفان تسير على المسار لايف */}
                <div style={{ position: "relative", marginTop: 14, height: 34 }}>
                  <div style={{ position: "absolute", left: 14, right: 14, top: 15, height: 3, borderRadius: 3, background: "rgba(196,169,92,0.35)" }} />
                  <div style={{ position: "absolute", right: 14, top: 8, width: 12, height: 12, borderRadius: 999, background: COLORS.gold400, boxShadow: `0 0 10px ${COLORS.goldGlow}` }} />
                  <div style={{ position: "absolute", left: 8, top: 6, width: 14, height: 14, borderRadius: 999, background: "rgba(34,197,94,0.25)", border: "2px solid rgba(34,197,94,0.7)" }} />
                  <div style={{ position: "absolute", right: 14 + routeP * 352, top: -2, transform: "translateX(50%) scaleX(-1)", display: "flex" }}>
                    <IconTruck size={26} color={COLORS.gold400} />
                  </div>
                  <div style={{ position: "absolute", right: 0, top: 24, fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.55)" }}>مركز الشحن</div>
                  <div style={{ position: "absolute", left: 0, top: 24, fontSize: 10, fontWeight: 900, color: "rgba(255,255,255,0.55)" }}>باب بيتك</div>
                </div>
              </div>
            </Billboard>
          ) : null}

          {/* الفان يدخل من الطريق، يستلم، ويمشي لين الأفق */}
          <Van x={ROAD_X} y={vanY} angle={180} wheelSpin={frame * 14} scale={VAN_SCALE} />
        </World>
      </div>

      {/* chip جانبي — التتبع داخل صفحة طلبك */}
      <div
        style={{
          position: "absolute",
          left: 140,
          bottom: 150,
          display: "flex",
          alignItems: "center",
          gap: 9,
          padding: "13px 17px",
          borderRadius: 14,
          background: "rgba(21,19,16,0.92)",
          border: "1px solid rgba(196,169,92,0.5)",
          boxShadow: "0 18px 40px rgba(0,0,0,0.5)",
          opacity: chip,
          transform: `translateY(${interpolate(chip, [0, 1], [16, 0])}px)`,
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 900, color: "#fff", whiteSpace: "nowrap" }}>رقم التتبع وتحديثاته داخل صفحة طلبك — ما تحتاج تسأل أحد</span>
      </div>
    </AbsoluteFill>
  );
};