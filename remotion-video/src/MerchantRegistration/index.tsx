import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar } from "./components/Shared";
import { FXLayer, FrameBackground, Vignette } from "./fx";
import { SoftFade } from "./fx/SceneEnter";
import { AccountStepScene } from "./scenes/AccountStepScene";
import { ContractScene } from "./scenes/ContractScene";
import { CtaScene } from "./scenes/CtaScene";
import { DocsScene } from "./scenes/DocsScene";
import { HookScene } from "./scenes/HookScene";
import { LoginEntryScene } from "./scenes/LoginEntryScene";
import { OTPScene } from "./scenes/OTPScene";
import { PendingScene } from "./scenes/PendingScene";
import { RoleSelectScene } from "./scenes/RoleSelectScene";
import { StoreGpsScene } from "./scenes/StoreGpsScene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";

export type MerchantRegistrationProps = {
  showCaptions?: boolean;
};

/**
 * 69s merchant registration — overlapping SoftFade crossfades + slower form typing.
 */
export const MerchantRegistration: React.FC<MerchantRegistrationProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[MerchantRegistration] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  const wrap = (duration: number, child: React.ReactNode, withCam = true) => (
    <SoftFade sequenceDuration={duration}>
      {withCam ? <CameraStage cam={cam}>{child}</CameraStage> : child}
    </SoftFade>
  );

  return (
    <AbsoluteFill style={{ background: COLORS.shell, color: "#fff" }}>
      <FrameBackground />

      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration} name="Hook">
        {wrap(SCENES.hook.duration, <HookScene />, false)}
      </Sequence>

      <Sequence from={SCENES.roleSelect.from} durationInFrames={SCENES.roleSelect.duration} name="RoleSelect">
        {wrap(SCENES.roleSelect.duration, <RoleSelectScene />)}
      </Sequence>

      <Sequence from={SCENES.loginEntry.from} durationInFrames={SCENES.loginEntry.duration} name="LoginEntry">
        {wrap(SCENES.loginEntry.duration, <LoginEntryScene />)}
      </Sequence>

      <Sequence from={SCENES.accountStep.from} durationInFrames={SCENES.accountStep.duration} name="AccountStep">
        {wrap(SCENES.accountStep.duration, <AccountStepScene />)}
      </Sequence>

      <Sequence from={SCENES.otp.from} durationInFrames={SCENES.otp.duration} name="OTP">
        {wrap(SCENES.otp.duration, <OTPScene />)}
      </Sequence>

      <Sequence from={SCENES.storeGps.from} durationInFrames={SCENES.storeGps.duration} name="StoreGPS">
        {wrap(SCENES.storeGps.duration, <StoreGpsScene />)}
      </Sequence>

      <Sequence from={SCENES.contract.from} durationInFrames={SCENES.contract.duration} name="Contract">
        {wrap(SCENES.contract.duration, <ContractScene />)}
      </Sequence>

      <Sequence from={SCENES.docs.from} durationInFrames={SCENES.docs.duration} name="Docs">
        {wrap(SCENES.docs.duration, <DocsScene />)}
      </Sequence>

      <Sequence from={SCENES.pending.from} durationInFrames={SCENES.pending.duration} name="Pending">
        {wrap(SCENES.pending.duration, <PendingScene />)}
      </Sequence>

      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration} name="CTA">
        {wrap(SCENES.cta.duration, <CtaScene />, false)}
      </Sequence>

      <FXLayer frame={frame} />
      <Vignette />
      <BrandTag />
      <ProgressBar frame={frame} />

      {CAPTIONS.map((cap, i) => (
        <Caption
          key={i}
          frame={frame}
          text={cap.text}
          from={cap.from}
          duration={cap.duration}
          visible={showCaptions}
        />
      ))}
    </AbsoluteFill>
  );
};
