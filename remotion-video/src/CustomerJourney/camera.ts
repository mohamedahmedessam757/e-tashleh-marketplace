import { Easing, interpolate } from "remotion";
import { FOCUS_POINTS, type FocusName } from "./hitTargets";
import { SCENES, STAGE_HEIGHT, STAGE_WIDTH, sec } from "./timeline";

export type CamState = {
  x: number;
  y: number;
  scale: number;
  rx: number;
  ry: number;
};

type CameraKeyframe = {
  frame: number;
  state: CamState;
};

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const msFrames = (ms: number) => Math.round((ms / 1000) * 30);

/** cubic-bezier(0.22, 1, 0.36, 1) — CSS --ease-cam */
const easeCam = Easing.bezier(0.22, 1, 0.36, 1);

export const resetCam = (): CamState => ({ ...BASE });

export const softWide = (): CamState => ({
  x: 0,
  y: 0,
  scale: 0.96,
  rx: 3,
  ry: -3,
});

/**
 * Port of PromoCam.trackTo damp formula:
 * dx=(cx-640)*damp ±90, dy=(cy-400)*damp ±70; default ry from dx sign.
 */
export const focusState = (
  point: FocusName,
  opts: Partial<Pick<CamState, "scale" | "rx" | "ry">> & { damp?: number } = {},
): CamState => {
  const focus = FOCUS_POINTS[point];
  const damp = opts.damp ?? 0.32;
  const dx = clamp((focus.x - STAGE_WIDTH / 2) * damp, -90, 90);
  const dy = clamp((focus.y - STAGE_HEIGHT / 2) * damp, -70, 70);

  return {
    x: dx,
    y: dy,
    scale: opts.scale ?? 1.12,
    rx: opts.rx ?? 2.5,
    ry: opts.ry ?? (dx > 0 ? -3.5 : 3.5),
  };
};

/**
 * Build keyframes with holds: camera only moves during director transition windows.
 * Pattern: duplicate state at transition start, then target at start+ms.
 */
const buildKeyframes = (): CameraKeyframe[] => {
  const frames: CameraKeyframe[] = [];

  const hold = (frame: number, state: CamState) => {
    frames.push({ frame, state: { ...state } });
  };

  const transition = (start: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(start, from);
    hold(start + msFrames(durationMs), to);
  };

  // ===== Logo (director: scale 1.04 instant → ease to 1 over 1000ms) =====
  hold(SCENES.logo.from, { ...BASE, scale: 1.04 });
  transition(SCENES.logo.from + sec(0.2), 1000, resetCam());

  // ===== Wizard: softWide → reset → track nextBtn =====
  const softWideAt = SCENES.wizard.from + sec(0.35);
  transition(softWideAt, 1000, softWide());
  transition(softWideAt + sec(0.6), 900, resetCam());

  const nextClick = SCENES.wizard.from + 218;
  const nextTrack = nextClick - sec(0.22);
  transition(nextTrack, 850, focusState("nextBtn", { scale: 1.14, damp: 0.4 }));

  // ===== Collect: reset → track cdVal =====
  transition(SCENES.collect.from + sec(0.3), 900, resetCam());
  transition(SCENES.collect.from + sec(0.8), 1100, focusState("cdVal", { scale: 1.16, damp: 0.28, rx: 1 }));

  // ===== Offers: softWide → track of2 =====
  transition(SCENES.offers.from + sec(0.3), 900, softWide());
  const ofClick = SCENES.offers.from + 214;
  const ofTrack = ofClick - sec(0.7);
  transition(ofTrack, 900, focusState("of2", { scale: 1.15, damp: 0.38 }));

  // ===== Pay: reset → track payBtn =====
  transition(SCENES.pay.from + sec(0.3), 900, resetCam());
  const payClick = SCENES.pay.from + 92;
  const payTrack = payClick - sec(0.22);
  transition(payTrack, 850, focusState("payBtn", { scale: 1.14, damp: 0.42 }));

  // ===== Ship: softWide → journeyA → reset → map3d =====
  const shipWide = SCENES.ship.from + sec(0.35);
  transition(shipWide, 1000, softWide());
  transition(shipWide + sec(0.5), 1100, focusState("journeyA", { scale: 1.1, damp: 0.22, rx: 3 }));
  transition(SCENES.ship.from + sec(7.5), 700, resetCam());
  transition(
    SCENES.ship.from + sec(9.2),
    1200,
    focusState("map3d", { scale: 1.12, damp: 0.2, rx: 4, ry: -2 }),
  );

  // ===== Done / CTA =====
  transition(SCENES.done.from + sec(0.25), 800, { ...BASE, scale: 1.04 });
  transition(SCENES.cta.from + sec(0.25), 700, resetCam());

  return frames.sort((a, b) => a.frame - b.frame);
};

const cameraKeyframes = buildKeyframes();

export const resolveCamera = (frame: number): CamState => {
  if (frame <= cameraKeyframes[0].frame) return cameraKeyframes[0].state;
  if (frame >= cameraKeyframes[cameraKeyframes.length - 1].frame) {
    return cameraKeyframes[cameraKeyframes.length - 1].state;
  }

  let prev = cameraKeyframes[0];
  let next = cameraKeyframes[cameraKeyframes.length - 1];

  for (let i = 0; i < cameraKeyframes.length; i++) {
    const current = cameraKeyframes[i];
    if (current.frame <= frame) prev = current;
    if (current.frame > frame) {
      next = current;
      break;
    }
  }

  if (prev.frame === next.frame) return prev.state;

  const progress = interpolate(frame, [prev.frame, next.frame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeCam,
  });

  return {
    x: interpolate(progress, [0, 1], [prev.state.x, next.state.x]),
    y: interpolate(progress, [0, 1], [prev.state.y, next.state.y]),
    scale: interpolate(progress, [0, 1], [prev.state.scale, next.state.scale]),
    rx: interpolate(progress, [0, 1], [prev.state.rx, next.state.rx]),
    ry: interpolate(progress, [0, 1], [prev.state.ry, next.state.ry]),
  };
};
