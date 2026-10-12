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

type CameraKeyframe = { frame: number; state: CamState };

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };
const easeCam = Easing.bezier(0.22, 1, 0.36, 1);
const msFrames = (ms: number) => Math.round((ms / 1000) * 30);

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export const resetCam = (): CamState => ({ ...BASE });
export const softWide = (): CamState => ({ x: 0, y: 0, scale: 0.96, rx: 2, ry: -2 });

export const focusState = (
  point: FocusName,
  opts: Partial<Pick<CamState, "scale" | "rx" | "ry">> & { damp?: number } = {},
): CamState => {
  const focus = FOCUS_POINTS[point];
  const damp = opts.damp ?? 0.28;
  const dx = clamp((focus.x - STAGE_WIDTH / 2) * damp, -80, 80);
  const dy = clamp((focus.y - STAGE_HEIGHT / 2) * damp, -60, 60);
  return {
    x: dx,
    y: dy,
    scale: opts.scale ?? 1.1,
    rx: opts.rx ?? 2,
    ry: opts.ry ?? (dx > 0 ? -3 : 3),
  };
};

const buildKeyframes = (): CameraKeyframe[] => {
  const frames: CameraKeyframe[] = [];
  const hold = (frame: number, state: CamState) => frames.push({ frame, state: { ...state } });
  const transition = (start: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(start, from);
    hold(start + msFrames(durationMs), to);
  };

  hold(SCENES.hook.from, softWide());

  transition(SCENES.roleSelect.from + sec(0.2), 700, { x: 0, y: 0, scale: 0.92, rx: 0, ry: 0 });
  transition(SCENES.roleSelect.from + sec(1.6), 800, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  transition(SCENES.roleSelect.from + sec(2.9), 700, focusState("merchantCard", { scale: 1.06, damp: 0.22, rx: 0, ry: 0 }));

  transition(SCENES.loginEntry.from + sec(0.15), 600, softWide());
  transition(SCENES.loginEntry.from + sec(2.2), 700, focusState("registerNow", { scale: 1.12, damp: 0.34 }));

  transition(SCENES.accountStep.from + sec(0.15), 600, softWide());
  transition(SCENES.accountStep.from + sec(2.4), 700, focusState("nameField", { scale: 1.12, damp: 0.28 }));
  transition(SCENES.accountStep.from + sec(5.8), 600, focusState("nextBtn", { scale: 1.08, damp: 0.3 }));

  transition(SCENES.otp.from + sec(0.15), 550, resetCam());
  transition(SCENES.otp.from + sec(1.0), 700, focusState("whatsappCard", { scale: 1.08, damp: 0.28 }));
  transition(SCENES.otp.from + sec(5.2), 600, focusState("verifyBtn", { scale: 1.08, damp: 0.3 }));

  // Store: name → address → GPS/map (~6–8s) → specs → next (~13.6s)
  transition(SCENES.storeGps.from + sec(0.15), 600, softWide());
  transition(SCENES.storeGps.from + sec(1.8), 700, focusState("nameField", { scale: 1.08, damp: 0.26 }));
  transition(SCENES.storeGps.from + sec(3.8), 800, focusState("gpsPin", { scale: 1.1, damp: 0.26 }));
  transition(SCENES.storeGps.from + sec(6.2), 700, { x: 0, y: -10, scale: 1.08, rx: 3, ry: 0 });
  transition(SCENES.storeGps.from + sec(8.2), 650, softWide());
  transition(SCENES.storeGps.from + sec(13.4), 500, focusState("storeNext", { scale: 1.06, damp: 0.28 }));

  // Contract: sequential typing (~19s), paper ~19.4–21s, actions after
  transition(SCENES.contract.from + sec(0.15), 600, softWide());
  transition(SCENES.contract.from + sec(0.8), 800, { x: 16, y: -26, scale: 1.18, rx: 3, ry: -4 });
  transition(SCENES.contract.from + sec(4.0), 900, { x: -12, y: -10, scale: 1.16, rx: 2, ry: 3 });
  transition(SCENES.contract.from + sec(7.5), 900, { x: 12, y: 12, scale: 1.14, rx: 2, ry: -3 });
  transition(SCENES.contract.from + sec(11.0), 900, { x: -8, y: 32, scale: 1.12, rx: 2, ry: 2 });
  transition(SCENES.contract.from + sec(14.5), 900, { x: 10, y: 48, scale: 1.12, rx: 2, ry: -2 });
  transition(SCENES.contract.from + sec(17.5), 900, { x: 0, y: 58, scale: 1.1, rx: 2, ry: 0 });
  transition(SCENES.contract.from + sec(19.2), 700, { x: 0, y: -2, scale: 1.06, rx: 2, ry: 0 });
  transition(SCENES.contract.from + sec(21.0), 550, softWide());
  transition(SCENES.contract.from + sec(21.6), 500, focusState("contractCheck", { scale: 1.08, damp: 0.28 }));
  transition(SCENES.contract.from + sec(22.4), 450, focusState("submitDocs", { scale: 1.06, damp: 0.3 }));

  // Docs: keep full UI visible
  transition(SCENES.docs.from, 700, softWide());
  transition(SCENES.docs.from + sec(1.2), 800, { x: 0, y: -4, scale: 1.03, rx: 2, ry: 0 });
  transition(SCENES.docs.from + sec(6.0), 700, softWide());
  transition(SCENES.docs.from + sec(9.8), 550, focusState("submitDocs", { scale: 1.06, damp: 0.28 }));

  transition(SCENES.pending.from + sec(0.15), 600, { ...BASE, scale: 1.04 });
  transition(SCENES.cta.from + sec(0.1), 500, resetCam());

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
