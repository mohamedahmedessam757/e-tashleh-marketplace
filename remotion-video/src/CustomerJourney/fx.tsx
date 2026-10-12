import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { COLORS, SCENES, sec } from "./timeline";

const transitionFrames = [
  SCENES.wizard.from,
  SCENES.collect.from,
  SCENES.offers.from,
  SCENES.pay.from,
  SCENES.ship.from,
  SCENES.ship.from + sec(7.7),
  SCENES.done.from,
  SCENES.cta.from,
];

export const FrameBackground: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 70% 45% at 50% 0%, rgba(168,139,62,0.12), transparent 55%), ${COLORS.shell}`,
      zIndex: 0,
    }}
  />
);

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      zIndex: 60,
      pointerEvents: "none",
      background: "radial-gradient(ellipse 80% 75% at 50% 45%, transparent 45%, rgba(0,0,0,0.55) 100%)",
    }}
  />
);

export const Wipe: React.FC<{ t: number }> = ({ t }) => {
  const opacity = interpolate(t, [0, 0.3, 1], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const x = interpolate(t, [0, 1], [-130, 130], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        zIndex: 55,
        pointerEvents: "none",
        background: "linear-gradient(100deg, transparent 42%, rgba(168,139,62,0.12) 50%, transparent 58%)",
        transform: `translateX(${x}%)`,
        opacity,
      }}
    />
  );
};

export const Flash: React.FC<{ t: number }> = ({ t }) => {
  const opacity = interpolate(t, [0, 0.35, 1], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        zIndex: 58,
        pointerEvents: "none",
        background: "radial-gradient(circle at 50% 45%, rgba(196,169,92,0.28), transparent 55%)",
        opacity,
      }}
    />
  );
};

export const BlurFX: React.FC<{ t: number }> = ({ t }) => {
  const opacity = interpolate(t, [0, 0.4, 1], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blur = interpolate(t, [0, 0.4, 1], [0, 8, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        zIndex: 56,
        pointerEvents: "none",
        background: "rgba(7,6,5,0.35)",
        backdropFilter: `blur(${blur}px)`,
        opacity,
      }}
    />
  );
};

export const ScanFX: React.FC<{ t: number }> = ({ t }) => {
  const opacity = interpolate(t, [0, 0.2, 1], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const top = interpolate(t, [0, 1], [-140, 1188], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        height: 120,
        top,
        zIndex: 57,
        pointerEvents: "none",
        background: "linear-gradient(180deg, transparent, rgba(196,169,92,0.18), transparent)",
        opacity,
      }}
    />
  );
};

export const FXLayer: React.FC<{ frame: number }> = ({ frame }) => {
  const t = transitionFrames.reduce((active, start) => {
    const local = (frame - start) / 24;
    if (local >= 0 && local <= 1) return Math.max(active, local);
    return active;
  }, -1);
  const blurT = localT(frame, SCENES.ship.from + sec(7.4), 26);
  const scanT = Math.max(localT(frame, SCENES.ship.from, 27), localT(frame, SCENES.ship.from + sec(8.2), 27));

  return (
    <>
      {t >= 0 ? <Wipe t={t} /> : null}
      {t >= 0 ? <Flash t={t} /> : null}
      {blurT >= 0 ? <BlurFX t={blurT} /> : null}
      {scanT >= 0 ? <ScanFX t={scanT} /> : null}
    </>
  );
};

const localT = (frame: number, start: number, duration: number) => {
  const t = (frame - start) / duration;
  return t >= 0 && t <= 1 ? t : -1;
};
