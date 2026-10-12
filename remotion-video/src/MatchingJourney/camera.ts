import { SCENES, sec } from "./timeline";

export type CamState = { x: number; y: number; scale: number; rx: number; ry: number };

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };

function easeOut(t: number) {
  const p1x = 0.22, p1y = 1, p2x = 0.36, p2y = 1;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
  const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
  let guess = t;
  for (let i = 0; i < 8; i++) {
    const fx = ((ax * guess + bx) * guess + cx) * guess - t;
    const dx = (3 * ax * guess + 2 * bx) * guess + cx;
    if (Math.abs(dx) < 1e-6) break;
    guess -= fx / dx;
  }
  return ((ay * guess + by) * guess + cy) * guess;
}

const ms = (n: number) => Math.round((n / 1000) * 30);

type KF = { frame: number; state: CamState };

/**
 * Cinematic, human-paced camera:
 *  - each scene gets 3–4 composed moves (dolly-in, lateral pan, tilt sway)
 *  - quick 0.6–1.0s moves with holds between them — snappy but never rushed
 *  - subtle roll (rx) and yaw (ry) sway so every move carries parallax
 * A gentle "handheld breathing" drift is layered on top in resolveCamera.
 */
const build = (): KF[] => {
  const frames: KF[] = [];
  const hold = (frame: number, state: CamState) => frames.push({ frame, state: { ...state } });
  const go = (startFrame: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(startFrame, from);
    hold(startFrame + ms(durationMs), to);
  };

  // HOOK 0.0–5.0 — tight on the drop, settle after the impact, push-in as the gate rises.
  const H = SCENES.hook.from;
  hold(H, { x: 0, y: 46, scale: 1.2, rx: -2, ry: 0 });
  go(H + sec(0.9), 900, { x: 0, y: 0, scale: 1.02, rx: 0, ry: -2 });
  go(H + sec(2.5), 1000, { x: -14, y: 10, scale: 1.1, rx: 0, ry: 2.4 });
  go(H + sec(4.2), 700, { x: 6, y: 4, scale: 1.05, rx: 0, ry: 0 });

  // HANDOVER 4.8–11.6 — gentle leans between the two cards, never past the margins.
  const A = SCENES.handover.from;
  go(A + sec(0.15), 850, { x: 60, y: 4, scale: 1.06, rx: 0, ry: -2.2 });
  go(A + sec(3.2), 950, { x: -60, y: -4, scale: 1.1, rx: 0, ry: 2.4 });
  go(A + sec(5.6), 900, { x: 0, y: 10, scale: 1.03, rx: 0, ry: -1 });
  go(A + sec(6.3), 500, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  // INSPECT 11.4–18.8 — dolly into the pod, orbit with the laser sweep, pull back on verdict.
  const I = SCENES.inspect.from;
  go(I + sec(0.15), 950, { x: 0, y: -14, scale: 1.13, rx: 0, ry: -4.6 });
  go(I + sec(2.8), 1000, { x: -90, y: 8, scale: 1.09, rx: 0, ry: 4.4 });
  go(I + sec(5.4), 900, { x: 70, y: 14, scale: 1.05, rx: 0, ry: -2.4 });
  go(I + sec(6.5), 800, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  // FORK 18.6–24.2 — wide on the split, then lean toward each path as the cartons race.
  const F = SCENES.fork.from;
  go(F + sec(0.15), 800, { x: 0, y: -10, scale: 1.06, rx: -1.6, ry: 0 });
  go(F + sec(1.9), 850, { x: -175, y: 6, scale: 1.11, rx: 0, ry: -3.8 });
  go(F + sec(3.5), 850, { x: 175, y: 6, scale: 1.11, rx: 0, ry: 3.8 });
  go(F + sec(4.7), 700, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // MATCH 24.0–30.2 — frontal and calm: gentle push on the stamp slam, slow settle to the waybill.
  const M = SCENES.match.from;
  go(M + sec(0.15), 850, { x: 20, y: 6, scale: 1.08, rx: 0, ry: 1.4 });
  go(M + sec(2.2), 700, { x: 0, y: -10, scale: 1.12, rx: 0, ry: 0 });
  go(M + sec(4.4), 900, { x: 0, y: 8, scale: 1.04, rx: 0, ry: 0 });
  go(M + sec(5.7), 500, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // CORRECTION 30.0–37.2 — frontal and calm; a soft lean follows the carton back to the merchant.
  const C = SCENES.correction.from;
  go(C + sec(0.15), 850, { x: -50, y: 0, scale: 1.06, rx: 0, ry: -2.2 });
  go(C + sec(2.6), 900, { x: 50, y: 6, scale: 1.08, rx: 0, ry: 2.2 });
  go(C + sec(5.0), 900, { x: 0, y: -8, scale: 1.08, rx: 0, ry: 0 });
  go(C + sec(6.4), 600, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  // PROTECT 37.0–42.8 — hold on the stamped piece, then a gentle lean with the coins into the wallet.
  const P = SCENES.protect.from;
  go(P + sec(0.15), 800, { x: -45, y: -4, scale: 1.08, rx: 0, ry: -2.2 });
  go(P + sec(2.6), 850, { x: 55, y: 4, scale: 1.1, rx: 0, ry: 2.4 });
  go(P + sec(4.5), 800, { x: 10, y: 0, scale: 1.03, rx: 0, ry: 0 });

  // SHIP 42.6–48.0 — low wide angle on the gate, tracking pan as the carton clears the barrier.
  const S = SCENES.ship.from;
  go(S + sec(0.15), 850, { x: -70, y: -14, scale: 1.11, rx: -2.4, ry: -3 });
  go(S + sec(2.2), 850, { x: 85, y: 10, scale: 1.07, rx: 0, ry: 3 });
  go(S + sec(4.4), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  // CTA 47.8–53.6 — slow descend to center, gentle settle on the button.
  const T = SCENES.cta.from;
  go(T + sec(0.15), 900, { x: 0, y: -22, scale: 1.1, rx: 2.2, ry: 0 });
  go(T + sec(2.4), 1000, { x: -45, y: 14, scale: 1.07, rx: 0, ry: -2.6 });
  go(T + sec(4.6), 900, { x: 0, y: 26, scale: 1.09, rx: 0, ry: 0 });

  return frames;
};

const FRAMES = build();

/** Subtle handheld drift — a human operator never locks the frame dead still. */
const breathe = (frame: number): CamState => ({
  x: Math.sin(frame / 31) * 3.2,
  y: Math.cos(frame / 26) * 2.4,
  scale: 1 + Math.sin(frame / 37 + 1.2) * 0.004,
  rx: Math.sin(frame / 43) * 0.14,
  ry: Math.cos(frame / 39) * 0.22,
});

export const resolveCamera = (frame: number): CamState => {
  if (FRAMES.length === 0) return BASE;
  const pick = (s: CamState): CamState => s;
  if (frame <= FRAMES[0].frame) return FRAMES[0].state;
  let out: CamState = FRAMES[FRAMES.length - 1].state;
  for (let i = 0; i < FRAMES.length - 1; i++) {
    const a = FRAMES[i];
    const b = FRAMES[i + 1];
    if (frame >= a.frame && frame <= b.frame) {
      const t = b.frame === a.frame ? 1 : (frame - a.frame) / (b.frame - a.frame);
      const k = easeOut(t);
      out = pick({
        x: a.state.x + (b.state.x - a.state.x) * k,
        y: a.state.y + (b.state.y - a.state.y) * k,
        scale: a.state.scale + (b.state.scale - a.state.scale) * k,
        rx: a.state.rx + (b.state.rx - a.state.rx) * k,
        ry: a.state.ry + (b.state.ry - a.state.ry) * k,
      });
      break;
    }
  }
  const b = breathe(frame);
  return {
    x: out.x + b.x,
    y: out.y + b.y,
    scale: out.scale * b.scale,
    rx: out.rx + b.rx,
    ry: out.ry + b.ry,
  };
};