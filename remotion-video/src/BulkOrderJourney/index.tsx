import React, { useEffect, useState } from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, continueRender, delayRender, useCurrentFrame } from "remotion";
import { waitForFonts } from "../CustomerJourney/fonts";
import { CameraStage, SceneShell } from "../OrderJourney/components/Shared";
import { FrameBackground, Particles, Vignette } from "../OrderJourney/fx";
import { resolveCamera } from "./camera";
import { CtaScene } from "./scenes/CtaScene";
import { CreateScene } from "./scenes/CreateScene";
import { DeliveredScene } from "./scenes/DeliveredScene";
import { ConsolidateScene } from "./scenes/ConsolidateScene";
import { HookScene } from "./scenes/HookScene";
import { OffersScene } from "./scenes/OffersScene";
import { PayScene } from "./scenes/PayScene";
import { PrepScene } from "./scenes/PrepScene";
import { ShipScene } from "./scenes/ShipScene";
import { VerifyScene } from "./scenes/VerifyScene";
import { CAPTIONS, COLORS, FONT_STACK, SCENES, TOTAL_FRAMES } from "./timeline";

export type BulkOrderJourneyProps = {
  showCaptions?: boolean;
};

const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Whip transition band on every scene cut (local SCENES). */
const WhipBand: React.FC<{ frame: number }> = ({ frame }) => {
  for (const scene of Object.values(SCENES)) {
    const t = (frame - scene.from + 4) / 14;
    if (t >= 0 && t <= 1) {
      const x = interpolate(t, [0, 1], [-40, 140]);
      const op = interpolate(t, [0, 0.15, 0.8, 1], [0, 0.9, 0.5, 0], { ...cl, easing: Easing.out(Easing.cubic) });
      return (
        <AbsoluteFill style={{ zIndex: 42, pointerEvents: "none", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -200, bottom: -200, left: `${x}%`, width: 220, transform: "rotate(12deg)", background: `linear-gradient(90deg, transparent, rgba(196,169,92,0.16), rgba(255,255,255,0.3), rgba(168,139,62,0.16), transparent)`, opacity: op }} />
        </AbsoluteFill>
      );
    }
  }
  return null;
};

/** Beat flash — crate closes + delivery. */
const BEATS = [
  { at: SCENES.consolidate.from + Math.round(5.25 * 30), color: "rgba(196,169,92,0.4)" },
  { at: SCENES.ship.from + Math.round(5.2 * 30), color: "rgba(34,197,94,0.4)" },
  { at: SCENES.delivered.from + Math.round(0.5 * 30), color: "rgba(196,169,92,0.35)" },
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

const ProgressBar: React.FC<{ frame: number }> = ({ frame }) => (
  <div style={{ position: "absolute", left: "50%", bottom: 20, transform: "translateX(-50%)", width: 220, height: 2, background: "rgba(255,255,255,0.08)", borderRadius: 2, overflow: "hidden", zIndex: 50 }}>
    <div style={{ width: `${Math.min(100, Math.max(0, (frame / Math.max(1, TOTAL_FRAMES - 1)) * 100))}%`, height: "100%", background: COLORS.cyan, boxShadow: "0 0 10px rgba(196,169,92,0.5)" }} />
  </div>
);

const Caption: React.FC<{ frame: number; text: string; from: number; duration: number }> = ({ frame, text, from, duration }) => {
  const fadeIn = interpolate(frame, [from, from + 8], [0, 1], cl);
  const fadeOut = interpolate(frame, [from + duration - 8, from + duration], [1, 0], cl);
  const opacity = Math.min(fadeIn, fadeOut);
  if (opacity <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 52, display: "flex", justifyContent: "center", opacity, zIndex: 65, pointerEvents: "none" }}>
      <div style={{ fontSize: 21, fontWeight: 700, color: "#fff", textShadow: "0 6px 24px rgba(0,0,0,0.75)", fontFamily: FONT_STACK, direction: "rtl" }}>{text}</div>
    </div>
  );
};

/**
 * «رحلة الطلب المجمع» — 67s customer-facing montage of a consolidated order's full path:
 * one order with 2–10 parts → per-part merchant offers → one payment → merchant prep →
 * per-part platform verification (mismatch goes back) → consolidated waybill →
 * single tracked shipment → delivery + 24h return/dispute window. Saudi-dialect captions.
 * Merchant flow is shown from the customer's vantage; no internal admin screens.
 */
export const BulkOrderJourney: React.FC<BulkOrderJourneyProps> = ({ showCaptions = true }) => {
  const frame = useCurrentFrame();
  const cam = resolveCamera(frame);
  const [handle] = useState(() => delayRender("Loading IBM Plex fonts"));

  useEffect(() => {
    waitForFonts()
      .then(() => continueRender(handle))
      .catch((err) => {
        console.warn("[BulkOrderJourney] font load failed", err);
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
      <Sequence from={SCENES.create.from} durationInFrames={SCENES.create.duration} name="CreateBulkOrder">
        {wrap(<CreateScene />, SCENES.create.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.offers.from} durationInFrames={SCENES.offers.duration} name="Offers">
        {wrap(<OffersScene />, SCENES.offers.duration, -1)}
      </Sequence>
      <Sequence from={SCENES.pay.from} durationInFrames={SCENES.pay.duration} name="Pay">
        {wrap(<PayScene />, SCENES.pay.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.prep.from} durationInFrames={SCENES.prep.duration} name="MerchantPrep">
        {wrap(<PrepScene />, SCENES.prep.duration, -1)}
      </Sequence>
      <Sequence from={SCENES.verify.from} durationInFrames={SCENES.verify.duration} name="Verify">
        {wrap(<VerifyScene />, SCENES.verify.duration, 1)}
      </Sequence>
      <Sequence from={SCENES.consolidate.from} durationInFrames={SCENES.consolidate.duration} name="Consolidate">
        {wrap(<ConsolidateScene />, SCENES.consolidate.duration, -1)}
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
      <div style={{ position: "absolute", top: 18, right: 24, zIndex: 50, fontSize: 12, letterSpacing: "0.12em", color: "rgba(255,255,255,0.22)", fontWeight: 600, fontFamily: FONT_STACK }}>
        E-TASHLEH · BULK ORDER JOURNEY
      </div>
      <ProgressBar frame={frame} />

      {CAPTIONS.map((cap, i) => (
        <Caption key={i} frame={frame} text={cap.text} from={cap.from} duration={cap.duration} />
      ))}
    </AbsoluteFill>
  );
};