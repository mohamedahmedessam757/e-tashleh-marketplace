import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { StatusPill } from "../../OrderJourney/components/Shared";
import { GroundDecal } from "../../BulkOrderJourney/components/Box3D";
import { IconWallet } from "../../OrderGuarantee/components/Icons";
import { Carton, Floor, FloorGlow, World } from "../components/Stage";
import { COLORS, FONT_STACK, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const STAMP_AT = 1.4;
const REFUND_AT = 2.8;
const COIN_FLIGHT = 0.75;
const COINS = [
  { delay: 0.0, size: 46, spin: 380, wob: 0 },
  { delay: 0.22, size: 38, spin: -320, wob: 26 },
  { delay: 0.44, size: 54, spin: 300, wob: -22 },
];
/** screen-space coin path: from the carton (left-center) into the wallet chip (right) */
const COIN_FROM = { x: -70, y: 480 };
const COIN_TO = { x: 645, y: 292 };

/** Second miss, as the customer sees it: the piece is stamped ملغي,
 *  then gold coins arc from it straight into the wallet — no fake cards, just the real carton. */
export const ProtectScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const shakeT = frame - sec(STAMP_AT);
  const shakeX = shakeT >= 0 && shakeT < 14 ? Math.sin(frame * 2.6) * (1 - shakeT / 14) * 9 : 0;
  const stamp = spring({ frame: frame - sec(STAMP_AT), fps, config: { damping: 11, stiffness: 190 } });
  const refund = spring({ frame: frame - sec(REFUND_AT + 0.7), fps, config: { damping: 13, stiffness: 130 } });
  const stamped = frame >= sec(STAMP_AT);
  const flash = stamped ? interpolate(frame - sec(STAMP_AT), [0, 6], [0.35, 0], cl) : 0;
  const tilt = 58 + Math.sin(frame / 45) * 1.5;
  const orbit = Math.sin(frame / 43) * 1.2;
  const walletPulse = refund > 0.9 ? 1 + Math.sin(frame / 6) * 0.02 : 1;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
      {/* stamp flash */}
      <AbsoluteFill style={{ background: "#7f1d1d", opacity: flash, pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 52, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 36, fontWeight: 900, transform: `translateX(${shakeX * 0.4}px)` }}>
          مرة ثانية؟ <span style={{ color: "#f87171" }}>العرض ينلغى وفلوسك ترجع</span>
        </div>
        <StatusPill text={stamped ? "CANCELLED · العرض انلغى" : "NON_MATCHING · الدورة ٢"} color={stamped ? "#f87171" : "#fbbf24"} />
      </div>

      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: "50% 40%" }}>
        <World tilt={tilt} orbit={orbit} scale={0.88} top="64%">
          <Floor />
          {/* red warning pool under the carton, fading as the refund lands */}
          <FloorGlow x={-80} color="#f87171" r={230} opacity={(0.32 - stamp * 0.1) * (1 - refund * 0.55)} />
          {/* emerald pool rising once the money is back */}
          {refund > 0.02 ? <FloorGlow x={-80} color={COLORS.emerald} r={240} opacity={refund * 0.4} /> : null}

          {/* slam dust ring when the stamp lands */}
          {stamped ? (
            <GroundDecal
              x={-80}
              y={40}
              w={interpolate(frame - sec(STAMP_AT), [0, 18], [140, 430], cl)}
              h={interpolate(frame - sec(STAMP_AT), [0, 18], [110, 350], cl)}
              style={{ borderRadius: "50%", border: "3px solid #f87171", opacity: interpolate(frame - sec(STAMP_AT), [0, 18], [0.85, 0], cl), boxShadow: "0 0 18px rgba(248,113,113,0.4)" }}
            />
          ) : null}
          {/* settle ring when the refund completes */}
          {frame >= sec(REFUND_AT + 1.4) ? (
            <GroundDecal
              x={-80}
              y={40}
              w={interpolate(frame - sec(REFUND_AT + 1.4), [0, 16], [220, 340], cl)}
              h={interpolate(frame - sec(REFUND_AT + 1.4), [0, 16], [170, 260], cl)}
              style={{ borderRadius: "50%", border: `2px solid ${COLORS.emerald}`, opacity: interpolate(frame - sec(REFUND_AT + 1.4), [0, 16], [0.8, 0], cl) }}
            />
          ) : null}

          {/* the piece itself — never wrapped in red, just flips to REVIEW once stamped */}
          <Carton x={-80} y={40} z={12} tone={stamped ? "bad" : null} />
        </World>
      </div>

      {/* ملغي stamp slams over the carton */}
      {stamp > 0.02 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 300,
            transform: `translateX(calc(-50% - 70px)) rotate(-9deg) scale(${interpolate(stamp, [0, 1], [1.7, 1])})`,
            opacity: stamp,
            padding: "12px 26px 14px",
            borderRadius: 14,
            border: "5px solid #f87171",
            background: "rgba(48,12,10,0.88)",
            boxShadow: "0 0 36px rgba(248,113,113,0.4), 0 18px 40px rgba(0,0,0,0.5)",
            textAlign: "center",
            zIndex: 15,
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 900, color: "#f87171", whiteSpace: "nowrap" }}>ملغي ✕</div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "rgba(255,255,255,0.75)", whiteSpace: "nowrap" }}>بعد رفضين · الدورة ٢</div>
        </div>
      ) : null}

      {/* gold coins arc from the carton into the wallet */}
      {COINS.map((c, i) => {
        const start = sec(REFUND_AT + c.delay);
        const p = interpolate(frame, [start, start + sec(COIN_FLIGHT)], [0, 1], cl);
        if (p <= 0 || p >= 1) return null;
        const x = COIN_FROM.x + (COIN_TO.x - COIN_FROM.x) * p;
        const y = COIN_FROM.y + (COIN_TO.y - COIN_FROM.y) * p - Math.sin(p * Math.PI) * 150 + c.wob * Math.sin(p * Math.PI * 2);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: "50%",
              top: 0,
              transform: `translate(${x - c.size / 2}px, ${y - c.size / 2}px) rotate(${c.spin * p}deg)`,
              width: c.size,
              height: c.size,
              borderRadius: "50%",
              background: `radial-gradient(circle at 35% 30%, ${COLORS.gold400}, ${COLORS.gold})`,
              border: `2px solid rgba(120,92,30,0.8)`,
              boxShadow: `0 0 18px ${COLORS.goldGlow}, 0 10px 20px rgba(0,0,0,0.45)`,
              zIndex: 20,
            }}
          />
        );
      })}

      {/* wallet chip — the money lands back where it belongs */}
      {refund > 0.02 ? (
        <div
          style={{
            position: "absolute",
            right: 150,
            top: 222,
            width: 330,
            padding: "16px 20px",
            borderRadius: 16,
            background: "rgba(8,30,16,0.92)",
            border: `2px solid ${COLORS.emerald}`,
            boxShadow: `0 0 26px rgba(34,197,94,0.25), 0 24px 50px rgba(0,0,0,0.5)`,
            opacity: refund,
            transform: `translateY(${interpolate(refund, [0, 1], [26, 0])}px) scale(${walletPulse})`,
            zIndex: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 900, color: COLORS.emerald }}>
            <IconWallet size={16} color={COLORS.emerald} /> محفظتك
          </div>
          <div style={{ marginTop: 4, fontSize: 27, fontWeight: 900, color: COLORS.emerald, textShadow: "0 0 16px rgba(34,197,94,0.5)" }}>+ 1,850 ر.س</div>
          <div style={{ marginTop: 3, fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.6)" }}>رجعت لمحفظتك فور الإلغاء</div>
        </div>
      ) : null}

      <div
        style={{
          position: "absolute",
          bottom: 150,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 16,
          fontWeight: 800,
          color: "rgba(255,255,255,0.55)",
          opacity: interpolate(frame, [sec(4.4), sec(5.0)], [0, 1], cl),
          transform: `translateY(${interpolate(frame, [sec(4.4), sec(5.0)], [10, 0], cl)}px)`,
        }}
      >
        ما فيه شحن لقطعة ما طابقت — والحماية على العرض نفسه
      </div>
    </AbsoluteFill>
  );
};