import { Easing, interpolate } from "remotion";
import { CURSOR_REST, CURSOR_TIP_OFFSET, type Point } from "./hitTargets";
import { FPS } from "./timeline";

const APPROACH_S = 0.38;
const PRESS_S = 0.07;
const RIPPLE_S = 0.45;
const HOLD_AFTER_CLICK_S = 0.28;
const HIDE_FADE_S = 0.2;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

export type CursorMotion = {
  x: number;
  y: number;
  opacity: number;
  pressed: boolean;
  ripple: number;
};

export const resolveClickCursor = (
  frame: number,
  clickAt: number,
  target: Point,
  from: Point = CURSOR_REST,
): CursorMotion => {
  const approach = Math.round(APPROACH_S * FPS);
  const press = Math.max(2, Math.round(PRESS_S * FPS));
  const rippleDur = Math.round(RIPPLE_S * FPS);
  const hold = Math.round(HOLD_AFTER_CLICK_S * FPS);
  const fade = Math.round(HIDE_FADE_S * FPS);

  const start = clickAt - approach;
  const tipX = target.x + CURSOR_TIP_OFFSET.x;
  const tipY = target.y + CURSOR_TIP_OFFSET.y;
  const hideAt = clickAt + press + hold;

  const opacity = interpolate(frame, [start, start + 6, hideAt, hideAt + fade], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const approachT = interpolate(frame, [start, clickAt], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easeOut,
  });

  const x = from.x + (tipX - from.x) * approachT;
  const y = from.y + (tipY - from.y) * approachT;
  const pressed = frame >= clickAt && frame < clickAt + press;

  let ripple = -1;
  if (frame >= clickAt && frame < clickAt + rippleDur) {
    ripple = (frame - clickAt) / rippleDur;
  }

  if (frame < start || opacity <= 0) {
    return { x: from.x, y: from.y, opacity: 0, pressed: false, ripple: -1 };
  }

  return { x, y, opacity, pressed, ripple };
};

/**
 * Cursor motion relative to a hit target's center.
 * Approach from bottom-right offset → tip lands on element center.
 */
export const resolveLocalClick = (
  frame: number,
  clickAt: number,
  fromOffset: Point = { x: 110, y: 85 },
): CursorMotion =>
  resolveClickCursor(frame, clickAt, { x: 0, y: 0 }, fromOffset);
