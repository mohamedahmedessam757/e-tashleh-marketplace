import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_STACK, SCENES, sec } from "../timeline";

const CUTS = [
  SCENES.roleSelect.from,
  SCENES.loginEntry.from,
  SCENES.otpMethod.from,
  SCENES.otpVerify.from,
  SCENES.welcome.from,
  SCENES.cta.from,
];

const PUNCHES: { at: number; text: string; sub?: string }[] = [
  { at: SCENES.roleSelect.from - 6, text: "١", sub: "اختر دورك" },
  { at: SCENES.loginEntry.from - 6, text: "٢", sub: "سجل الآن" },
  // login → register uses SoftBloomMorph (no kinetic punch)
  { at: SCENES.otpMethod.from - 6, text: "٣", sub: "فعّل حسابك" },
  { at: SCENES.welcome.from - 6, text: "✓", sub: "جاهز!" },
];

const localT = (frame: number, start: number, duration: number) => {
  const t = (frame - start) / duration;
  return t >= 0 && t <= 1 ? t : -1;
};

export const FrameBackground: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 70% 45% at 50% 0%, rgba(168,139,62,0.14), transparent 55%), ${COLORS.shell}`,
      zIndex: 0,
    }}
  />
);

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      zIndex: 60,
      pointerEvents: "none",
      background: "radial-gradient(ellipse 80% 75% at 50% 45%, transparent 42%, rgba(0,0,0,0.62) 100%)",
    }}
  />
);

/** Gold light wipe — cinematic SaaS cut */
export const GoldWipe: React.FC<{ t: number }> = ({ t }) => {
  const opacity = interpolate(t, [0, 0.2, 0.7, 1], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const x = interpolate(t, [0, 1], [-140, 140], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill
      style={{
        zIndex: 70,
        pointerEvents: "none",
        background: "linear-gradient(105deg, transparent 38%, rgba(196,169,92,0.55) 48%, rgba(255,255,255,0.35) 50%, rgba(196,169,92,0.55) 52%, transparent 62%)",
        transform: `translateX(${x}%)`,
        opacity,
        mixBlendMode: "screen",
      }}
    />
  );
};

/** Radial iris expand — portal between scenes */
export const IrisPortal: React.FC<{ t: number }> = ({ t }) => {
  const size = interpolate(t, [0, 1], [0, 160], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const opacity = interpolate(t, [0, 0.15, 0.7, 1], [0, 1, 0.85, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill
      style={{
        zIndex: 72,
        pointerEvents: "none",
        opacity,
        background: `radial-gradient(circle at 50% 48%, transparent ${size * 0.35}%, rgba(15,14,12,0.92) ${size * 0.55}%, ${COLORS.gold} ${size * 0.7}%, transparent ${size}%)`,
      }}
    />
  );
};

/** Impact flash + subtle camera shake via CSS transform on parent handled separately */
export const ImpactFlash: React.FC<{ t: number }> = ({ t }) => {
  const opacity = interpolate(t, [0, 0.12, 0.55, 1], [0, 0.9, 0.25, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill
      style={{
        zIndex: 74,
        pointerEvents: "none",
        background: "radial-gradient(circle at 50% 45%, rgba(255,245,210,0.55), rgba(168,139,62,0.2) 45%, transparent 70%)",
        opacity,
      }}
    />
  );
};

/** Full-screen kinetic number punch between scenes */
export const KineticPunch: React.FC<{ text: string; sub?: string; localFrame: number }> = ({ text, sub, localFrame }) => {
  const { fps } = useVideoConfig();
  const pop = spring({ frame: localFrame, fps, config: { damping: 11, stiffness: 160, mass: 0.55 } });
  const fadeOut = interpolate(localFrame, [14, 26], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const scale = interpolate(pop, [0, 1], [2.4, 1]) * interpolate(localFrame, [0, 26], [1, 1.08], { extrapolateRight: "clamp" });
  const blur = interpolate(localFrame, [0, 6, 14, 26], [12, 0, 0, 8], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        zIndex: 80,
        pointerEvents: "none",
        justifyContent: "center",
        alignItems: "center",
        background: `rgba(15,14,12,${0.55 * fadeOut})`,
        opacity: fadeOut,
        fontFamily: FONT_STACK,
        direction: "rtl",
      }}
    >
      <div
        style={{
          transform: `scale(${scale})`,
          filter: `blur(${blur}px)`,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 140,
            fontWeight: 800,
            color: COLORS.gold400,
            lineHeight: 1,
            textShadow: `0 0 60px ${COLORS.goldGlow}, 0 20px 80px rgba(0,0,0,0.6)`,
            letterSpacing: text === "✓" ? 0 : "0.08em",
          }}
        >
          {text}
        </div>
        {sub ? (
          <div
            style={{
              marginTop: 12,
              fontSize: 28,
              fontWeight: 700,
              color: "#fff",
              letterSpacing: "0.04em",
            }}
          >
            {sub}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** Gold particle burst for success moments */
export const ParticleBurst: React.FC<{ start: number; frame: number }> = ({ start, frame }) => {
  const local = frame - start;
  if (local < 0 || local > 40) return null;
  const particles = Array.from({ length: 18 }, (_, i) => i);
  return (
    <AbsoluteFill style={{ zIndex: 76, pointerEvents: "none" }}>
      {particles.map((i) => {
        const angle = (i / particles.length) * Math.PI * 2;
        const dist = interpolate(local, [0, 40], [0, 220 + (i % 5) * 30], { extrapolateRight: "clamp" });
        const opacity = interpolate(local, [0, 8, 40], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const size = 3 + (i % 4);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `calc(50% + ${Math.cos(angle) * dist}px)`,
              top: `calc(48% + ${Math.sin(angle) * dist}px)`,
              width: size,
              height: size,
              borderRadius: "50%",
              background: i % 3 === 0 ? "#fff" : COLORS.gold400,
              opacity,
              boxShadow: `0 0 10px ${COLORS.goldGlow}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const ScanSweep: React.FC<{ t: number }> = ({ t }) => {
  const opacity = interpolate(t, [0, 0.2, 1], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const top = interpolate(t, [0, 1], [-100, 1180], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        height: 100,
        top,
        zIndex: 71,
        pointerEvents: "none",
        background: "linear-gradient(180deg, transparent, rgba(196,169,92,0.22), transparent)",
        opacity,
      }}
    />
  );
};

/**
 * Soft gold bloom morph — used for Login → Register.
 * Feels like the "سجّل الآن" pill expands into a warm veil, then clears.
 */
export const SoftBloomMorph: React.FC<{ t: number }> = ({ t }) => {
  const veil = interpolate(t, [0, 0.35, 0.65, 1], [0, 0.92, 0.75, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const radius = interpolate(t, [0, 1], [8, 130], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const softGlow = interpolate(t, [0, 0.4, 1], [0, 0.55, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ zIndex: 73, pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          opacity: softGlow,
          background: `radial-gradient(circle at 50% 72%, rgba(196,169,92,0.55) 0%, rgba(168,139,62,0.18) 28%, transparent 62%)`,
        }}
      />
      <AbsoluteFill
        style={{
          opacity: veil,
          background: `radial-gradient(circle at 50% 68%, rgba(255,245,210,0.35) 0%, rgba(26,24,20,0.92) ${radius * 0.35}%, rgba(15,14,12,0.97) ${radius * 0.7}%, ${COLORS.shell} ${radius}%)`,
        }}
      />
      <AbsoluteFill
        style={{
          opacity: interpolate(t, [0.15, 0.45, 0.85], [0, 0.5, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          background: "linear-gradient(180deg, transparent 30%, rgba(196,169,92,0.12) 55%, transparent 80%)",
        }}
      />
    </AbsoluteFill>
  );
};

export const FXLayer: React.FC<{ frame: number }> = ({ frame }) => {
  const bloomT = localT(frame, SCENES.registerForm.from - 8, 36);

  return (
    <>
      {CUTS.map((start) => {
        const wipeT = localT(frame, start, 22);
        const irisT = localT(frame, start, 28);
        const flashT = localT(frame, start, 18);
        return (
          <React.Fragment key={start}>
            {wipeT >= 0 ? <GoldWipe t={wipeT} /> : null}
            {irisT >= 0 ? <IrisPortal t={irisT} /> : null}
            {flashT >= 0 ? <ImpactFlash t={flashT} /> : null}
          </React.Fragment>
        );
      })}

      {bloomT >= 0 ? <SoftBloomMorph t={bloomT} /> : null}

      {PUNCHES.map((p) => {
        const local = frame - p.at;
        if (local < 0 || local > 26) return null;
        return <KineticPunch key={p.at} text={p.text} sub={p.sub} localFrame={local} />;
      })}

      <ParticleBurst start={SCENES.welcome.from} frame={frame} />
      <ParticleBurst start={SCENES.otpVerify.from + sec(5.5)} frame={frame} />

      {(() => {
        const scanT = Math.max(localT(frame, SCENES.hook.from + sec(0.5), 30), localT(frame, SCENES.cta.from, 28));
        return scanT >= 0 ? <ScanSweep t={scanT} /> : null;
      })()}
    </>
  );
};

/** Shake wrapper for impact moments */
export const ImpactShake: React.FC<{ children: React.ReactNode; active: boolean }> = ({ children, active }) => {
  const frame = useCurrentFrame();
  const shake = active
    ? Math.sin(frame * 2.2) * 4 * interpolate(frame % 20, [0, 20], [1, 0], { extrapolateRight: "clamp" })
    : 0;
  return (
    <AbsoluteFill style={{ transform: `translate(${shake}px, ${-shake * 0.4}px)` }}>{children}</AbsoluteFill>
  );
};
