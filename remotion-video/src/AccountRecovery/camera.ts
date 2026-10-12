import { Easing, interpolate } from "remotion";
import { SCENES, sec } from "./timeline";

export type CamState = { x: number; y: number; scale: number; rx: number; ry: number };

type KF = { frame: number; state: CamState };

/** Strict center framing — tiny scale only, zero X/Y shove. */
const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const ms = (n: number) => Math.round((n / 1000) * 30);

const build = (): KF[] => {
  const frames: KF[] = [];
  const hold = (frame: number, state: CamState) => frames.push({ frame, state: { ...state } });
  const go = (start: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(start, from);
    hold(start + ms(durationMs), to);
  };

  hold(SCENES.hook.from, BASE);
  go(SCENES.hook.from + sec(0.4), 700, { x: 0, y: 0, scale: 1.03, rx: 0, ry: 0 });
  go(SCENES.hook.from + sec(2.2), 500, BASE);

  go(SCENES.login.from + sec(0.1), 400, BASE);
  go(SCENES.login.from + sec(2.6), 500, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  go(SCENES.decision.from + sec(0.1), 400, BASE);
  // Typing focus — gentle push-in while a field is being filled, release at the end.
  go(SCENES.path1.from + sec(0.6), 600, { x: 0, y: 0, scale: 1.05, rx: 0, ry: 0 });
  go(SCENES.path1.from + sec(11.6), 700, BASE);
  go(SCENES.pick2.from + sec(0.1), 400, BASE);
  go(SCENES.path2.from + sec(0.1), 400, BASE);
  go(SCENES.path2.from + sec(0.6), 600, { x: 0, y: 0, scale: 1.05, rx: 0, ry: 0 });
  go(SCENES.path2.from + sec(11.3), 700, BASE);
  go(SCENES.pick3.from + sec(0.1), 400, BASE);
  go(SCENES.path3.from + sec(0.1), 400, BASE);
  go(SCENES.path3.from + sec(0.6), 600, { x: 0, y: 0, scale: 1.04, rx: 0, ry: 0 });
  go(SCENES.path3.from + sec(16.0), 700, BASE);
  go(SCENES.cta.from + sec(0.1), 400, BASE);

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
