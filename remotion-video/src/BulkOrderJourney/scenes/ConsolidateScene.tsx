import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheck } from "../../OrderJourney/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, Box3D, GroundDecal } from "../components/Box3D";
import { Card, Waybill } from "../components/Bulk";
import { BULK_PARTS, CartonLabel, CRATE, Crate3D, cardboardFaces } from "../components/Crate3D";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const LID_CLOSE = sec(5.0);

const FLIGHTS = [
  { fromX: -1100, t: 1.0 },
  { fromX: 1100, t: 1.7 },
  { fromX: 1100, t: 2.4 },
];

/** Consolidate — صندوق خشب 3D حقيقي على طبلية: 3 حجرات منفصلة، كل قطعة بكرتونتها تطير وتنزل
 *  في حجرتها لحالها، وبعدها الغطاء يتقفل على مفصّلته ويتختم — شحنة وحدة وكل قطعة بمحلها. */
export const ConsolidateScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { CW, CD, FLOOR_Z, WALL_TOP, SLOT_X } = CRATE;

  const manifestIn = interpolate(frame, [sec(3.4), sec(3.9)], [0, 1], cl);
  const ready = frame >= sec(5.3);

  const tilt = interpolate(frame, [0, sec(6.5)], [56, 60], cl);
  const orbit = interpolate(frame, [0, sec(3.0), sec(6.5)], [-34, -24, -16], { ...cl, easing: Easing.inOut(Easing.sin) });

  const crateDrop = spring({ frame: frame - sec(0.2), fps, config: { damping: 13, stiffness: 120 } });
  const crateZ = interpolate(crateDrop, [0, 1], [520, 0]);

  const lidSp = spring({ frame: frame - LID_CLOSE, fps, config: { damping: 11, stiffness: 150 } });
  const lidAngle = interpolate(lidSp, [0, 1], [112, 0]);
  const slamT = frame - (LID_CLOSE + 8);
  const slam = slamT > 0 && slamT < 12 ? Math.sin(slamT * 1.9) * 3 * (1 - slamT / 12) : 0;
  const ring = interpolate(slamT, [0, 18], [0, 1], cl);
  const stampSp = spring({ frame: frame - sec(5.45), fps, config: { damping: 10, stiffness: 220 } });

  return (
    <AbsoluteFill style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "relative", width: 1600, height: 700, perspective: 1500, perspectiveOrigin: "50% 30%" }}>
        <div style={{ position: "absolute", left: "50%", top: "60%", width: 0, height: 0, transformStyle: "preserve-3d", transform: `scale3d(0.74, 0.74, 0.74) rotateX(${tilt}deg) rotateZ(${orbit}deg)` }}>
          <GroundDecal x={0} y={0} w={2600} h={2000} style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(30,41,59,0.55) 0%, rgba(10,15,25,0.2) 45%, transparent 70%)" }} />
          <GroundDecal x={18} y={24} z={1} w={CW + 180} h={CD + 180} style={{ borderRadius: 60, background: "radial-gradient(ellipse, rgba(0,0,0,0.8) 35%, transparent 72%)", transform: `translate3d(18px, 24px, 1px) scale(${interpolate(crateDrop, [0, 1], [0.5, 1])})` }} />
          {slamT > 0 && ring < 1 ? (
            <GroundDecal x={0} y={0} z={2} w={CW + 200} h={CD + 200} style={{ borderRadius: "50%", border: "3px solid rgba(196,169,92,0.7)", opacity: 1 - ring, transform: `translate3d(0px, 0px, 2px) scale(${0.8 + ring * 0.7})` }} />
          ) : null}

          <Crate3D
            lidAngle={lidAngle}
            offsetX={slam}
            offsetZ={crateZ}
            lidTop={
              frame >= sec(5.45) ? (
                <div style={{ position: "absolute", left: "50%", top: "50%", transform: `translate(-50%, -50%) rotate(-8deg) scale(${interpolate(stampSp, [0, 1], [1.8, 1])})`, opacity: stampSp, padding: "12px 22px", borderRadius: 12, border: `4px solid ${COLORS.emerald}`, color: "#065f46", background: "rgba(236,253,245,0.9)", fontSize: 22, fontWeight: 900, whiteSpace: "nowrap", boxShadow: "0 0 30px rgba(34,197,94,0.6)" }}>
                  ✓ مقفولة وجاهزة للشحن
                </div>
              ) : null
            }
          >
            {BULK_PARTS.map((p, i) => {
              const f = FLIGHTS[i];
              const fly = interpolate(frame, [sec(f.t), sec(f.t + 0.55)], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
              if (fly <= 0) return null;
              const drop = spring({ frame: frame - sec(f.t + 0.55), fps, config: { damping: 12, stiffness: 170 } });
              const landed = frame >= sec(f.t + 0.9);
              const x = interpolate(fly, [0, 1], [f.fromX, SLOT_X[i]]);
              const hoverZ = 380 + Math.sin(fly * Math.PI) * 160;
              const z = interpolate(drop, [0, 1], [hoverZ, FLOOR_Z]);
              const spin = (1 - fly) * (i % 2 === 0 ? 70 : -70);
              const tiltIn = (1 - drop) * (i % 2 === 0 ? 10 : -10);
              return (
                <React.Fragment key={p.label}>
                  <Box3D
                    x={x}
                    y={0}
                    z={z}
                    sx={p.sx}
                    sy={p.sy}
                    sz={p.sz}
                    extraTransform={`rotateZ(${spin}deg) rotateX(${tiltIn}deg)`}
                    faces={cardboardFaces(landed)}
                    content={{
                      top: <CartonLabel label={p.label} code={p.code} ok={landed} />,
                      front: <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 14, background: "rgba(196,169,92,0.5)" }} />,
                    }}
                  />
                  {!landed ? <GroundDecal x={x} y={0} z={FLOOR_Z + 1} w={p.sx} h={p.sy} style={{ borderRadius: 30, background: "radial-gradient(ellipse, rgba(0,0,0,0.55), transparent 70%)", opacity: interpolate(z, [FLOOR_Z, 500], [0.9, 0.2], cl) }} /> : null}
                  {landed && frame < LID_CLOSE ? (
                    <Billboard x={SLOT_X[i]} y={0} z={WALL_TOP + 70} tilt={tilt} orbit={orbit} scale={1.25}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 999, fontSize: 13, fontWeight: 900, color: COLORS.emerald, background: "rgba(6,30,22,0.92)", border: `1.5px solid ${COLORS.emerald}`, boxShadow: "0 0 18px rgba(34,197,94,0.45)", opacity: interpolate(frame, [sec(f.t + 0.9), sec(f.t + 1.1)], [0, 1], cl) }}>
                        <IconCheck size={12} strokeWidth={3.5} color={COLORS.emerald} />
                        {p.label} — بحجرتها
                      </div>
                    </Billboard>
                  ) : null}
                </React.Fragment>
              );
            })}
          </Crate3D>
        </div>

        {frame >= sec(3.4) ? (
          <div style={{ position: "absolute", right: 40, top: 70, opacity: manifestIn, transform: `translateY(${interpolate(manifestIn, [0, 1], [20, 0])}px)`, zIndex: 9 }}>
            <Card frame={frame} from={3.4} fps={fps} glow={`${COLORS.goldGlow}`} borderColor="rgba(168,139,62,0.4)" style={{ width: 340, padding: "16px 18px" }}>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: "#fff", marginBottom: 10 }}>قائمة الشحنة — كل قطعة بمحلها</div>
              {BULK_PARTS.map((p, i) => (
                <div key={p.label} style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 0", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ width: 20, height: 20, borderRadius: 999, background: COLORS.emerald, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <IconCheck size={11} strokeWidth={3.5} color="#000" />
                  </div>
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: "rgba(255,255,255,0.8)" }}>{p.label}</span>
                  <span style={{ fontSize: 10.5, fontWeight: 900, color: COLORS.emerald, marginRight: "auto", fontFamily: "ui-monospace, monospace" }}>حجرة {i + 1}/3</span>
                </div>
              ))}
            </Card>
          </div>
        ) : null}

        {frame >= sec(4.2) ? (
          <div style={{ position: "absolute", left: 110, top: 80, zIndex: 9 }}>
            <Waybill from={4.2} fps={fps} frame={frame} batch="SA-9214" pieces={3} />
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: -20, marginBottom: 60 }}>
        <StatusPill text={ready ? "READY_FOR_SHIPPING · جاهزة للشحن ✓" : "VERIFICATION_SUCCESS · تم التجميع"} color={ready ? COLORS.emerald : COLORS.cyan} />
        <span style={{ fontSize: 13.5, fontWeight: 800, color: "rgba(255,255,255,0.5)" }}>صندوق واحد باسمك — وكل قطعة في حجرتها الخاصة</span>
      </div>
    </AbsoluteFill>
  );
};