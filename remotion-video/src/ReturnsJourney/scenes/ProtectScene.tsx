import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconShieldCheck } from "../../OrderGuarantee/components/Icons";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { Billboard, Box3D, GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { Floor, FloorGlow, PulseRing, World } from "../../ShippingJourney/components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const ORBIT_CHIPS = ["دفعك محفوظ", "إرجاعك مضمون", "نزاعك عادل"];

/** Brushed steel side panel — horizontal seams like a real vault body. */
const steelSide = (mid: string, dark: string): React.CSSProperties => ({
  background: `repeating-linear-gradient(0deg, rgba(0,0,0,0.34) 0 2px, transparent 2px 56px), linear-gradient(180deg, ${mid}, ${dark})`,
  border: "1px solid rgba(196,169,92,0.3)",
});

const RIVET = "rgba(226,200,140,0.75)";

/** Protect — why all of this is safe: a REAL bank vault in full 3D. Your money slides in
 *  at checkout, the locking wheel spins the door shut, the status LED flips green —
 *  and it only opens toward you. */
export const ProtectScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // the gold ingot — your money — slides into the vault
  const inP = interpolate(frame, [sec(1.2), sec(2.2)], [0, 1], { ...cl, easing: Easing.inOut(Easing.sin) });
  const ingotX = interpolate(inP, [0, 1], [430, 0]);
  // fades away in the last stretch — reads as "swallowed by the vault"
  const ingotFade = 1 - interpolate(inP, [0.72, 1], [0, 1], cl);

  // the door seals behind it — locking wheel spins shut, LED flips green
  const sealed = interpolate(frame, [sec(2.1), sec(2.7)], [0, 1], cl);

  const shield = spring({ frame: frame - sec(2.9), fps, config: { damping: 12, stiffness: 130 } });
  const card = spring({ frame: frame - sec(0.5), fps, config: { damping: 14, stiffness: 120 } });

  // one-shot seal flash rings (staggered)
  const flash1 = interpolate(frame, [sec(2.72), sec(3.35)], [0, 1], cl);
  const flash2 = interpolate(frame, [sec(2.82), sec(3.5)], [0, 1], cl);

  const tilt = 56 + Math.sin(frame / 53) * 1.2;
  const orbit = -4 + Math.sin(frame / 60) * 2.2;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900 }}>
          فلوسك داخل خزنة المنصة… <span style={{ color: COLORS.gold400 }}>ما تتحرر إلا وأنت مرتاح</span>
        </div>
        <StatusPill text="ESCROW_PROTECTED · محفوظ" color={COLORS.gold400} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: "50% 42%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.92} top="62%">
          <Floor />
          <FloorGlow x={0} y={20} color={COLORS.gold} r={310} opacity={0.2 + sealed * 0.1} />

          {/* vault feet */}
          {[-92, 92].map((fx) => (
            <Box3D
              key={fx}
              x={fx}
              y={20}
              z={0}
              sx={62}
              sy={205}
              sz={26}
              faces={{
                top: { background: "#100d08" },
                front: { background: "linear-gradient(180deg, #221c13, #120e09)", border: "1px solid rgba(196,169,92,0.4)" },
                back: { background: "#0d0a06" },
                left: { background: "#16120c", border: "1px solid rgba(196,169,92,0.25)" },
                right: { background: "#16120c", border: "1px solid rgba(196,169,92,0.25)" },
              }}
            />
          ))}

          {/* the escrow vault — riveted steel body */}
          <Box3D
            x={0}
            y={20}
            z={26}
            sx={300}
            sy={235}
            sz={250}
            faces={{
              top: { background: "linear-gradient(135deg, #2e2718, #191510)", border: "1px solid rgba(196,169,92,0.55)", boxShadow: "inset 0 0 40px rgba(0,0,0,0.55)" },
              front: { background: "linear-gradient(180deg, #27211a, #161209)", border: "1px solid rgba(196,169,92,0.65)", boxShadow: `0 0 34px rgba(196,169,92,${0.06 + sealed * 0.14})` },
              back: { background: "#12100a" },
              left: steelSide("#1c1710", "#100d08"),
              right: steelSide("#1c1710", "#100d08"),
            }}
            content={{
              front: (
                <div style={{ position: "absolute", inset: 0 }}>
                  {/* corner rivets */}
                  {[
                    { left: 12, top: 12 }, { right: 12, top: 12 }, { left: 12, bottom: 12 }, { right: 12, bottom: 12 },
                    { left: 12, top: "50%" }, { right: 12, top: "50%" },
                  ].map((pos, i) => (
                    <div key={i} style={{ position: "absolute", width: 7, height: 7, borderRadius: 999, background: RIVET, boxShadow: "0 1px 2px rgba(0,0,0,0.7)", ...pos }} />
                  ))}

                  {/* warm interior light spilling while the door is open */}
                  <div
                    style={{
                      position: "absolute", left: "50%", top: "50%", width: 210, height: 210,
                      transform: "translate(-50%, -50%)", borderRadius: "50%",
                      background: "radial-gradient(circle, rgba(238,196,116,0.5) 0%, rgba(196,169,92,0.18) 45%, transparent 72%)",
                      filter: "blur(9px)", opacity: (1 - sealed) * 0.7,
                    }}
                  />

                  {/* door collar — thick bezel around the door opening */}
                  <div
                    style={{
                      position: "absolute", left: "50%", top: "50%", width: 202, height: 202,
                      transform: "translate(-50%, -50%)", borderRadius: "50%",
                      background: "linear-gradient(145deg, #3a3122, #1c1710)",
                      border: "4px solid rgba(196,169,92,0.85)",
                      boxShadow: "inset 0 2px 8px rgba(255,236,190,0.18), inset 0 -4px 12px rgba(0,0,0,0.8), 0 0 26px rgba(196,169,92,0.22)",
                    }}
                  />

                  {/* the vault door — brushed steel plate */}
                  <div
                    style={{
                      position: "absolute", left: "50%", top: "50%", width: 174, height: 174,
                      transform: "translate(-50%, -50%)", borderRadius: "50%",
                      background: "conic-gradient(from 23deg, #3d362b, #262019 12%, #37302a 27%, #221c15 45%, #3a332b 62%, #241e17 78%, #3d362b)",
                      border: "3px solid rgba(214,186,124,0.9)",
                      boxShadow: "inset 0 0 22px rgba(0,0,0,0.75), inset 0 2px 6px rgba(255,240,200,0.14)",
                    }}
                  >
                    {/* 8 locking bolts around the rim */}
                    {Array.from({ length: 8 }, (_, i) => {
                      const a = (i / 8) * Math.PI * 2;
                      return (
                        <div
                          key={i}
                          style={{
                            position: "absolute", left: 87 + Math.cos(a) * 70 - 5, top: 87 + Math.sin(a) * 70 - 5,
                            width: 10, height: 10, borderRadius: 999,
                            background: "radial-gradient(circle at 35% 30%, #e8d5a4, #8a6d38 60%, #4a3a1c)",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.8)",
                          }}
                        />
                      );
                    })}

                    {/* locking wheel — spins shut as it seals */}
                    <div
                      style={{
                        position: "absolute", left: "50%", top: "50%", width: 92, height: 92,
                        transform: `translate(-50%, -50%) rotate(${sealed * 72}deg)`, borderRadius: "50%",
                        border: `5px solid rgba(214,186,124,${0.95 - sealed * 0.2})`,
                        boxShadow: `inset 0 0 14px rgba(0,0,0,0.6), 0 0 16px rgba(196,169,92,${0.25 + sealed * 0.2})`,
                      }}
                    >
                      {[0, 90, 180, 270].map((r) => (
                        <div
                          key={r}
                          style={{
                            position: "absolute", left: "50%", top: "50%", width: 6, height: 36,
                            marginLeft: -3, marginTop: -36, transformOrigin: "50% 100%",
                            transform: `rotate(${r}deg)`, borderRadius: 3,
                            background: "linear-gradient(180deg, #ecd9a0, #96743e)",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.6)",
                          }}
                        />
                      ))}
                      {/* hub with keyhole */}
                      <div
                        style={{
                          position: "absolute", left: "50%", top: "50%", width: 36, height: 36,
                          transform: "translate(-50%, -50%)", borderRadius: "50%",
                          background: "radial-gradient(circle at 35% 30%, #d8bd82, #7c6234 62%, #3c2f14)",
                          boxShadow: "0 2px 6px rgba(0,0,0,0.8)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                        }}
                      >
                        <div style={{ width: 7, height: 14, borderRadius: 3, background: "#1a1408", boxShadow: "inset 0 1px 3px rgba(0,0,0,0.9)" }} />
                      </div>
                    </div>
                  </div>

                  {/* hinges on the right of the door */}
                  {[{ top: "calc(50% - 62px)" }, { top: "calc(50% + 18px)" }].map((pos, i) => (
                    <div
                      key={i}
                      style={{
                        position: "absolute", left: "calc(50% + 98px)", ...pos, width: 15, height: 44,
                        borderRadius: 3, background: "linear-gradient(180deg, #3a2f1c, #241c10)",
                        border: "1.5px solid rgba(196,169,92,0.7)", boxShadow: "0 2px 6px rgba(0,0,0,0.7)",
                      }}
                    />
                  ))}

                  {/* status LED — red while open, green once sealed */}
                  <div style={{ position: "absolute", left: 22, top: 20, width: 46, height: 10, borderRadius: 999, background: "rgba(0,0,0,0.6)", border: "1px solid rgba(196,169,92,0.4)", display: "flex", alignItems: "center", justifyContent: "center", gap: 0 }}>
                    <div style={{ width: 30, height: 5, borderRadius: 999, background: "#f87171", boxShadow: "0 0 10px rgba(248,113,113,0.9)", opacity: 1 - sealed }} />
                    <div style={{ position: "absolute", width: 30, height: 5, borderRadius: 999, background: "#22c55e", boxShadow: `0 0 12px ${COLORS.emerald}`, opacity: sealed }} />
                  </div>

                  {/* brass name plate */}
                  <div style={{ position: "absolute", right: 20, bottom: 18, padding: "4px 9px", borderRadius: 4, background: "linear-gradient(160deg, #4a3c22, #2a2113)", border: "1px solid rgba(214,186,124,0.75)", boxShadow: "0 2px 6px rgba(0,0,0,0.7)" }}>
                    <span style={{ fontSize: 9, fontWeight: 900, letterSpacing: "0.16em", color: "#e8d5a4", fontFamily: "ui-monospace, monospace" }}>ESCROW · الخزنة</span>
                  </div>
                </div>
              ),
            }}
          />

          {/* your money — a gold ingot slides in and stays protected */}
          {inP > 0 && inP < 1 ? (
            <Box3D
              x={ingotX}
              y={182}
              z={118}
              sx={118}
              sy={74}
              sz={54}
              extraTransform={`rotateZ(${interpolate(inP, [0, 1], [-14, 0])}deg)`}
              faces={{
                top: { background: "linear-gradient(135deg, #ecd9a0, #c4a95c)", border: "2px solid rgba(228,204,150,0.9)", boxShadow: `0 0 26px ${COLORS.goldGlow}` },
                front: { background: "linear-gradient(180deg, #d4b072, #96743e)", border: "1px solid rgba(228,204,150,0.7)" },
                back: { background: "#8a6c3c" },
                left: { background: "#a98a52" },
                right: { background: "#a98a52" },
              }}
              content={{
                top: (
                  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: ingotFade }}>
                    <span style={{ fontSize: 15, fontWeight: 900, color: "#4a380e" }}>فلوسك</span>
                  </div>
                ),
              }}
            />
          ) : null}

          {/* one-shot seal flash rings */}
          {flash1 > 0 && flash1 < 1 ? (
            <GroundDecal x={0} y={20} w={330 + flash1 * 300} h={330 + flash1 * 300} style={{ borderRadius: "50%", border: "3px solid rgba(232,213,164,0.85)", opacity: 0.55 * (1 - flash1), boxShadow: `0 0 30px ${COLORS.goldGlow}` }} />
          ) : null}
          {flash2 > 0 && flash2 < 1 ? (
            <GroundDecal x={0} y={20} w={330 + flash2 * 300} h={330 + flash2 * 300} style={{ borderRadius: "50%", border: "2px solid rgba(196,169,92,0.7)", opacity: 0.4 * (1 - flash2) }} />
          ) : null}

          {/* shield emblem rises once sealed */}
          <Billboard x={0} y={20} z={310 + interpolate(shield, [0, 1], [30, 0])} tilt={tilt} orbit={orbit}>
            <div
              style={{
                width: 88,
                height: 88,
                borderRadius: 999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "radial-gradient(circle, rgba(38,30,14,0.95), rgba(21,19,16,0.85))",
                border: "2px solid rgba(196,169,92,0.75)",
                boxShadow: `0 0 34px ${COLORS.goldGlow}, inset 0 0 22px rgba(196,169,92,0.25)`,
                opacity: Math.min(1, shield * 1.3),
                transform: `translateX(-50%) scale(${interpolate(shield, [0, 1], [0.7, 1])})`,
              }}
            >
              <IconShieldCheck size={42} color={COLORS.gold400} strokeWidth={1.8} />
            </div>
          </Billboard>

          <PulseRing frame={frame} color={COLORS.gold400} period={58} r={150} max={320} x={0} y={20} />

          {/* the three guarantees orbit the vault */}
          {ORBIT_CHIPS.map((label, i) => {
            const a = (frame / 55) * Math.PI * 2 + (i * Math.PI * 2) / 3;
            return (
              <Billboard key={label} x={Math.cos(a) * 330} y={20 + Math.sin(a) * 330} z={64} tilt={tilt} orbit={orbit}>
                <div style={{ transform: "translateX(-50%)", padding: "8px 14px", borderRadius: 999, background: "rgba(26,24,20,0.88)", border: "1px solid rgba(196,169,92,0.55)", boxShadow: `0 0 16px ${COLORS.goldGlow}`, whiteSpace: "nowrap" }}>
                  <span style={{ fontSize: 13.5, fontWeight: 900, color: COLORS.gold400 }}>{label}</span>
                </div>
              </Billboard>
            );
          })}
        </World>
      </div>

      {/* why you can relax */}
      {card > 0.02 ? (
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 215,
            width: 330,
            padding: 18,
            borderRadius: 22,
            background: "rgba(21,19,16,0.94)",
            border: "1px solid rgba(196,169,92,0.5)",
            boxShadow: `0 0 26px ${COLORS.goldGlow}, 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: card * 0.96,
            transform: `translateY(${interpolate(card, [0, 1], [26, 0])}px)`,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.12em", color: "rgba(196,169,92,0.9)", fontFamily: "ui-monospace, monospace" }}>ضمان المنصة</div>
          <div style={{ marginTop: 6, fontSize: 15, fontWeight: 900, color: "#fff" }}>المبلغ ما يتحرر إلا لما تقنع</div>
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            {["الدفع محجوز معنا من لحظة الطلب", "الإرجاع له مهلة واضحة ومعروفة", "النزاع قراره موثق وعادل للطرفين"].map((label, i) => {
              const pop = spring({ frame: frame - sec(0.9 + i * 0.45), fps, config: { damping: 13, stiffness: 150 } });
              return (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 9, opacity: Math.min(1, pop * 1.3), transform: `translateX(${interpolate(pop, [0, 1], [14, 0])}px)` }}>
                  <div style={{ width: 8, height: 8, borderRadius: 999, background: COLORS.gold400, boxShadow: `0 0 8px ${COLORS.goldGlow}`, transform: `scale(${interpolate(pop, [0, 1], [0.4, 1])})` }} />
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: "rgba(255,255,255,0.85)" }}>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* release note */}
      <div
        style={{
          position: "absolute",
          left: 130,
          bottom: 160,
          width: 380,
          padding: "16px 18px",
          borderRadius: 16,
          background: "rgba(36,29,15,0.92)",
          border: "1px solid rgba(196,169,92,0.4)",
          opacity: interpolate(frame, [sec(2.6), sec(3.2)], [0, 1], cl),
          boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 900, color: "#fff" }}>وعند ما تستلم وتأكد؟</div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.65)" }}>المبلغ يتحرر للتاجر — ويظل لك إرجاع ونزاع محميين</div>
      </div>
    </AbsoluteFill>
  );
};