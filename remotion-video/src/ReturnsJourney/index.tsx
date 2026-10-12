import React, { useEffect, useState } from "react";
import { AbsoluteFill, Easing, Sequence, continueRender, delayRender, interpolate, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { CameraStage, SceneShell } from "../OrderJourney/components/Shared";
import { Vignette } from "../OrderJourney/fx";
import { resolveCamera } from "./camera";
import { CtaScene } from "./scenes/CtaScene";
import { DisputeScene } from "./scenes/DisputeScene";
import { HookScene } from "./scenes/HookScene";
import { InspectScene } from "./scenes/InspectScene";
import { LoopScene } from "./scenes/LoopScene";
import { ProtectScene } from "./scenes/ProtectScene";
import { ReceiveScene } from "./scenes/ReceiveScene";
import { ReturnScene } from "./scenes/ReturnScene";
import { CAPTIONS, COLORS, FONT_STACK, SCENES, TOTAL_FRAMES, sec } from "./timeline";

export type ReturnsJourneyProps = { showCaptions?: boolean };

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Ambient backdrop — platform style: warm dark shell + gold light pools. */
const BrandBackdrop: React.FC<{ frame: number }> = ({ frame }) => {
  const t = frame / 30;
  const wobble = Math.sin(t * 0.35) * 0.5 + 0.5;
  return (
    <AbsoluteFill style={{ background: COLORS.shell, zIndex: 0 }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at ${36 + wobble * 14}% 26%, rgba(196,169,92,${0.09 + wobble * 0.04}) 0%, transparent 48%),
            radial-gradient(ellipse at ${72 - wobble * 10}% 78%, rgba(168,139,62,${0.13 - wobble * 0.05}) 0%, transparent 44%),
            radial-gradient(ellipse at ${50 - wobble * 8}% 10%, rgba(34,197,94,${0.05 + wobble * 0.03}) 0%, transparent 40%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.05,
          background: `repeating-linear-gradient(115deg, transparent 0px, transparent 120px, rgba(255,255,255,0.5) 121px, transparent 122px)`,
          transform: `translateX(${(frame * 2) % 300}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

/** Deterministic gold/green dust — parallax depth layer. */
const DUST = Array.from({ length: 26 }, (_, i) => {
  const s = Math.sin(i * 127.1) * 43758.5453;
  const r1 = s - Math.floor(s);
  const s2 = Math.sin(i * 311.7) * 12543.21;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 74.7) * 9613.13;
  const r3 = s3 - Math.floor(s3);
  return { x: r1 * 1920, speed: 0.4 + r2 * 1.1, size: 2 + r3 * 4, opacity: 0.08 + r2 * 0.16, green: r3 > 0.72, drift: (r1 - 0.5) * 60 };
});

const Dust: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ zIndex: 12, pointerEvents: "none", overflow: "hidden" }}>
    {DUST.map((p, i) => {
      const y = 1080 - ((p.speed * frame * 2 + p.x) % 1400);
      const x = p.x + Math.sin(frame / (30 + i * 7)) * p.drift;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: p.size,
            height: p.size,
            borderRadius: 999,
            background: p.green ? COLORS.emerald400 : COLORS.gold400,
            opacity: p.opacity,
            boxShadow: `0 0 ${p.size * 3}px ${p.green ? "rgba(22,163,74,0.3)" : COLORS.goldGlow}`,
          }}
        />
      );
    })}
  </AbsoluteFill>
);

/** Beat flash — cycle draw, confirm tap, product reveal, refund, verdict, shield, recap, CTA slam. */
const BEATS = [
  { at: SCENES.hook.from + sec(2.2), color: "rgba(196,169,92,0.3)" },
  { at: SCENES.receive.from + sec(3.2), color: "rgba(34,197,94,0.3)" },
  { at: SCENES.inspect.from + sec(2.4), color: "rgba(196,169,92,0.28)" },
  { at: SCENES.returns.from + sec(5.8), color: "rgba(34,197,94,0.34)" },
  { at: SCENES.dispute.from + sec(5.2), color: "rgba(34,197,94,0.38)" },
  { at: SCENES.protect.from + sec(2.4), color: "rgba(196,169,92,0.3)" },
  { at: SCENES.loop.from + sec(3.0), color: "rgba(34,197,94,0.28)" },
  { at: SCENES.cta.from + sec(2.0), color: "rgba(196,169,92,0.32)" },
];
const FXLayer: React.FC<{ frame: number }> = ({ frame }) => {
  for (const beat of BEATS) {
    const t = (frame - beat.at) / 20;
    if (t >= 0 && t <= 1) {
      const op = interpolate(t, [0, 0.18, 0.7, 1], [0, 0.5, 0.35, 0]);
      return <AbsoluteFill style={{ zIndex: 45, pointerEvents: "none", background: `radial-gradient(circle at 50% 46%, ${beat.color} 0%, transparent 60%)`, opacity: op }} />;
    }
  }
  return null;
};

const WhipBand: React.FC<{ frame: number }> = ({ frame }) => {
  for (const scene of Object.values(SCENES)) {
    const t = (frame - scene.from + 4) / 16;
    if (t >= 0 && t <= 1) {
      const x = interpolate(t, [0, 1], [-40, 140]);
      const op = interpolate(t, [0, 0.2, 0.8, 1], [0, 0.7, 0.35, 0], { ...cl, easing: Easing.out(Easing.cubic) });
      return (
        <AbsoluteFill style={{ zIndex: 42, pointerEvents: "none", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -200, bottom: -200, left: `${x}%`, width: 180, transform: "rotate(12deg)", background: "linear-gradient(90deg, transparent, rgba(196,169,92,0.16), rgba(255,255,255,0.24), transparent)", opacity: op }} />
        </AbsoluteFill>
      );
    }
  }
  return null;
};

const Caption: React.FC<{ frame: number; text: string; from: number; duration: number }> = ({ frame, text, from, duration }) => {
  const opacity = Math.min(interpolate(frame, [from, from + 10], [0, 1], cl), interpolate(frame, [from + duration - 10, from + duration], [1, 0], cl));
  if (opacity <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 52, display: "flex", justifyContent: "center", opacity, zIndex: 65, pointerEvents: "none" }}>
      <div style={{ fontSize: 25, fontWeight: 800, color: "#fff", textShadow: "0 6px 28px rgba(0,0,0,0.85)", fontFamily: FONT_STACK, direction: "rtl" }}>{text}</div>
    </div>
  );
};

/** «الاستلام والإرجاع والنزاع» — the customer's protected path after the knock on the door. */
export const ReturnsJourney: React.FC<ReturnsJourneyProps> = () => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch(() => continueRender(handle));
  }, [handle]);

  const wrap = (scene: React.ReactNode, duration: number, dir: 1 | -1) => (
    <SceneShell duration={duration} dir={dir}>
      <CameraStage cam={cam}>{scene}</CameraStage>
    </SceneShell>
  );

  return (
    <AbsoluteFill
      style={{
        background: COLORS.shell,
        color: "#fff",
        scale: 1.003,
      }}
    >
      <BrandBackdrop frame={frame} />
      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration} name="Hook">{wrap(<HookScene />, SCENES.hook.duration, 1)}</Sequence>
      <Sequence from={SCENES.receive.from} durationInFrames={SCENES.receive.duration} name="Receive">{wrap(<ReceiveScene />, SCENES.receive.duration, -1)}</Sequence>
      <Sequence from={SCENES.inspect.from} durationInFrames={SCENES.inspect.duration} name="Inspect">{wrap(<InspectScene />, SCENES.inspect.duration, 1)}</Sequence>
      <Sequence from={SCENES.returns.from} durationInFrames={SCENES.returns.duration} name="Return">{wrap(<ReturnScene />, SCENES.returns.duration, -1)}</Sequence>
      <Sequence from={SCENES.dispute.from} durationInFrames={SCENES.dispute.duration} name="Dispute">{wrap(<DisputeScene />, SCENES.dispute.duration, 1)}</Sequence>
      <Sequence from={SCENES.protect.from} durationInFrames={SCENES.protect.duration} name="Protect">{wrap(<ProtectScene />, SCENES.protect.duration, -1)}</Sequence>
      <Sequence from={SCENES.loop.from} durationInFrames={SCENES.loop.duration} name="Loop">{wrap(<LoopScene />, SCENES.loop.duration, 1)}</Sequence>
      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration} name="CTA">{wrap(<CtaScene />, SCENES.cta.duration, -1)}</Sequence>
      <Dust frame={frame} />
      <FXLayer frame={frame} />
      <WhipBand frame={frame} />
      <Vignette />
      <div style={{ position: "absolute", top: 18, right: 24, zIndex: 50, fontSize: 12, letterSpacing: "0.12em", color: "rgba(255,255,255,0.22)", fontWeight: 600, fontFamily: FONT_STACK }}>
        E-TASHLEH · PROTECTION
      </div>
      <div style={{ position: "absolute", left: "50%", bottom: 20, transform: "translateX(-50%)", width: 220, height: 2, background: "rgba(255,255,255,0.08)", borderRadius: 2, overflow: "hidden", zIndex: 50 }}>
        <div style={{ width: `${(frame / Math.max(1, TOTAL_FRAMES - 1)) * 100}%`, height: "100%", background: COLORS.cyan }} />
      </div>
      {CAPTIONS.map((cap) => (
        <Caption key={cap.from} frame={frame} text={cap.text} from={cap.from} duration={cap.duration} />
      ))}
    </AbsoluteFill>
  );
};