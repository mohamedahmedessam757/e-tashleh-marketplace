import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar } from "./components/Shared";
import { FXLayer, FrameBackground, RibbonEnter, Vignette } from "./fx";
import { CtaScene } from "./scenes/CtaScene";
import { CustomerHubScene } from "./scenes/CustomerHubScene";
import { EarnScene } from "./scenes/EarnScene";
import { HistoryScene } from "./scenes/HistoryScene";
import { HookScene } from "./scenes/HookScene";
import { MerchantScene } from "./scenes/MerchantScene";
import { ShareJoinScene } from "./scenes/ShareJoinScene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";

export type AccountReferralsProps = {
  showCaptions?: boolean;
};

/**
 * 45s dual referral promo — Customer Referral Center + Merchant wallet hub.
 * No admin. Orbit hook + ribbon enters (not registration SoftFade).
 * All scenes centered via CameraStage.
 */
export const AccountReferrals: React.FC<AccountReferralsProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[AccountReferrals] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  const wrap = (duration: number, child: React.ReactNode) => (
    <RibbonEnter sequenceDuration={duration}>
      <CameraStage cam={cam}>{child}</CameraStage>
    </RibbonEnter>
  );

  return (
    <AbsoluteFill style={{ background: COLORS.shell, color: "#fff" }}>
      <FrameBackground />

      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration} name="Hook">
        {wrap(SCENES.hook.duration, <HookScene />)}
      </Sequence>
      <Sequence from={SCENES.customerHub.from} durationInFrames={SCENES.customerHub.duration} name="CustomerHub">
        {wrap(SCENES.customerHub.duration, <CustomerHubScene />)}
      </Sequence>
      <Sequence from={SCENES.shareJoin.from} durationInFrames={SCENES.shareJoin.duration} name="ShareJoin">
        {wrap(SCENES.shareJoin.duration, <ShareJoinScene />)}
      </Sequence>
      <Sequence from={SCENES.earn.from} durationInFrames={SCENES.earn.duration} name="Earn">
        {wrap(SCENES.earn.duration, <EarnScene />)}
      </Sequence>
      <Sequence from={SCENES.history.from} durationInFrames={SCENES.history.duration} name="History">
        {wrap(SCENES.history.duration, <HistoryScene />)}
      </Sequence>
      <Sequence from={SCENES.merchant.from} durationInFrames={SCENES.merchant.duration} name="Merchant">
        {wrap(SCENES.merchant.duration, <MerchantScene />)}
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
