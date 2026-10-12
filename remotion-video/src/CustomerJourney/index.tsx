import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar } from "./components";
import { waitForFonts } from "./fonts";
import { CollectScene } from "./scenes/CollectScene";
import { CtaScene, DoneScene } from "./scenes/DoneScene";
import { LogoScene } from "./scenes/LogoScene";
import { OffersScene } from "./scenes/OffersScene";
import { PayScene } from "./scenes/PayScene";
import { ShipScene } from "./scenes/ShipScene";
import { WizardScene } from "./scenes/WizardScene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";
import { FXLayer, FrameBackground, Vignette } from "./fx";

/**
 * Full customer order journey — port of Frontend/public/promo
 * Logo → Create order → Collect offers → Compare → Pay → Zigzag → Live map → Done → CTA
 */
export const CustomerJourney: React.FC = () => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[CustomerJourney] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  return (
    <AbsoluteFill
      style={{
        background: COLORS.shell,
        color: "#ffffff",
      }}
    >
      <FrameBackground />
      <Sequence
        from={SCENES.logo.from}
        durationInFrames={SCENES.logo.duration}
        name="Logo"
      >
        <LogoScene />
      </Sequence>
      <Sequence from={SCENES.ship.from} durationInFrames={SCENES.ship.duration} name="Ship">
        <CameraStage cam={cam}>
          <ShipScene />
        </CameraStage>
      </Sequence>
      <Sequence from={SCENES.done.from} durationInFrames={SCENES.done.duration} name="Done">
        <CameraStage cam={cam}>
          <DoneScene />
        </CameraStage>
      </Sequence>
      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration} name="CTA">
        <CameraStage cam={cam}>
          <CtaScene />
        </CameraStage>
      </Sequence>

      <Sequence from={SCENES.wizard.from} durationInFrames={SCENES.pay.from + SCENES.pay.duration - SCENES.wizard.from} name="AppCamera">
        <CameraStage cam={cam}>
          <Sequence from={0} durationInFrames={SCENES.wizard.duration} name="WizardStage">
            <WizardScene />
          </Sequence>
          <Sequence from={SCENES.collect.from - SCENES.wizard.from} durationInFrames={SCENES.collect.duration} name="CollectStage">
            <CollectScene />
          </Sequence>
          <Sequence from={SCENES.offers.from - SCENES.wizard.from} durationInFrames={SCENES.offers.duration} name="OffersStage">
            <OffersScene />
          </Sequence>
          <Sequence from={SCENES.pay.from - SCENES.wizard.from} durationInFrames={SCENES.pay.duration} name="PayStage">
            <PayScene />
          </Sequence>
        </CameraStage>
      </Sequence>

      <FXLayer frame={frame} />
      <Vignette />
      <BrandTag />
      <ProgressBar frame={frame} />
      {CAPTIONS.map((caption) => (
        <Caption key={caption.text} frame={frame} from={caption.from} duration={caption.duration} text={caption.text} />
      ))}
    </AbsoluteFill>
  );
};
