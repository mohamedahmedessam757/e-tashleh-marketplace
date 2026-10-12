import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar } from "./components/Shared";
import { FXLayer, FrameBackground, GlassLift, Vignette } from "./fx";
import { CtaScene } from "./scenes/CtaScene";
import { DecisionScene } from "./scenes/DecisionScene";
import { HookScene } from "./scenes/HookScene";
import { LoginCtaScene } from "./scenes/LoginCtaScene";
import { Path1Scene } from "./scenes/Path1Scene";
import { Path2Scene } from "./scenes/Path2Scene";
import { Path3Scene } from "./scenes/Path3Scene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";

export type AccountRecoveryProps = {
  showCaptions?: boolean;
};

/**
 * 45s Account Recovery — all 3 USER choice paths.
 * NO admin dashboard. Resume code shown as email-to-user only.
 * Motion language: floating glass / light sweeps / decision tree (NeuraFlow-inspired presence).
 */
export const AccountRecovery: React.FC<AccountRecoveryProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[AccountRecovery] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  const wrap = (duration: number, child: React.ReactNode) => (
    <GlassLift sequenceDuration={duration}>
      {/* Always center 1280×800 stage inside 1920×1080 — never leave scenes top-left */}
      <CameraStage cam={cam}>{child}</CameraStage>
    </GlassLift>
  );

  return (
    <AbsoluteFill style={{ background: COLORS.shell, color: "#fff" }}>
      <FrameBackground />

      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration} name="Hook">
        {wrap(SCENES.hook.duration, <HookScene />)}
      </Sequence>

      <Sequence from={SCENES.login.from} durationInFrames={SCENES.login.duration} name="Login">
        {wrap(SCENES.login.duration, <LoginCtaScene />)}
      </Sequence>

      <Sequence from={SCENES.decision.from} durationInFrames={SCENES.decision.duration} name="Decision">
        {wrap(SCENES.decision.duration, <DecisionScene />)}
      </Sequence>

      <Sequence from={SCENES.path1.from} durationInFrames={SCENES.path1.duration} name="Path1">
        {wrap(SCENES.path1.duration, <Path1Scene />)}
      </Sequence>

      <Sequence from={SCENES.pick2.from} durationInFrames={SCENES.pick2.duration} name="PickPath2">
        {wrap(SCENES.pick2.duration, <DecisionScene pathsOnly clickCard={2} />)}
      </Sequence>

      <Sequence from={SCENES.path2.from} durationInFrames={SCENES.path2.duration} name="Path2">
        {wrap(SCENES.path2.duration, <Path2Scene />)}
      </Sequence>

      <Sequence from={SCENES.pick3.from} durationInFrames={SCENES.pick3.duration} name="PickPath3">
        {wrap(SCENES.pick3.duration, <DecisionScene pathsOnly clickCard={3} />)}
      </Sequence>

      <Sequence from={SCENES.path3.from} durationInFrames={SCENES.path3.duration} name="Path3">
        {wrap(SCENES.path3.duration, <Path3Scene />)}
      </Sequence>

      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration} name="CTA">
        {wrap(SCENES.cta.duration, <CtaScene />)}
      </Sequence>

      <FXLayer frame={frame} />
      <Vignette />
      <BrandTag />
      <ProgressBar frame={frame} />

      {CAPTIONS.map((cap, i) => (
        <Caption key={i} frame={frame} text={cap.text} from={cap.from} duration={cap.duration} visible={showCaptions} />
      ))}
    </AbsoluteFill>
  );
};
