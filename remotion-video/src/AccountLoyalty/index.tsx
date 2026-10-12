import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar } from "./components/Shared";
import { FXLayer, FrameBackground, ScaleSlam, Vignette } from "./fx";
import { ClimbScene } from "./scenes/ClimbScene";
import { CtaScene } from "./scenes/CtaScene";
import { OrbitHubScene } from "./scenes/OrbitHubScene";
import { ProfitClimbScene } from "./scenes/ProfitClimbScene";
import { RateHookScene } from "./scenes/RateHookScene";
import { WalletClimbScene } from "./scenes/WalletClimbScene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";

export type AccountLoyaltyProps = {
  showCaptions?: boolean;
};

/**
 * 45s Customer Loyalty — Concept E «تسلق النسبة».
 * Hero = climbing cashback % (2→6). Full-bleed. ScaleSlam hard cuts.
 * NOT SoftFade / GoldMorph / Ribbon. No admin / referrals.
 */
export const AccountLoyalty: React.FC<AccountLoyaltyProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[AccountLoyalty] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  const wrap = (duration: number, child: React.ReactNode) => (
    <ScaleSlam sequenceDuration={duration}>
      <CameraStage cam={cam}>{child}</CameraStage>
    </ScaleSlam>
  );

  return (
    <AbsoluteFill style={{ background: COLORS.shell, color: "#fff" }}>
      <FrameBackground />

      <Sequence from={SCENES.rateHook.from} durationInFrames={SCENES.rateHook.duration} name="RateHook">
        {wrap(SCENES.rateHook.duration, <RateHookScene />)}
      </Sequence>
      <Sequence from={SCENES.climb.from} durationInFrames={SCENES.climb.duration} name="Climb">
        {wrap(SCENES.climb.duration, <ClimbScene />)}
      </Sequence>
      <Sequence from={SCENES.orbitHub.from} durationInFrames={SCENES.orbitHub.duration} name="OrbitHub">
        {wrap(SCENES.orbitHub.duration, <OrbitHubScene />)}
      </Sequence>
      <Sequence from={SCENES.wallet.from} durationInFrames={SCENES.wallet.duration} name="Wallet">
        {wrap(SCENES.wallet.duration, <WalletClimbScene />)}
      </Sequence>
      <Sequence from={SCENES.profit.from} durationInFrames={SCENES.profit.duration} name="Profit">
        {wrap(SCENES.profit.duration, <ProfitClimbScene />)}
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
