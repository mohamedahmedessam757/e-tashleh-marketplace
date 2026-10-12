import React from "react";
import { COLORS } from "../timeline";
import { Box3D } from "./Box3D";

/** Crate geometry (world px). Interior is split into 3 compartments by two dividers. */
export const CRATE = {
  PALLET_H: 26,
  WALL: 14,
  CW: 640,
  CD: 300,
  CH: 210,
  FLOOR_Z: 34,
  WALL_TOP: 34 + 210 - 8,
  SLOT_X: [-206, 0, 206] as const,
};

/** One carton per part — each lives in its own compartment (index = SLOT_X index). */
export const BULK_PARTS = [
  { label: "مكينة كامري", code: "PART 1/3", sx: 150, sy: 190, sz: 120 },
  { label: "صدام أمامي", code: "PART 2/3", sx: 160, sy: 200, sz: 90 },
  { label: "قير أوتوماتيك", code: "PART 3/3", sx: 150, sy: 180, sz: 110 },
] as const;

const plank = (base: string, edge: string): React.CSSProperties => ({
  background: `repeating-linear-gradient(0deg, rgba(0,0,0,0.28) 0 2px, transparent 2px 42px), repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 9px), linear-gradient(180deg, ${base}, ${edge})`,
});

export const WOOD = {
  light: plank("#8a6a3a", "#6b502a"),
  mid: plank("#76592f", "#5a4222"),
  dark: plank("#5e4626", "#45331b"),
  inner: plank("#4a371e", "#3a2b17"),
  rim: { background: "linear-gradient(90deg, #a07c45, #8c6b3a)" } as React.CSSProperties,
};

const STRAP = "linear-gradient(90deg, #3b3f46, #6b7280 50%, #3b3f46)";

export const cardboardFaces = (highlight: boolean): Record<"top" | "front" | "back" | "left" | "right", React.CSSProperties> => ({
  top: { background: "linear-gradient(135deg, #c9a46a, #b08b52)", border: highlight ? `2px solid ${COLORS.emerald}` : "1px solid rgba(0,0,0,0.25)", boxShadow: highlight ? "0 0 26px rgba(34,197,94,0.55)" : "none" },
  front: { background: "linear-gradient(180deg, #a98551, #8d6c3e)", border: "1px solid rgba(0,0,0,0.2)" },
  back: { background: "linear-gradient(180deg, #9a7847, #7f6036)" },
  left: { background: "linear-gradient(180deg, #9c7a48, #805f35)", border: "1px solid rgba(0,0,0,0.2)" },
  right: { background: "linear-gradient(180deg, #92713f, #775930)", border: "1px solid rgba(0,0,0,0.2)" },
});

/** Shipping label printed on the top face of each part's carton. */
export const CartonLabel: React.FC<{ label: string; code: string; ok: boolean }> = ({ label, code, ok }) => (
  <React.Fragment>
    <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 26, transform: "translateX(-50%)", background: "rgba(196,169,92,0.55)" }} />
    <div style={{ position: "absolute", left: 10, right: 10, top: "50%", transform: "translateY(-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "8px 6px", borderRadius: 8, background: "rgba(250,246,236,0.95)", boxShadow: "0 2px 6px rgba(0,0,0,0.3)" }}>
      <span style={{ fontSize: 15, fontWeight: 900, color: "#1a1408" }}>{label}</span>
      <span style={{ fontSize: 11, fontWeight: 900, color: ok ? "#047857" : "#6b5a3a", fontFamily: "ui-monospace, monospace" }}>{ok ? `✓ ${code}` : code}</span>
    </div>
  </React.Fragment>
);

type Crate3DProps = {
  /** Lid rotation around the back hinge: 0 = closed, ~112 = fully open. */
  lidAngle: number;
  /** Whole-crate offset (drop-in / slam shake). */
  offsetX?: number;
  offsetZ?: number;
  /** Rendered between the back and front walls so the front wall occludes them. */
  children?: React.ReactNode;
  lidTop?: React.ReactNode;
};

/** Wooden export crate on a pallet with 3 compartments (one per part) and a hinged lid. */
export const Crate3D: React.FC<Crate3DProps> = ({ lidAngle, offsetX = 0, offsetZ = 0, children, lidTop }) => {
  const { PALLET_H, WALL, CW, CD, CH, FLOOR_Z, WALL_TOP } = CRATE;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(${offsetX}px, 0px, ${offsetZ}px)` }}>
      {/* الطبلية */}
      {[-CD / 2 + 30, 0, CD / 2 - 30].map((y) => (
        <Box3D key={y} x={0} y={y} sx={CW + 20} sy={44} sz={PALLET_H - 8} faces={{ top: WOOD.mid, front: WOOD.dark, left: WOOD.dark, right: WOOD.dark }} />
      ))}
      <Box3D x={0} y={0} z={PALLET_H - 8} sx={CW + 20} sy={CD + 20} sz={8} faces={{ top: WOOD.light, front: WOOD.mid, left: WOOD.mid, right: WOOD.mid }} />

      {/* أرضية الصندوق الداخلية */}
      <Box3D x={0} y={0} z={PALLET_H} sx={CW} sy={CD} sz={8} faces={{ top: { ...WOOD.inner, boxShadow: "inset 0 0 60px rgba(0,0,0,0.7)" } }} />

      {/* الجدار الخلفي واليسار */}
      <Box3D x={0} y={-CD / 2 + WALL / 2} z={FLOOR_Z - 8} sx={CW} sy={WALL} sz={CH} faces={{ front: WOOD.inner, back: WOOD.dark, top: WOOD.rim }} />
      <Box3D x={-CW / 2 + WALL / 2} y={0} z={FLOOR_Z - 8} sx={WALL} sy={CD - WALL * 2} sz={CH} faces={{ right: WOOD.inner, left: WOOD.dark, top: WOOD.rim }} />

      {/* الفواصل — حجرة لكل قطعة */}
      {[-103, 103].map((x) => (
        <Box3D key={x} x={x} y={0} z={FLOOR_Z} sx={8} sy={CD - WALL * 2} sz={130} faces={{ left: WOOD.mid, right: WOOD.mid, top: WOOD.rim, front: WOOD.rim }} />
      ))}

      {children}

      {/* الجدار الأمامي واليمين */}
      <Box3D
        x={0}
        y={CD / 2 - WALL / 2}
        z={FLOOR_Z - 8}
        sx={CW}
        sy={WALL}
        sz={CH}
        faces={{ front: WOOD.light, back: WOOD.inner, top: WOOD.rim }}
        content={{
          front: (
            <React.Fragment>
              {[70, CW - 92].map((l) => (
                <div key={l} style={{ position: "absolute", left: l, top: 0, bottom: 0, width: 22, background: STRAP, boxShadow: "0 0 6px rgba(0,0,0,0.6)" }} />
              ))}
              <div style={{ position: "absolute", left: 0, right: 0, top: 46, textAlign: "center", fontSize: 30, fontWeight: 900, letterSpacing: "0.16em", color: "rgba(20,12,4,0.72)", fontFamily: "ui-monospace, monospace", direction: "ltr" }}>SA-9214</div>
              <div style={{ position: "absolute", left: 0, right: 0, top: 92, textAlign: "center", fontSize: 15, fontWeight: 900, letterSpacing: "0.22em", color: "rgba(20,12,4,0.6)", fontFamily: "ui-monospace, monospace", direction: "ltr" }}>3 PCS · FRAGILE ↑↑</div>
              <div style={{ position: "absolute", left: 0, right: 0, top: 130, textAlign: "center", fontSize: 14, fontWeight: 900, color: "rgba(20,12,4,0.62)" }}>شحنة مجمعة — كل قطعة بحجرتها</div>
            </React.Fragment>
          ),
        }}
      />
      <Box3D
        x={CW / 2 - WALL / 2}
        y={0}
        z={FLOOR_Z - 8}
        sx={WALL}
        sy={CD - WALL * 2}
        sz={CH}
        faces={{ right: WOOD.mid, left: WOOD.inner, top: WOOD.rim }}
        content={{ right: <div style={{ position: "absolute", left: 30, right: 30, top: "45%", height: 22, background: "linear-gradient(180deg, #3b3f46, #6b7280 50%, #3b3f46)" }} /> }}
      />

      {/* الغطاء — على مفصّلة الجدار الخلفي */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate3d(0px, ${-CD / 2}px, ${WALL_TOP + 8}px) rotateX(${lidAngle}deg)` }}>
        <Box3D
          x={0}
          y={CD / 2}
          z={0}
          sx={CW + 12}
          sy={CD + 4}
          sz={14}
          faces={{ top: WOOD.light, bottom: WOOD.inner, front: WOOD.rim, left: WOOD.rim, right: WOOD.rim, back: WOOD.rim }}
          content={{
            top: (
              <React.Fragment>
                {[70, CW - 80].map((l) => (
                  <div key={l} style={{ position: "absolute", left: l, top: 0, bottom: 0, width: 22, background: STRAP }} />
                ))}
                {lidTop}
              </React.Fragment>
            ),
          }}
        />
      </div>
    </div>
  );
};