import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconPackage, IconRefreshCcw } from "../../OrderGuarantee/components/Icons";
import { IconSearch } from "../components/Icons";
import { GlassPanel, Kicker, StatusPill } from "../components/Shared";
import { COLORS, FONT_STACK, HEIGHT, WIDTH, sec } from "../timeline";

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * Verify — full 3D inspection bay: the part floats as a holographic box above a tilted
 * scanning deck, a light beam sweeps across it in two passes, radar rings ping on the deck,
 * then the 100% match seal bursts upward in layered Z.
 */
export const VerifyScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 110 } });
  const success = spring({ frame: frame - sec(4.9), fps, config: { damping: 12, stiffness: 130 } });
  const noteIn = interpolate(frame, [sec(5.6), sec(6.2)], [0, 1], cl);

  // two beam passes sweeping left → right across the deck
  const pass1 = interpolate(frame, [sec(0.8), sec(2.4)], [-0.15, 1.15], cl);
  const pass2 = interpolate(frame, [sec(2.8), sec(4.4)], [-0.15, 1.15], cl);
  const beamActive = (p: number) => p > 0.001 && p < 1.149;

  // radar ping rings on the deck plane
  const pingT = (frame % 50) / 50;

  // floating hologram motion
  const bob = Math.sin(frame / 18) * 8;
  const orbit = Math.sin(frame / 34) * 3.2;
  const chipSpin = Math.sin(frame / 30) * 14;
  const deckTilt = 14;

  const PANEL_W = 900;
  const PANEL_H = 370;

  return (
    <AbsoluteFill
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <Kicker text="المرحلة 3 — الفحص والمطابقة" opacity={interpolate(frame, [4, 16], [0, 1], cl)} />
      <div
        style={{
          opacity: enter,
          fontSize: 42,
          fontWeight: 900,
          color: "#fff",
          letterSpacing: "-0.02em",
          display: "flex",
          alignItems: "center",
          gap: 14,
        }}
      >
        <IconSearch size={36} color={COLORS.cyan} />
        إحنا نفحص القطعة <span style={{ color: COLORS.cyan }}>قبل الشحن</span> — والمطابقة شرط
      </div>

      {/* 3D inspection bay */}
      <div
        style={{
          transform: `perspective(1700px) rotateX(${deckTilt}deg) rotateY(${orbit}deg)`,
          transformStyle: "preserve-3d",
          position: "relative",
          width: PANEL_W,
          height: PANEL_H,
          marginTop: 4,
        }}
      >
        {/* deck surface */}
        <GlassPanel
          style={{
            position: "absolute",
            inset: 0,
            overflow: "hidden",
            background: "linear-gradient(180deg, rgba(196,169,92,0.07), rgba(255,255,255,0.02) 60%, rgba(0,0,0,0.25))",
            border: "1px solid rgba(196,169,92,0.35)",
            boxShadow: success > 0 ? `0 0 90px rgba(34,197,94,${0.28 * success})` : "0 40px 90px rgba(0,0,0,0.5)",
          }}
        >
          {/* deck grid */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: 0.14,
              background:
                "repeating-linear-gradient(0deg, rgba(196,169,92,0.6) 0 1px, transparent 1px 46px), repeating-linear-gradient(90deg, rgba(196,169,92,0.6) 0 1px, transparent 1px 46px)",
              maskImage: "radial-gradient(ellipse at 50% 55%, black 30%, transparent 78%)",
              WebkitMaskImage: "radial-gradient(ellipse at 50% 55%, black 30%, transparent 78%)",
            }}
          />
          {/* success wash */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `radial-gradient(circle at 50% 52%, rgba(34,197,94,${0.24 * success}) 0%, transparent 62%)`,
            }}
          />
        </GlassPanel>

        {/* radar ping rings on deck plane */}
        {[0, 1].map((i) => {
          const t = (pingT + i * 0.5) % 1;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: PANEL_W / 2 - 90,
                top: PANEL_H / 2 - 90,
                width: 180,
                height: 180,
                borderRadius: 999,
                border: `2px solid ${success > 0 ? COLORS.emerald : COLORS.cyan}`,
                transform: `translateZ(8px) scale(${0.35 + t * 1.5})`,
                opacity: (1 - t) * (success > 0 ? 0.35 : 0.3),
              }}
            />
          );
        })}

        {/* scanning beam — vertical light plane sweeping across (clipped to deck) */}
        {[pass1, pass2].map((p, i) =>
          beamActive(p) ? (
            <div
              key={i}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${p * 100}%`,
                width: 170,
                transform: "translateZ(34px) translateX(-50%)",
                borderRadius: 12,
                background: `linear-gradient(90deg, transparent, rgba(196,169,92,${i === 0 ? 0.12 : 0.16}) 55%, rgba(196,169,92,0.6) 76%, rgba(255,255,255,0.85) 82%, rgba(196,169,92,0.6) 88%, rgba(196,169,92,${i === 0 ? 0.12 : 0.16}) 100%, transparent)`,
                maskImage: "linear-gradient(180deg, transparent 0%, black 18%, black 82%, transparent 100%)",
                WebkitMaskImage: "linear-gradient(180deg, transparent 0%, black 18%, black 82%, transparent 100%)",
                opacity: interpolate(p, [-0.15, 0.05, 0.95, 1.15], [0, 1, 1, 0], cl),
              }}
            />
          ) : null,
        )}

        {/* floating part — holographic 3D box */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "46%",
            transform: `translate3d(-50%, calc(-50% + ${bob - success * 10}px), ${70 + success * 30}px) rotateY(${chipSpin}deg)`,
            transformStyle: "preserve-3d",
          }}
        >
          {/* back face — box thickness */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              width: 112,
              height: 112,
              borderRadius: 26,
              background: "rgba(8,20,26,0.9)",
              border: "1px solid rgba(196,169,92,0.25)",
              transform: "translateZ(-18px)",
            }}
          />
          {/* front face */}
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: 26,
              background: "linear-gradient(to top right, rgba(15,14,12,0.95), rgba(196,169,92,0.12))",
              border: `1px solid ${success > 0 ? "rgba(34,197,94,0.7)" : "rgba(196,169,92,0.6)"}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: success > 0 ? `0 0 60px rgba(34,197,94,0.45)` : `0 0 44px rgba(196,169,92,0.3)`,
              transform: `scale(${interpolate(success, [0, 1], [1, 1.08])})`,
            }}
          >
            {success > 0 ? <IconCheckCircle2 size={52} color={COLORS.emerald} /> : <IconPackage size={50} color={COLORS.cyan} />}
          </div>
        </div>

        {/* part label — billboard under the hologram */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "76%",
            transform: `translate(-50%, -50%) translateZ(60px) rotateX(-${deckTilt}deg)`,
            fontSize: 17,
            fontWeight: 900,
            color: "#fff",
            textShadow: "0 4px 20px rgba(0,0,0,0.8)",
            whiteSpace: "nowrap",
          }}
        >
          صدام أمامي
        </div>

        {/* match seal burst — rings rising in Z */}
        {success > 0
          ? [0, 1, 2].map((i) => {
              const t = interpolate(success, [0, 1], [0, 1]) * ((frame - sec(4.9)) / 40);
              const tt = Math.max(0, Math.min(1, t - i * 0.18));
              return (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: PANEL_W / 2 - 70,
                    top: PANEL_H / 2 - 130,
                    width: 140,
                    height: 140,
                    borderRadius: 999,
                    border: `2px solid ${COLORS.emerald}`,
                    transform: `translate3d(0, ${-tt * 60}px, ${40 + i * 40}px) scale(${0.4 + tt * 1.4})`,
                    opacity: (1 - tt) * 0.7,
                  }}
                />
              );
            })
          : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <StatusPill text="فحص المطابقة" color={COLORS.cyan} opacity={1 - success} />
        <StatusPill text="مطابقة 100% ✓" color={COLORS.emerald} opacity={success} />
      </div>

      {/* correction branch — human promise */}
      <GlassPanel
        style={{
          width: 840,
          padding: "16px 22px",
          display: "flex",
          alignItems: "center",
          gap: 14,
          opacity: noteIn,
          transform: `translateY(${interpolate(noteIn, [0, 1], [16, 0])}px)`,
          borderColor: "rgba(251,191,36,0.3)",
        }}
      >
        <IconRefreshCcw size={22} color={COLORS.amber} />
        <div style={{ fontSize: 15, fontWeight: 700, color: "rgba(255,255,255,0.7)", lineHeight: 1.55 }}>
          لو طلع أي اختلاف — <span style={{ fontWeight: 900, color: COLORS.amber }}>نرجّعها للتاجر يظبطها</span> قبل لا توصلك أصلًا.
          الطلب ما يشحن إلا لما يطابق 100%.
        </div>
      </GlassPanel>
    </AbsoluteFill>
  );
};