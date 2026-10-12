import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { SCENE_OVERLAP } from "../timeline";

/**
 * Smooth scene crossfade: opacity + tiny scale + soft blur.
 * Pair with overlapping Sequences (SCENE_OVERLAP) so exit of A blends into enter of B.
 */
export const SoftFade: React.FC<{
  children: React.ReactNode;
  /** Enter length in frames */
  duration?: number;
  /** Exit length — defaults to SCENE_OVERLAP */
  exitFadeOutFrames?: number;
  sequenceDuration: number;
}> = ({
  children,
  duration = Math.round(SCENE_OVERLAP * 1.05),
  exitFadeOutFrames = SCENE_OVERLAP,
  sequenceDuration,
}) => {
  const frame = useCurrentFrame();
  const ease = Easing.bezier(0.4, 0, 0.2, 1);

  const fadeIn = interpolate(frame, [0, duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const fadeOut = interpolate(
    frame,
    [Math.max(duration + 2, sequenceDuration - exitFadeOutFrames), sequenceDuration],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease },
  );

  const opacity = Math.min(fadeIn, fadeOut);

  const enterScale = interpolate(frame, [0, duration], [1.035, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });
  const exitScale = interpolate(
    frame,
    [sequenceDuration - exitFadeOutFrames, sequenceDuration],
    [1, 0.985],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease },
  );
  const scale = frame < duration ? enterScale : frame > sequenceDuration - exitFadeOutFrames ? exitScale : 1;

  const enterBlur = interpolate(frame, [0, duration], [7, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitBlur = interpolate(
    frame,
    [sequenceDuration - exitFadeOutFrames, sequenceDuration],
    [0, 5],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const blur = Math.max(enterBlur, exitBlur);

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `scale(${scale})`,
        filter: blur > 0.15 ? `blur(${blur}px)` : undefined,
        transformOrigin: "50% 45%",
        willChange: "transform, opacity, filter",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
