import { Easing, interpolate } from "remotion";
import { SCENES, sec } from "./timeline";

export type CamState = { x: number; y: number; scale: number; rx: number; ry: number };

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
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

  // Centered — subtle pulse only (lesson from AccountRecovery off-center bug)
  hold(SCENES.hook.from, { x: 0, y: 0, scale: 1.04, rx: 0, ry: 0 });
  go(SCENES.hook.from + sec(0.5), 700, BASE);
  go(SCENES.customerHub.from + sec(0.1), 400, BASE);
  go(SCENES.customerHub.from + sec(4), 500, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });
  go(SCENES.shareJoin.from + sec(0.1), 400, BASE);
  // Camera tracks the flying link: lean to your phone → follow chip → punch on accept
  go(SCENES.shareJoin.from + sec(1.6), 650, { x: 30, y: -4, scale: 1.05, rx: 0, ry: 0 });
  go(SCENES.shareJoin.from + sec(3.4), 800, { x: -32, y: 0, scale: 1.07, rx: 0, ry: 0 });
  go(SCENES.shareJoin.from + sec(4.9), 420, { x: -16, y: 0, scale: 1.09, rx: 0, ry: 0 });
  go(SCENES.shareJoin.from + sec(5.8), 650, BASE);
  go(SCENES.earn.from + sec(0.1), 400, BASE);
  go(SCENES.earn.from + sec(3), 600, { x: 0, y: 0, scale: 1.03, rx: 0, ry: 0 });
  go(SCENES.history.from + sec(0.1), 400, BASE);
  // History: zoom into the rows, drift, settle out fast (scene is shorter now)
  go(SCENES.history.from + sec(1.0), 650, { x: 0, y: 26, scale: 1.08, rx: 0, ry: 0 });
  go(SCENES.history.from + sec(3.2), 700, { x: 0, y: 6, scale: 1.03, rx: 0, ry: 0 });
  go(SCENES.history.from + sec(4.3), 500, BASE);
  go(SCENES.merchant.from + sec(0.1), 400, BASE);
  // Merchant story: confirm punch → follow the 1% coin down → badge punch → settle
  go(SCENES.merchant.from + sec(1.6), 450, { x: 0, y: -8, scale: 1.05, rx: 0, ry: 0 });
  go(SCENES.merchant.from + sec(1.9), 700, { x: 0, y: 14, scale: 1.06, rx: 0, ry: 0 });
  go(SCENES.merchant.from + sec(2.2), 600, BASE);
  go(SCENES.merchant.from + sec(5.0), 450, { x: 0, y: 0, scale: 1.05, rx: 0, ry: 0 });
  go(SCENES.merchant.from + sec(6.2), 600, BASE);
  go(SCENES.cta.from + sec(0.1), 400, BASE);
  go(SCENES.cta.from + sec(4.5), 600, { x: 0, y: 0, scale: 1.03, rx: 0, ry: 0 });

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
