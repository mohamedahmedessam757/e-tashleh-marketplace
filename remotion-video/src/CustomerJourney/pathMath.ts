export type Point = { x: number; y: number };
export type SampledPoint = Point & { heading: number };

export const ZIG_D = "M70 200 L220 55 L370 200 L520 55 L670 200 L820 70 L980 190";
export const ROAD_D = "M95 265 C 200 145, 290 275, 400 180 S 555 85, 675 195 S 775 270, 895 240";

const ZIG_POINTS: Point[] = [
  { x: 70, y: 200 },
  { x: 220, y: 55 },
  { x: 370, y: 200 },
  { x: 520, y: 55 },
  { x: 670, y: 200 },
  { x: 820, y: 70 },
  { x: 980, y: 190 },
];

const cubic = (a: Point, b: Point, c: Point, d: Point, t: number): Point => {
  const mt = 1 - t;
  return {
    x: mt ** 3 * a.x + 3 * mt ** 2 * t * b.x + 3 * mt * t ** 2 * c.x + t ** 3 * d.x,
    y: mt ** 3 * a.y + 3 * mt ** 2 * t * b.y + 3 * mt * t ** 2 * c.y + t ** 3 * d.y,
  };
};

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

const heading = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

const makePolyline = (points: Point[]) => {
  const segments = points.slice(1).map((point, index) => ({
    a: points[index],
    b: point,
    length: dist(points[index], point),
  }));
  const length = segments.reduce((sum, segment) => sum + segment.length, 0);

  return { points, segments, length };
};

export const zig = makePolyline(ZIG_POINTS);

export const samplePolyline = (progress: number): SampledPoint => {
  const target = clamp01(progress) * zig.length;
  let walked = 0;

  for (const segment of zig.segments) {
    if (walked + segment.length >= target) {
      const local = (target - walked) / segment.length;
      const point = {
        x: lerp(segment.a.x, segment.b.x, local),
        y: lerp(segment.a.y, segment.b.y, local),
      };
      return { ...point, heading: heading(segment.a, segment.b) };
    }
    walked += segment.length;
  }

  const last = zig.segments[zig.segments.length - 1];
  return { ...last.b, heading: heading(last.a, last.b) };
};

function reflect(control: Point, origin: Point): Point {
  return {
    x: origin.x * 2 - control.x,
    y: origin.y * 2 - control.y,
  };
}

const ROAD_SAMPLES = (() => {
  const firstStart = { x: 95, y: 265 };
  const firstC1 = { x: 200, y: 145 };
  const firstC2 = { x: 290, y: 275 };
  const firstEnd = { x: 400, y: 180 };
  const secondC1 = reflect(firstC2, firstEnd);
  const secondC2 = { x: 555, y: 85 };
  const secondEnd = { x: 675, y: 195 };
  const thirdC1 = reflect(secondC2, secondEnd);
  const thirdC2 = { x: 775, y: 270 };
  const thirdEnd = { x: 895, y: 240 };
  const curves = [
    [firstStart, firstC1, firstC2, firstEnd],
    [firstEnd, secondC1, secondC2, secondEnd],
    [secondEnd, thirdC1, thirdC2, thirdEnd],
  ] as const;
  const samples: Point[] = [];

  curves.forEach((curve, curveIndex) => {
    for (let i = 0; i <= 80; i++) {
      if (curveIndex > 0 && i === 0) continue;
      samples.push(cubic(curve[0], curve[1], curve[2], curve[3], i / 80));
    }
  });

  return samples;
})();

const roadPolyline = makePolyline(ROAD_SAMPLES);

export const ROAD_LENGTH = roadPolyline.length;

export const easeRoad = (progress: number) => 1 - Math.pow(1 - clamp01(progress), 2.4);

export const sampleRoad = (rawProgress: number): SampledPoint => {
  const progress = easeRoad(rawProgress);
  const endLocked = progress >= 0.97;
  const target = (endLocked ? 1 : progress) * roadPolyline.length;
  const point = pointAtDistance(target);
  const aheadDistance = endLocked ? roadPolyline.length : Math.min(roadPolyline.length, target + Math.max(6, roadPolyline.length * 0.015));
  const behindDistance = endLocked ? roadPolyline.length * 0.9 : target;
  const a = pointAtDistance(behindDistance);
  const b = pointAtDistance(aheadDistance);

  return {
    ...point,
    heading: heading(a, b),
  };
};

const pointAtDistance = (target: number): Point => {
  const clampedTarget = Math.max(0, Math.min(roadPolyline.length, target));
  let walked = 0;

  for (const segment of roadPolyline.segments) {
    if (walked + segment.length >= clampedTarget) {
      const local = segment.length === 0 ? 0 : (clampedTarget - walked) / segment.length;
      return {
        x: lerp(segment.a.x, segment.b.x, local),
        y: lerp(segment.a.y, segment.b.y, local),
      };
    }
    walked += segment.length;
  }

  return roadPolyline.points[roadPolyline.points.length - 1];
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
