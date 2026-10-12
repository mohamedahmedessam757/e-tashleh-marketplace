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

export const softWide = (): CamState => ({ x: 0, y: 0, scale: 0.94, rx: 4, ry: -4 });

export const focusState = (
  point: FocusName,
  opts: Partial<Pick<CamState, "scale" | "rx" | "ry">> & { damp?: number } = {},
): CamState => {
  const focus = FOCUS_POINTS[point];
  const damp = opts.damp ?? 0.34;
  const dx = clamp((focus.x - STAGE_WIDTH / 2) * damp, -100, 100);
  const dy = clamp((focus.y - STAGE_HEIGHT / 2) * damp, -80, 80);
  return {
    x: dx,
    y: dy,
    scale: opts.scale ?? 1.16,
    rx: opts.rx ?? 3,
    ry: opts.ry ?? (dx > 0 ? -4 : 4),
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

  // Hook — dramatic pullback from logo
  hold(SCENES.hook.from, { ...BASE, scale: 1.18, rx: 4, ry: -2 });
  transition(SCENES.hook.from + sec(0.25), 1100, softWide());

  // Role — flat camera (like a real screen recording), gentle push toward the customer button
  transition(SCENES.roleSelect.from + sec(0.2), 700, { x: 0, y: 0, scale: 0.92, rx: 0, ry: 0 });
  transition(SCENES.roleSelect.from + sec(2.2), 1000, focusState("customerCard", { scale: 1.0, damp: 0.15, rx: 0, ry: 0 }));
  transition(SCENES.roleSelect.from + sec(3.8), 600, focusState("customerCard", { scale: 1.06, damp: 0.2, rx: 0, ry: 0 }));

  // Shipping notice — reveal the modal, then push in so the text is clearly readable
  transition(SCENES.shippingNotice.from + sec(0.2), 600, resetCam());
  transition(SCENES.shippingNotice.from + sec(2.2), 850, focusState("shippingConfirm", { scale: 1.2, damp: 0.22 }));
  transition(SCENES.shippingNotice.from + sec(3.7), 500, focusState("shippingConfirm", { scale: 1.35, damp: 0.36 }));

  // How we work — settle wide, then focus the "انتقل للطلب الآن" button
  transition(SCENES.howWeWork.from + sec(0.2), 650, softWide());
  transition(SCENES.howWeWork.from + sec(2.0), 900, focusState("orderNow", { scale: 1.14, damp: 0.28 }));
  transition(SCENES.howWeWork.from + sec(3.8), 450, focusState("orderNow", { scale: 1.26, damp: 0.4 }));

  // Login — settle then dive to register pill
  transition(SCENES.loginEntry.from + sec(0.2), 650, softWide());
  transition(SCENES.loginEntry.from + sec(0.9), 700, resetCam());
  transition(SCENES.loginEntry.from + sec(2.8), 900, focusState("registerNow", { scale: 1.2, damp: 0.42 }));

  // Register — track fields one-by-one (slower sequential typing)
  transition(SCENES.registerForm.from + sec(0.15), 550, softWide());
  transition(SCENES.registerForm.from + sec(0.6), 650, focusState("nameField", { scale: 1.14, damp: 0.28 }));
  transition(SCENES.registerForm.from + sec(2.5), 700, focusState("emailField", { scale: 1.14, damp: 0.28 }));
  transition(SCENES.registerForm.from + sec(5.7), 700, focusState("phoneField", { scale: 1.14, damp: 0.28 }));
  transition(SCENES.registerForm.from + sec(8.4), 550, focusState("termsCheck", { scale: 1.1, damp: 0.26 }));
  transition(SCENES.registerForm.from + sec(9.5), 650, focusState("submitBtn", { scale: 1.2, damp: 0.4 }));

  // OTP method
  transition(SCENES.otpMethod.from + sec(0.2), 600, softWide());
  transition(SCENES.otpMethod.from + sec(1.4), 850, focusState("whatsappCard", { scale: 1.18, damp: 0.34 }));
  transition(SCENES.otpMethod.from + sec(3.7), 450, { ...focusState("whatsappCard", { scale: 1.28, damp: 0.4 }) });

  // OTP verify
  transition(SCENES.otpVerify.from + sec(0.2), 600, resetCam());
  transition(SCENES.otpVerify.from + sec(0.9), 750, focusState("otpDigits", { scale: 1.18, damp: 0.3 }));
  transition(SCENES.otpVerify.from + sec(4.8), 650, focusState("verifyBtn", { scale: 1.18, damp: 0.38 }));

  // Welcome — pull wide for stamp
  transition(SCENES.welcome.from + sec(0.15), 600, { ...BASE, scale: 1.08, rx: 2 });
  transition(SCENES.welcome.from + sec(1.4), 700, softWide());

  // CTA hold
  transition(SCENES.cta.from + sec(0.15), 550, resetCam());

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
