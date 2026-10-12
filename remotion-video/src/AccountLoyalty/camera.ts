import { Easing, interpolate } from "remotion";
import { SCENES, sec } from "./timeline";

export type CamState = { x: number; y: number; scale: number; rx: number; ry: number };

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };
const ease = Easing.bezier(0.16, 1, 0.3, 1);
const ms = (n: number) => Math.round((n / 1000) * 30);

type KF = { frame: number; state: CamState };

const build = (): KF[] => {
  const frames: KF[] = [];
  const hold = (frame: number, state: CamState) => frames.push({ frame, state: { ...state } });
  const go = (start: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(start, from);
    hold(start + ms(durationMs), to);
  };

  // Hook: extreme push on the digit
  hold(SCENES.rateHook.from, { x: 0, y: 0, scale: 1.18, rx: 0, ry: 0 });
  go(SCENES.rateHook.from + sec(0.6), 900, { x: 0, y: 0, scale: 1.05, rx: 0, ry: 0 });

  // Climb: orbit yaw while rate grows
  go(SCENES.climb.from + sec(0.1), 400, { x: 0, y: 0, scale: 1.02, rx: 3, ry: -8 });
  go(SCENES.climb.from + sec(4), 800, { x: 0, y: 0, scale: 1.06, rx: 2, ry: 8 });
  go(SCENES.climb.from + sec(8), 700, { x: 0, y: 0, scale: 1.1, rx: 0, ry: -4 });

  // Orbit hub: pull back to see cards (scene now shorter)
  go(SCENES.orbitHub.from + sec(0.1), 500, { x: 0, y: 0, scale: 0.92, rx: 6, ry: 0 });
  go(SCENES.orbitHub.from + sec(4), 700, { x: 0, y: 20, scale: 1.0, rx: 2, ry: 0 });

  // Wallet: Linear punch-in on Crown bar
  go(SCENES.wallet.from + sec(0.05), 200, BASE);
  go(SCENES.wallet.from + sec(3.5), 600, { x: 0, y: 40, scale: 1.14, rx: 0, ry: 0 });
  go(SCENES.wallet.from + sec(7.5), 500, { x: 0, y: 0, scale: 1.04, rx: 0, ry: 0 });

  // Profit + CTA
  go(SCENES.profit.from + sec(0.1), 350, BASE);
  go(SCENES.cta.from + sec(0.1), 400, { x: 0, y: 0, scale: 1.08, rx: 0, ry: 0 });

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
