import { Easing, interpolate } from "remotion";
import { SCENES, sec } from "./timeline";

export type CamState = { x: number; y: number; scale: number; rx: number; ry: number };

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const ms = (n: number) => Math.round((n / 1000) * 30);

type KF = { frame: number; state: CamState };

/**
 * 2.5D camera plan — whip-ins per scene, punch zooms on key beats,
 * slow rotateY orbits (parallax depth) and a lateral pan across the shipping map.
 */
const build = (): KF[] => {
  const frames: KF[] = [];
  const hold = (frame: number, state: CamState) => frames.push({ frame, state: { ...state } });
  const go = (startFrame: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(startFrame, from);
    hold(startFrame + ms(durationMs), to);
  };

  // Hook — dolly-in with 2.5D swing
  hold(SCENES.hook.from, { x: 0, y: 14, scale: 1.14, rx: 2, ry: -6 });
  go(SCENES.hook.from + sec(0.7), 1100, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // Create — field-by-field walkthrough: camera dives onto every field while the
  // customer types, follows the form scroll, then reviews and confirms.
  const C = SCENES.create.from;
  go(C + sec(0.10), 450, { x: 70, y: -6, scale: 1.07, rx: 0, ry: 2.5 });    // whip-in
  go(C + sec(0.55), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });         // wide — vehicle step
  go(C + sec(0.9), 600, { x: 547, y: -175, scale: 1.55, rx: 0, ry: 0 });    // الشركة المصنعة
  go(C + sec(2.55), 600, { x: -547, y: -175, scale: 1.55, rx: 0, ry: 0 });  // نوع السيارة
  go(C + sec(4.2), 600, { x: 547, y: -78, scale: 1.55, rx: 0, ry: 0 });     // سنة الصنع
  go(C + sec(5.5), 600, { x: 0, y: -12, scale: 1.2, rx: 0, ry: 0 });        // VIN + info card
  go(C + sec(6.2), 550, { x: -24, y: 0, scale: 1.02, rx: 0, ry: -1.2 });    // part step entry
  go(C + sec(6.75), 400, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(C + sec(7.05), 600, { x: 0, y: 40, scale: 1.12, rx: 0, ry: 0 });       // اسم القطعة (follow typing)
  go(C + sec(9.3), 600, { x: 0, y: 155, scale: 1.12, rx: 0, ry: 0 });       // وصف تفصيلي (follow typing)
  go(C + sec(11.75), 600, { x: 0, y: 330, scale: 1.12, rx: 0, ry: 0 });     // صور القطعة
  go(C + sec(13.35), 600, { x: 0, y: 7, scale: 1.12, rx: 0, ry: 0 });       // ملاحظات + فيديو (page scrolls)
  go(C + sec(14.35), 550, { x: 0, y: 166, scale: 1.12, rx: 0, ry: 0 });     // تنويه الصور
  go(C + sec(15.3), 600, { x: 0, y: 346, scale: 1.12, rx: 0, ry: 0 });      // أسئلة تصنيف الشحن
  go(C + sec(17.7), 550, { x: 0, y: 517, scale: 1.12, rx: 0, ry: 0 });      // تحذير
  go(C + sec(18.5), 550, { x: 0, y: 40, scale: 1.0, rx: 0, ry: 0 });        // wide — التالي
  go(C + sec(19.5), 550, { x: 30, y: 0, scale: 1.03, rx: 0, ry: 1.5 });     // review entry
  go(C + sec(20.05), 550, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(C + sec(20.7), 1200, { x: 0, y: 120, scale: 1.18, rx: 0, ry: 0 });     // slow pan over review cards
  go(C + sec(22.1), 550, { x: 0, y: 367, scale: 1.35, rx: 0, ry: 0 });      // تأكيد وإرسال الطلب
  go(C + sec(23.1), 450, { x: 0, y: -15, scale: 1.06, rx: 0, ry: 0 });      // success modal pop
  go(C + sec(24.0), 700, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // Offers — whip from right, orbit while cards fan, zoom on the chosen offer
  go(SCENES.offers.from + sec(0.12), 500, { x: -110, y: 0, scale: 1.03, rx: 0, ry: 2 });
  go(SCENES.offers.from + sec(1.3), 900, { x: 0, y: 0, scale: 1.0, rx: 0, ry: -1 });
  go(SCENES.offers.from + sec(4.6), 900, { x: 0, y: -6, scale: 1.06, rx: 0, ry: 0 });

  // Pay — punch-in on the payment beat
  go(SCENES.pay.from + sec(0.12), 450, { x: 0, y: 0, scale: 1.08, rx: 0, ry: 0 });
  go(SCENES.pay.from + sec(1.0), 700, { x: 0, y: 0, scale: 1.01, rx: 0, ry: 0 });
  go(SCENES.pay.from + sec(3.4), 700, { x: 0, y: -6, scale: 1.05, rx: 0, ry: 0 });

  // Verify — deeper orbit over the 3D inspection deck, then dive to the seal burst
  go(SCENES.verify.from + sec(0.12), 600, { x: 0, y: 0, scale: 1.03, rx: 1, ry: 3 });
  go(SCENES.verify.from + sec(2.0), 1600, { x: 0, y: 0, scale: 1.05, rx: -1, ry: -3 });
  go(SCENES.verify.from + sec(5.0), 800, { x: 0, y: 0, scale: 1.1, rx: 0, ry: 0 });

  // Ship — dive onto the tilted deck, then pan across it with the truck
  go(SCENES.ship.from + sec(0.12), 500, { x: 60, y: 0, scale: 1.03, rx: 5, ry: 1 });
  go(SCENES.ship.from + sec(1.0), 900, { x: 0, y: 0, scale: 1.0, rx: 2, ry: 0 });
  go(SCENES.ship.from + sec(3.4), 1400, { x: -40, y: -4, scale: 1.07, rx: 0, ry: 0 });

  // Delivered — slam on the check
  go(SCENES.delivered.from + sec(0.12), 380, { x: 0, y: 0, scale: 1.1, rx: 0, ry: 0 });
  go(SCENES.delivered.from + sec(1.0), 900, { x: 0, y: 0, scale: 1.03, rx: 0, ry: 0 });
  go(SCENES.delivered.from + sec(3.8), 800, { x: 0, y: -4, scale: 1.05, rx: 0, ry: 0 });

  // CTA — wide pull-back with a gentle sway
  go(SCENES.cta.from + sec(0.12), 500, { x: 0, y: 0, scale: 1.09, rx: 0, ry: -2 });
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