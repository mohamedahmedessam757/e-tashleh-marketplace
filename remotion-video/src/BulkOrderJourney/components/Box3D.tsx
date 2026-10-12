import React from "react";

/**
 * Real CSS-3D primitives for a world plane tilted with `rotateX(tilt) rotateZ(orbit)`.
 * World axes: x → right, y → toward the viewer (near), z → up out of the ground.
 * No ancestor between the perspective root and these nodes may set opacity < 1,
 * filter, or overflow — any of those flattens `preserve-3d`.
 */

export type FaceName = "top" | "front" | "back" | "left" | "right" | "bottom";

type Box3DProps = {
  /** Center of the footprint on the ground. */
  x: number;
  y: number;
  /** Height of the box base above the ground. */
  z?: number;
  sx: number;
  sy: number;
  sz: number;
  faces: Partial<Record<FaceName, React.CSSProperties>>;
  content?: Partial<Record<FaceName, React.ReactNode>>;
  /** Applied to every face (leaf nodes only, safe for preserve-3d). */
  opacity?: number;
  extraTransform?: string;
};

const faceGeometry = (name: FaceName, sx: number, sy: number, sz: number) => {
  switch (name) {
    case "top":
      return { w: sx, h: sy, t: `translateZ(${sz / 2}px)` };
    case "bottom":
      return { w: sx, h: sy, t: `rotateY(180deg) translateZ(${sz / 2}px)` };
    case "front":
      return { w: sx, h: sz, t: `rotateX(-90deg) translateZ(${sy / 2}px)` };
    case "back":
      return { w: sx, h: sz, t: `rotateZ(180deg) rotateX(-90deg) translateZ(${sy / 2}px)` };
    case "right":
      return { w: sy, h: sz, t: `rotateZ(-90deg) rotateX(-90deg) translateZ(${sx / 2}px)` };
    case "left":
      return { w: sy, h: sz, t: `rotateZ(90deg) rotateX(-90deg) translateZ(${sx / 2}px)` };
  }
};

export const Box3D: React.FC<Box3DProps> = ({ x, y, z = 0, sx, sy, sz, faces, content, opacity = 1, extraTransform = "" }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(${x}px, ${y}px, ${z + sz / 2}px) ${extraTransform}` }}>
    {(Object.keys(faces) as FaceName[]).map((name) => {
      const g = faceGeometry(name, sx, sy, sz);
      return (
        <div
          key={name}
          style={{
            position: "absolute",
            left: -g.w / 2,
            top: -g.h / 2,
            width: g.w,
            height: g.h,
            transform: g.t,
            backfaceVisibility: "hidden",
            opacity,
            boxSizing: "border-box",
            ...faces[name],
          }}
        >
          {content?.[name]}
        </div>
      );
    })}
  </div>
);

/** Flat decal lying on the ground (or at height z), centered at (x, y). */
export const GroundDecal: React.FC<{ x: number; y: number; z?: number; w: number; h: number; style: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, z = 0, w, h, style, children }) => (
  <div style={{ position: "absolute", left: -w / 2, top: -h / 2, width: w, height: h, transform: `translate3d(${x}px, ${y}px, ${z}px)`, ...style }}>{children}</div>
);

/** Screen-facing label anchored at a world point; cancels the world rotation. */
export const Billboard: React.FC<{ x: number; y: number; z: number; tilt: number; orbit: number; scale?: number; children: React.ReactNode }> = ({ x, y, z, tilt, orbit, scale = 1, children }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(${x}px, ${y}px, ${z}px) rotateZ(${-orbit}deg) rotateX(${-tilt}deg)` }}>
    <div style={{ position: "absolute", left: 0, bottom: 0, transform: `translateX(-50%) scale(${scale})`, transformOrigin: "50% 100%", whiteSpace: "nowrap" }}>{children}</div>
  </div>
);

/** Vertical disc (wheel) in the y–z plane, spinning around the x axis. */
export const Wheel: React.FC<{ x: number; y: number; r: number; angle: number }> = ({ x, y, r, angle }) => (
  <div
    style={{
      position: "absolute",
      left: -r,
      top: -r,
      width: r * 2,
      height: r * 2,
      borderRadius: "50%",
      transform: `translate3d(${x}px, ${y}px, ${r}px) rotateY(90deg) rotateZ(${angle}deg)`,
      background: `radial-gradient(circle, #c4a95c 0 18%, #2a2620 19% 30%, transparent 31%), conic-gradient(from 0deg, #1b1b1d 0 40deg, #2c2c30 40deg 50deg, #1b1b1d 50deg 130deg, #2c2c30 130deg 140deg, #1b1b1d 140deg 220deg, #2c2c30 220deg 230deg, #1b1b1d 230deg 310deg, #2c2c30 310deg 320deg, #1b1b1d 320deg)`,
      border: "3px solid #0b0b0c",
      boxSizing: "border-box",
    }}
  />
);