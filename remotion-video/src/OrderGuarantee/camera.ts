import { Easing, interpolate } from "remotion";
import { SCENES, sec } from "./timeline";

export type CamState = { x: number; y: number; scale: number; rx: number; ry: number };

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const ms = (n: number) => Math.round((n / 1000) * 30);

type KF = { frame: number; state: CamState };

/**
 * Camera plan — montage feel: whip-in per scene, punch zooms, slow orbit,
 * slam on the release beat, pull-back on the CTA.
 * transform: translate(-cam.x, -cam.y) → negative cam.x whips content from the right.
 */
const build = (): KF[] => {
  const frames: KF[] = [];
  const hold = (frame: number, state: CamState) => frames.push({ frame, state: { ...state } });
  const go = (startFrame: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(startFrame, from);
    hold(startFrame + ms(durationMs), to);
  };

  // Hook — slow dolly-in settle
  hold(SCENES.hook.from, { x: 0, y: 14, scale: 1.12, rx: 0, ry: -4 });
  go(SCENES.hook.from + sec(0.7), 1100, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // Pay — whip from right, then push toward the vault
  go(SCENES.pay.from + sec(0.12), 480, { x: -120, y: 0, scale: 1.03, rx: 0, ry: 0 });
  go(SCENES.pay.from + sec(1.0), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(SCENES.pay.from + sec(4.2), 800, { x: 0, y: -8, scale: 1.05, rx: 0, ry: 0 });

  // Delivered — fast punch-in on the timer, then settle
  go(SCENES.delivered.from + sec(0.12), 320, { x: 0, y: 0, scale: 1.09, rx: 0, ry: 0 });
  go(SCENES.delivered.from + sec(1.1), 800, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });
  go(SCENES.delivered.from + sec(4.6), 900, { x: 0, y: -6, scale: 1.04, rx: 0, ry: 0 });

  // Split — lateral drift right → sway left (reads both halves)
  go(SCENES.split.from + sec(0.12), 500, { x: -80, y: 0, scale: 1.02, rx: 0, ry: 0 });
  go(SCENES.split.from + sec(1.2), 900, { x: 30, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(SCENES.split.from + sec(4.4), 1100, { x: 0, y: 0, scale: 1.04, rx: 0, ry: 1 });

  // Release — step back, then SLAM in when the vault opens
  go(SCENES.release.from + sec(0.12), 450, { x: 0, y: 0, scale: 0.97, rx: 0, ry: 0 });
  go(SCENES.release.from + sec(2.3), 420, { x: 0, y: 0, scale: 1.1, rx: 0, ry: 0 });
  go(SCENES.release.from + sec(3.4), 1000, { x: 0, y: -6, scale: 1.04, rx: 0, ry: 0 });

  // Warranty — gentle rise
  go(SCENES.warranty.from + sec(0.12), 500, { x: 0, y: 8, scale: 1.03, rx: 0, ry: 0 });

  // CTA — wide, then slow pull-back
  go(SCENES.cta.from + sec(0.12), 500, { x: 0, y: 0, scale: 1.08, rx: 0, ry: 0 });
  go(SCENES.cta.from + sec(1.4), 1800, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  return frames.sort((a, b) => a.frame - b.frame);
};

const KFS = build();

export const resolveCamera = (frame: number): CamState => {
  if (frame <= KFS[0].frame) return KFS[0].state;
  if (frame >= KFS[KFS.length - 1].frame) return KFS[KFS.length - 1].state;
  let prev = KFS[0];
  let next = KFS[KFS.length - 1];
  for (const k of KFS) {
    if (k.frame <= frame) prev = k;
    if (k.frame > frame) {
      next = k;
      break;
    }
  }
  if (prev.frame === next.frame) return prev.state;
  const p = interpolate(frame, [prev.frame, next.frame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });
  return {
    x: interpolate(p, [0, 1], [prev.state.x, next.state.x]),
    y: interpolate(p, [0, 1], [prev.state.y, next.state.y]),
    scale: interpolate(p, [0, 1], [prev.state.scale, next.state.scale]),
    rx: interpolate(p, [0, 1], [prev.state.rx, next.state.rx]),
    ry: interpolate(p, [0, 1], [prev.state.ry, next.state.ry]),
  };
};