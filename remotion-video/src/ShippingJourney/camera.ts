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
 * Cinematic, human-paced camera for «رحلة الشحن»:
 *  - each scene gets 3–4 composed moves (dolly-in, lateral pan, tilt sway)
 *  - quick 0.7–1.0s moves with holds between them — snappy but never rushed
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

  // HOOK 0.0–5.2 — quiet open: settle on the floating carton, follow the route drawing, ease out.
  const H = SCENES.hook.from;
  hold(H, { x: 0, y: 26, scale: 1.16, rx: -1.6, ry: 0 });
  go(H + sec(0.6), 1000, { x: 0, y: 6, scale: 1.06, rx: 0, ry: -1.8 });
  go(H + sec(2.3), 1000, { x: -12, y: 4, scale: 1.08, rx: 0, ry: 2 });
  go(H + sec(4.1), 800, { x: 4, y: 0, scale: 1.04, rx: 0, ry: 0 });

  // HUB 5.0–11.6 — follow the carton down the belt: slow tilt with it, then settle on the ticker.
  const B = SCENES.hub.from;
  go(B + sec(0.15), 850, { x: 24, y: -12, scale: 1.08, rx: 1.6, ry: -2.2 });
  go(B + sec(2.0), 1000, { x: -18, y: 4, scale: 1.1, rx: -1.2, ry: 2.4 });
  go(B + sec(4.1), 900, { x: 14, y: -8, scale: 1.07, rx: 1.2, ry: -1.6 });
  go(B + sec(5.5), 700, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // CARRIER 11.4–17.2 — push in on the lit handover platform, then drift right following the van leaving for the horizon.
  const C = SCENES.carrier.from;
  go(C + sec(0.15), 900, { x: -22, y: 4, scale: 1.08, rx: 0, ry: -2 });
  go(C + sec(1.7), 950, { x: 16, y: -6, scale: 1.1, rx: 0, ry: 2.2 });
  go(C + sec(3.3), 850, { x: -12, y: 2, scale: 1.08, rx: 0, ry: -1.8 });
  go(C + sec(4.5), 1150, { x: 30, y: -8, scale: 1.05, rx: 0, ry: 1 });

  // TRANSIT 17.0–24.6 — the chase: gentle sway riding the van, settle when it parks at the facility.
  const T = SCENES.transit.from;
  go(T + sec(0.15), 900, { x: 55, y: -10, scale: 1.1, rx: -1.5, ry: -2.6 });
  go(T + sec(2.2), 1100, { x: 16, y: 4, scale: 1.08, rx: 0, ry: 2.2 });
  go(T + sec(4.6), 1000, { x: -50, y: 6, scale: 1.07, rx: 0, ry: -2.4 });
  go(T + sec(6.2), 800, { x: -20, y: 0, scale: 1.04, rx: 0, ry: 0 });
  go(T + sec(7.0), 500, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // CUSTOMS 24.4–30.4 — frontal with the scan sweep, soft push on the اعتماد stamp.
  const K = SCENES.customs.from;
  go(K + sec(0.15), 850, { x: 0, y: -10, scale: 1.1, rx: 0, ry: -2 });
  go(K + sec(2.4), 900, { x: 28, y: 6, scale: 1.12, rx: 0, ry: 2.2 });
  go(K + sec(4.6), 800, { x: 0, y: 8, scale: 1.05, rx: 0, ry: 0 });

  // DELIVERY 30.2–37.0 — low tracking along the street with the courier, push to the home pin.
  const D = SCENES.delivery.from;
  go(D + sec(0.15), 850, { x: 95, y: -14, scale: 1.12, rx: -2, ry: -3 });
  go(D + sec(2.4), 1000, { x: 25, y: 2, scale: 1.1, rx: 0, ry: 2.6 });
  go(D + sec(4.6), 900, { x: -70, y: 8, scale: 1.08, rx: 0, ry: -2.4 });
  go(D + sec(5.8), 600, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // HANDOFF 36.8–43.4 — drift right while the gate slides open, then a push rides the تأكيد الاستلام tap.
  const A = SCENES.handoff.from;
  go(A + sec(0.15), 850, { x: -18, y: 4, scale: 1.06, rx: 0, ry: -1.6 });
  go(A + sec(1.8), 900, { x: 8, y: -4, scale: 1.09, rx: 0, ry: 1.2 });
  go(A + sec(3.0), 600, { x: 0, y: -10, scale: 1.12, rx: 0, ry: 0 });
  go(A + sec(4.6), 900, { x: 10, y: 6, scale: 1.05, rx: 0, ry: 0 });

  // CTA 43.2–49.0 — slow descend to center, gentle settle on the button.
  const E = SCENES.cta.from;
  go(E + sec(0.15), 900, { x: 0, y: -22, scale: 1.1, rx: 2.2, ry: 0 });
  go(E + sec(2.4), 1000, { x: -45, y: 14, scale: 1.07, rx: 0, ry: -2.6 });
  go(E + sec(4.6), 900, { x: 0, y: 26, scale: 1.09, rx: 0, ry: 0 });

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