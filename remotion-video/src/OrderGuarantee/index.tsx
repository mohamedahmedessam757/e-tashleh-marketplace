import React, { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { resolveCamera } from "./camera";
import { BrandTag, CameraStage, Caption, ProgressBar, SceneShell } from "./components/Shared";
import { FXLayer, FrameBackground, Particles, Vignette, WhipBand } from "./fx";
import { CtaScene } from "./scenes/CtaScene";
import { DeliveredScene } from "./scenes/DeliveredScene";
import { PayEscrowScene } from "./scenes/PayEscrowScene";
import { ReleaseScene } from "./scenes/ReleaseScene";
import { SplitProtectScene } from "./scenes/SplitProtectScene";
import { VaultHookScene } from "./scenes/VaultHookScene";
import { WarrantyCardScene } from "./scenes/WarrantyCardScene";
import { CAPTIONS, COLORS, SCENES } from "./timeline";

export type OrderGuaranteeProps = {
  showCaptions?: boolean;
};

/**
 * «الضمان» — 45s montage about the platform escrow: money is HELD on the
 * platform until the warranty window ends, then RELEASED to the merchant.
 * Motion language: whip cuts + camera punch/orbit + kinetic type + particles.
 */
export const OrderGuarantee: React.FC<OrderGuaranteeProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[OrderGuarantee] font load failed", err);
        continueRender(handle);
      });
  }, [handle]);

  // alternating slide direction = montage rhythm
  const wrap = (scene: React.ReactNode, duration: number, dir: 1 | -1) => (
    <SceneShell duration={duration} dir={dir}>
      <CameraStage cam={cam}>{scene}</CameraStage>
    </SceneShell>
  );

  return (
    <AbsoluteFill style={{ background: COLORS.shell, color: "#fff" }}>
      <FrameBackground frame={frame} />

      <Sequence from={SCENES.hook.from} durationInFrames={SCENES.hook.duration} name="Hook">
        {wrap(<VaultHookScene />, SCENES.hook.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.pay.from} durationInFrames={SCENES.pay.duration} name="PayEscrow">
        {wrap(<PayEscrowScene />, SCENES.pay.duration, -1)}
      </Sequence>
      <Sequence from={SCENES.delivered.from} durationInFrames={SCENES.delivered.duration} name="Delivered">
        {wrap(<DeliveredScene />, SCENES.delivered.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.split.from} durationInFrames={SCENES.split.duration} name="Split">
        {wrap(<SplitProtectScene />, SCENES.split.duration, -1)}
      </Sequence>
      <Sequence from={SCENES.release.from} durationInFrames={SCENES.release.duration} name="Release">
        {wrap(<ReleaseScene />, SCENES.release.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.warranty.from} durationInFrames={SCENES.warranty.duration} name="Warranty">
        {wrap(<WarrantyCardScene />, SCENES.warranty.duration, -1)}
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