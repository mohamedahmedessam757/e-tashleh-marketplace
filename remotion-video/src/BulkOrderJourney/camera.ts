import { SCENES, sec } from "./timeline";

export type CamState = { x: number; y: number; scale: number; rx: number; ry: number };

const BASE: CamState = { x: 0, y: 0, scale: 1, rx: 0, ry: 0 };
const ease = EasingBezier();
const ms = (n: number) => Math.round((n / 1000) * 30);

/** tiny local cubic-bezier ease (0.22, 1, 0.36, 1) to avoid extra deps */
function EasingBezier() {
  return (t: number) => {
    const p1x = 0.22, p1y = 1, p2x = 0.36, p2y = 1;
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
    const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
    const solve = (x: number) => {
      let guess = x;
      for (let i = 0; i < 8; i++) {
        const fx = ((ax * guess + bx) * guess + cx) * guess - x;
        const dx = (3 * ax * guess + 2 * bx) * guess + cx;
        if (Math.abs(dx) < 1e-6) break;
        guess -= fx / dx;
      }
      return ((ay * guess + by) * guess + cy) * guess;
    };
    return solve(t);
  };
}

type KF = { frame: number; state: CamState };

/**
 * 2.5D camera plan — whip-ins per scene, punch zooms on key beats,
 * lateral conveyor pans, isometric hub orbit and a single-route flythrough.
 */
const build = (): KF[] => {
  const frames: KF[] = [];
  const hold = (frame: number, state: CamState) => frames.push({ frame, state: { ...state } });
  const go = (startFrame: number, durationMs: number, to: CamState) => {
    const from = frames.length ? frames[frames.length - 1].state : BASE;
    hold(startFrame, from);
    hold(startFrame + ms(durationMs), to);
  };

  // ── Hook — rapid-fire words → chaos of five orders → snap into ONE bulk order
  const H = SCENES.hook.from;
  hold(H, { x: 0, y: 0, scale: 1.14, rx: 0, ry: 0 });
  go(H + sec(0.25), 700, { x: 0, y: -10, scale: 1.18, rx: 0, ry: 0 });       // words slam
  go(H + sec(1.5), 350, { x: 0, y: 0, scale: 1.06, rx: 0, ry: 0 });
  go(H + sec(1.7), 700, { x: 0, y: 20, scale: 1.03, rx: 0, ry: -1.5 });      // chaos fan
  go(H + sec(2.7), 400, { x: 0, y: 0, scale: 1.1, rx: 0, ry: 0 });
  go(H + sec(3.05), 320, { x: 0, y: -40, scale: 1.28, rx: 0, ry: 0 });       // SNAP
  go(H + sec(3.9), 750, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  // ── Create — full 3-step wizard (السيارة → القطعة → المراجعة), exact platform copy
  // Educational pacing: every field/typing beat gets its own tracked punch; zooms stay ≤1.3
  // so the browser frame never bleeds off-screen on step 1.
  const C = SCENES.create.from;
  go(C + sec(0.10), 450, { x: 70, y: -6, scale: 1.07, rx: 0, ry: 2.5 });     // whip-in
  go(C + sec(0.60), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // wide — السيارة form
  go(C + sec(1.20), 800, { x: 0, y: 0, scale: 1.12, rx: 0, ry: 0 });        // الشركة المصنعة + النوع (تويوتا/كامري typing) — y∈±2 فقط ليبى الفريم كامل
  go(C + sec(3.80), 800, { x: 0, y: 0, scale: 1.10, rx: 0, ry: 0 });        // سنة الصنع + VIN (2020 typing) — zoom-out خفيف بدل pan يقطّع الفريم
  go(C + sec(5.40), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // wide — التنويه + التالي
  go(C + sec(6.15), 450, { x: 0, y: 26, scale: 1.15, rx: 0, ry: 0 });       // التالي punch + click 6.3
  go(C + sec(6.90), 500, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // settle — step exit
  go(C + sec(7.60), 600, { x: 0, y: -165, scale: 1.3, rx: 0, ry: 0 });       // «عدة قطع (حتى 10)» toggle click 7.8
  go(C + sec(8.40), 600, { x: 0, y: -52, scale: 1.2, rx: 0, ry: 0 });        // طريقة الشحن buttons
  go(C + sec(9.35), 600, { x: 0, y: -6, scale: 1.25, rx: 0, ry: 0 });        // تجميع click 9.4 + blue explainer
  go(C + sec(10.50), 600, { x: 0, y: 74, scale: 1.2, rx: 0, ry: 0 });        // قطعة 1 — اسم (typing 10.9→12.6, hold)
  go(C + sec(12.60), 600, { x: 0, y: 290, scale: 1.2, rx: 0, ry: 0 });       // قطعة 1 — وصف (typing 12.6→15.0, hold)
  go(C + sec(15.15), 600, { x: 0, y: 470, scale: 1.12, rx: 0, ry: 0 });      // ملاحظات + صور + رفع صورة
  go(C + sec(17.15), 700, { x: 0, y: 80, scale: 1.15, rx: 0, ry: 0 });       // تصنيف نوع الشحن — cascade 17.9/18.5/19.1
  go(C + sec(19.70), 600, { x: 0, y: -10, scale: 1.15, rx: 0, ry: 0 });      // قطعة 2 — اسم (typing 20.1→21.4, hold)
  go(C + sec(21.45), 600, { x: 0, y: 91, scale: 1.15, rx: 0, ry: 0 });       // قطعة 2 — وصف (typing 21.4→22.8, hold)
  go(C + sec(22.90), 600, { x: 0, y: 177, scale: 1.12, rx: 0, ry: 0 });      // قطعة 2 — صور (إلزامي) رفع 23.5 + thumb 23.8 + تنويه 24.15
  go(C + sec(25.00), 600, { x: 0, y: 356, scale: 1.1, rx: 0, ry: 0 });       // قطعة 2 — محرك؟ نعم 25.3
  go(C + sec(26.60), 600, { x: 0, y: 0, scale: 1.15, rx: 0, ry: 0 });        // قطعة 3 — اسم (typing 26.6→27.9, hold)
  go(C + sec(27.90), 600, { x: 0, y: 115, scale: 1.12, rx: 0, ry: 0 });      // قطعة 3 — وصف (typing 27.9→29.3, hold)
  go(C + sec(29.60), 600, { x: 0, y: 230, scale: 1.12, rx: 0, ry: 0 });      // قطعة 3 — صور (إلزامي) رفع 30.2 + thumb 30.5 + تنويه 30.85
  go(C + sec(31.70), 600, { x: 0, y: 403, scale: 1.1, rx: 0, ry: 0 });       // قطعة 3 — قير؟ نعم 32.0/32.5
  go(C + sec(32.50), 600, { x: 0, y: -36, scale: 1.05, rx: 0, ry: 0 });      // تحذير + التالي pulse + click 34.0
  go(C + sec(35.00), 550, { x: 0, y: 0, scale: 1.05, rx: 0, ry: 1.5 });      // review entry — متمركزة: الفريم يفضل مليّ الشاشة (الpan داخل المتصفح عبر scrollY)
  go(C + sec(37.45), 500, { x: 0, y: 0, scale: 1.09, rx: 0, ry: 0 });        // تأكيد وإرسال الطلب — zoom متمركز + click 38.1 (ممنوع pan يطلّع تحت الفريم)
  go(C + sec(39.15), 450, { x: 0, y: -15, scale: 1.06, rx: 0, ry: 0 });      // success modal pop 39.2
  go(C + sec(40.10), 700, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });

  // ── Offers — 2.5D: كل قطعة لوحدها، punches على اختيار كل قطعة على حدة (بدون إجمالي)
  const O = SCENES.offers.from;
  go(O + sec(0.10), 480, { x: 80, y: 0, scale: 1.05, rx: 0, ry: -2.2 });
  go(O + sec(0.6), 800, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(O + sec(2.2), 700, { x: 0, y: 30, scale: 1.08, rx: 0, ry: 0 });         // offers raining
  go(O + sec(3.60), 600, { x: 392, y: -26, scale: 1.16, rx: 0, ry: 0 });     // اختيار المكينة (يمين)
  go(O + sec(4.50), 600, { x: 0, y: -12, scale: 1.16, rx: 0, ry: 0 });       // اختيار الصدام (وسط)
  go(O + sec(5.40), 600, { x: -392, y: 0, scale: 1.16, rx: 0, ry: 0 });      // اختيار القير (يسار)
  go(O + sec(6.60), 600, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // wide — 3 اختيارات لحالها
  go(O + sec(7.70), 600, { x: 0, y: 0, scale: 1.02, rx: 0, ry: 0 });         // settle

  // ── Pay — 3 دفعات منفصلة، كل قطعة تندفع لحالها وتنقلب لخزنة escrow (2.5D)
  const P = SCENES.pay.from;
  go(P + sec(0.10), 480, { x: -70, y: 0, scale: 1.05, rx: 0, ry: 2.0 });
  go(P + sec(0.6), 700, { x: 0, y: 34, scale: 1.1, rx: 0, ry: 0 });          // كروت الدفع تدخل
  go(P + sec(2.10), 500, { x: 300, y: 8, scale: 1.17, rx: 0, ry: 0 });       // ضغطة دفع القطعة الأولى (يمين)
  go(P + sec(2.70), 450, { x: 0, y: 14, scale: 1.15, rx: 0, ry: 0 });        // ضغطة دفع الوسط
  go(P + sec(3.25), 450, { x: -300, y: 8, scale: 1.17, rx: 0, ry: 0 });      // ضغطة دفع القير (يسار)
  go(P + sec(4.20), 800, { x: 0, y: 0, scale: 1.05, rx: 0, ry: 0 });         // wide — الانقلاب للخزنات
  go(P + sec(6.60), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // settle

  // ── Prep — بنشات التجهيز: مدار بطيء + نقرة على كل ختم «جاهزة»
  // تتبع صحيح: المكينة يمين (+)، الصدام وسط (0)، القير يسار (−) — نفس عروض البنشات ±392
  const R = SCENES.prep.from;
  go(R + sec(0.10), 480, { x: 60, y: 0, scale: 1.04, rx: 0, ry: -1.8 });
  go(R + sec(0.6), 800, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(R + sec(1.4), 1100, { x: 0, y: 12, scale: 1.05, rx: 0, ry: 1.6 });      // slow lateral orbit
  go(R + sec(2.75), 450, { x: 392, y: 6, scale: 1.18, rx: 0, ry: 0 });       // ختم المكينة (3.0 — يمين)
  go(R + sec(3.55), 450, { x: 0, y: 10, scale: 1.16, rx: 0, ry: 0 });        // ختم الصدام (3.8 — وسط)
  go(R + sec(4.35), 450, { x: -392, y: 6, scale: 1.18, rx: 0, ry: 0 });      // ختم القير (4.6 — يسار)
  go(R + sec(5.05), 500, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // settle

  // ── Verify — مدار بطيء فوق غرف الفحص، نقرة على الغرفة المعلّمة، ثم شريط الإجمالي
  const V = SCENES.verify.from;
  go(V + sec(0.10), 480, { x: 120, y: 0, scale: 1.05, rx: 0, ry: -2.0 });
  go(V + sec(0.6), 800, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(V + sec(1.6), 900, { x: 60, y: 10, scale: 1.05, rx: 0, ry: 0 });        // الفحص يبدأ
  go(V + sec(2.60), 600, { x: 0, y: 26, scale: 1.22, rx: 0, ry: 0 });        // الغرفة الوسطى — غير مطابقة
  go(V + sec(4.30), 600, { x: 0, y: 0, scale: 1.04, rx: 0, ry: 0 });         // رجعت بعد التبديل
  go(V + sec(5.45), 650, { x: 0, y: 160, scale: 1.18, rx: 0, ry: 0 });       // شريط 3/3
  go(V + sec(6.40), 600, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  // ── Consolidate — صندوق 3D: مدار iso، متابعة القطع وهي بتنزل جوه الصندوق،
  //  نقرة على قائمة الشحنة، ثم نقرة على قفل الغطاء
  const K = SCENES.consolidate.from;
  go(K + sec(0.10), 480, { x: -80, y: 0, scale: 1.05, rx: 2, ry: 2.4 });
  go(K + sec(0.6), 900, { x: 0, y: 0, scale: 1.0, rx: 4, ry: 0 });
  go(K + sec(1.5), 1200, { x: 0, y: 0, scale: 1.04, rx: 4, ry: -2.5 });      // slow iso orbit
  go(K + sec(1.40), 700, { x: 0, y: 10, scale: 1.12, rx: 0, ry: 0 });        // القطع تنزل في حجراتها
  go(K + sec(3.30), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(K + sec(3.90), 650, { x: 230, y: -110, scale: 1.18, rx: 0, ry: 0 });    // قائمة الشحنة
  go(K + sec(4.75), 500, { x: 0, y: 20, scale: 1.12, rx: 0, ry: 0 });        // قفل الغطاء + الختم
  go(K + sec(5.90), 600, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // settle

  // ── Ship — الكاميرا المطاردة داخل المشهد 3D؛ هنا بس push-in خفيف ونقرة على الوصول
  const S = SCENES.ship.from;
  go(S + sec(0.10), 480, { x: -90, y: 0, scale: 1.05, rx: 0, ry: 1.8 });
  go(S + sec(0.6), 800, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });
  go(S + sec(1.40), 1600, { x: 0, y: 10, scale: 1.06, rx: 0, ry: 0 });
  go(S + sec(5.10), 600, { x: 60, y: 10, scale: 1.12, rx: 0, ry: 0 });       // الوصول لباب البيت
  go(S + sec(6.10), 700, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // settle

  // ── Delivered — push-in على الغطاء، تتبع كل كرتونة وهي تطلع لحالها، ثم الكروت والختام
  const D = SCENES.delivered.from;
  go(D + sec(0.10), 480, { x: 60, y: 0, scale: 1.06, rx: 0, ry: -2.0 });
  go(D + sec(0.45), 600, { x: 0, y: 30, scale: 1.14, rx: 0, ry: 0 });        // الغطاء ينفتح
  go(D + sec(1.10), 420, { x: -130, y: 0, scale: 1.18, rx: 0, ry: 0 });      // المكينة تطلع (يسار)
  go(D + sec(1.55), 420, { x: 0, y: -6, scale: 1.18, rx: 0, ry: 0 });        // الصدام (وسط)
  go(D + sec(2.00), 420, { x: 130, y: 0, scale: 1.18, rx: 0, ry: 0 });       // القير (يمين)
  go(D + sec(2.65), 600, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });          // wide — الكروت
  go(D + sec(4.30), 450, { x: 0, y: -20, scale: 1.08, rx: 0, ry: 0 });       // اكتمل الطلب
  go(D + sec(5.30), 600, { x: 0, y: 0, scale: 1.0, rx: 0, ry: 0 });

  // ── CTA — تتبع نبضة الضوء على المسار 3D (يمين ← يسار)، ثم zoom على كرت الطلب والضغطة
  const A = SCENES.cta.from;
  go(A + sec(0.10), 480, { x: 0, y: -40, scale: 1.08, rx: 0, ry: 0 });
  go(A + sec(0.50), 450, { x: 260, y: 30, scale: 1.14, rx: 0, ry: 0 });      // أول منصة
  go(A + sec(1.00), 2000, { x: -260, y: 30, scale: 1.14, rx: 0, ry: 0 });    // يمشي مع النبضة
  go(A + sec(3.05), 600, { x: 0, y: 150, scale: 1.16, rx: 0, ry: 0 });       // كرت الـCTA
  go(A + sec(4.60), 700, { x: 0, y: 60, scale: 1.02, rx: 0, ry: 0 });

  return frames;
};

const FRAMES = build();

export const resolveCamera = (frame: number): CamState => {
  if (FRAMES.length === 0) return BASE;
  if (frame <= FRAMES[0].frame) return FRAMES[0].state;
  for (let i = 0; i < FRAMES.length - 1; i++) {
    const a = FRAMES[i];
    const b = FRAMES[i + 1];
    if (frame >= a.frame && frame <= b.frame) {
      const t = b.frame === a.frame ? 1 : (frame - a.frame) / (b.frame - a.frame);
      const k = ease(t);
      return {
        x: a.state.x + (b.state.x - a.state.x) * k,
        y: a.state.y + (b.state.y - a.state.y) * k,
        scale: a.state.scale + (b.state.scale - a.state.scale) * k,
        rx: a.state.rx + (b.state.rx - a.state.rx) * k,
        ry: a.state.ry + (b.state.ry - a.state.ry) * k,
      };
    }
  }
  return FRAMES[FRAMES.length - 1].state;
};