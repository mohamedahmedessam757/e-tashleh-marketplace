import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar, SceneShell } from "./components/Shared";
import { FXLayer, FrameBackground, Particles, Vignette, WhipBand } from "./fx";
import { CtaScene } from "./scenes/CtaScene";
import { DeliveredScene } from "./scenes/DeliveredScene";
import { HookScene } from "./scenes/HookScene";
import { CreateOrderScene } from "./scenes/CreateOrderScene";
import { OffersScene } from "./scenes/OffersScene";
import { PayScene } from "./scenes/PayScene";
import { ShipScene } from "./scenes/ShipScene";
import { VerifyScene } from "./scenes/VerifyScene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";

export type OrderJourneyProps = {
  showCaptions?: boolean;
};

/**
 * «رحلة الطلب المفرد» — 42s customer-facing montage of one order's full path:
 * offers → selection → secure payment → merchant preparation → platform matching
 * (inspection stays behind the scenes) → shipping with live tracking →
 * delivery + completion + warranty. Saudi-dialect captions.
 */
export const OrderJourney: React.FC<OrderJourneyProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[OrderJourney] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  const wrap = (scene: React.ReactNode, duration: number, dir: 1 | -1) => (
    <SceneShell duration={duration} dir={dir}>
      <CameraStage cam={cam}>{scene}</CameraStage>
    </SceneShell>
  );

  return (
    <AbsoluteFill style={{ background: COLORS.shell, color: "#fff" }}>
      <FrameBackground frame={frame} />

      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration} name="Hook">
        {wrap(<HookScene />, SCENES.hook.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.create.from} durationInFrames={SCENES.create.duration} name="CreateOrder">
        {wrap(<CreateOrderScene />, SCENES.create.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.offers.from} durationInFrames={SCENES.offers.duration} name="Offers">
        {wrap(<OffersScene />, SCENES.offers.duration, -1)}
      </Sequence>
      <Sequence from={SCENES.pay.from} durationInFrames={SCENES.pay.duration} name="Pay">
        {wrap(<PayScene />, SCENES.pay.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.verify.from} durationInFrames={SCENES.verify.duration} name="Verify">
        {wrap(<VerifyScene />, SCENES.verify.duration, -1)}
      </Sequence>
      <Sequence from={SCENES.ship.from} durationInFrames={SCENES.ship.duration} name="Ship">
        {wrap(<ShipScene />, SCENES.ship.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.delivered.from} durationInFrames={SCENES.delivered.duration} name="Delivered">
        {wrap(<DeliveredScene />, SCENES.delivered.duration, -1)}
      </Sequence>
      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration} name="CTA">
        {wrap(<CtaScene />, SCENES.cta.duration, 1)}
      </Sequence>

      <Particles frame={frame} />
      <FXLayer frame={frame} />
      <WhipBand frame={frame} />
      <Vignette />
      <BrandTag />
      <ProgressBar frame={frame} />

      {CAPTIONS.map((cap, i) => (
        <Caption key={i} frame={frame} text={cap.text} from={cap.from} duration={cap.duration} visible={showCaptions} />
      ))}
    </AbsoluteFill>
  );
};