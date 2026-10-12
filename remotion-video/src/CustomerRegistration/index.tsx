import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar } from "./components/Shared";
import { FXLayer, FrameBackground, Vignette } from "./fx";
import { CtaScene } from "./scenes/CtaScene";
import { HookScene } from "./scenes/HookScene";
import { HowWeWorkScene } from "./scenes/HowWeWorkScene";
import { LoginEntryScene } from "./scenes/LoginEntryScene";
import { OTPMethodScene } from "./scenes/OTPMethodScene";
import { OTPVerifyScene } from "./scenes/OTPVerifyScene";
import { RegisterFormScene } from "./scenes/RegisterFormScene";
import { RoleSelectScene } from "./scenes/RoleSelectScene";
import { ShippingNoticeScene } from "./scenes/ShippingNoticeScene";
import { WelcomeScene } from "./scenes/WelcomeScene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";

export type CustomerRegistrationProps = {
  showCaptions?: boolean;
};

/**
 * Arabic RTL registration promo — Hook → Role → Login → Register → OTP → Welcome → CTA
 */
export const CustomerRegistration: React.FC<CustomerRegistrationProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[CustomerRegistration] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  return (
    <AbsoluteFill style={{ background: COLORS.shell, color: "#fff" }}>
      <FrameBackground />

      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration} name="Hook">
        <HookScene />
      </Sequence>

      <Sequence from={SCENES.roleSelect.from} durationInFrames={SCENES.roleSelect.duration} name="RoleSelect">
        <CameraStage cam={cam}>
          <RoleSelectScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.shippingNotice.from} durationInFrames={SCENES.shippingNotice.duration} name="ShippingNotice">
        <ShippingNoticeScene />
      </Sequence>

      <Sequence from={SCENES.howWeWork.from} durationInFrames={SCENES.howWeWork.duration} name="HowWeWork">
        <CameraStage cam={cam}>
          <HowWeWorkScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.loginEntry.from} durationInFrames={SCENES.loginEntry.duration} name="LoginEntry">
        <CameraStage cam={cam}>
          <LoginEntryScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.registerForm.from} durationInFrames={SCENES.registerForm.duration} name="RegisterForm">
        <CameraStage cam={cam}>
          <RegisterFormScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.otpMethod.from} durationInFrames={SCENES.otpMethod.duration} name="OTPMethod">
        <CameraStage cam={cam}>
          <OTPMethodScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.otpVerify.from} durationInFrames={SCENES.otpVerify.duration} name="OTPVerify">
        <CameraStage cam={cam}>
          <OTPVerifyScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.welcome.from} durationInFrames={SCENES.welcome.duration} name="Welcome">
        <CameraStage cam={cam}>
          <WelcomeScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration} name="CTA">
        <CtaScene />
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
