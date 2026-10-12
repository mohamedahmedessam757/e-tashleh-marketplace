import React from "react";
import { useCurrentFrame } from "remotion";
import { AppShell, Cursor, GoldButton, PageTitle, Panel, TypedInput } from "../components";
import { resolveClickCursor } from "../cursor";
import { NEXT_BTN, NEXT_BTN_SIZE } from "../hitTargets";
import { COLORS } from "../timeline";

const typeText = (full: string, start: number, frame: number, speed = 1.2) => {
  const chars = Math.floor(Math.max(0, frame - start) / speed);
  return full.slice(0, Math.min(full.length, chars));
};

/** Local frame of Confirm click — matches camera track timing in camera.ts */
export const WIZARD_CLICK_AT = 218;

export const WizardScene: React.FC = () => {
  const f = useCurrentFrame();
  const make = typeText("Toyota", 28, f, 1.2);
  const model = typeText("Camry", 64, f, 1.25);
  const part = typeText("Automatic Gearbox", 128, f, 1.02);

  const step2 = f >= 104;
  const step3 = f >= 176;
  const btnReady = f >= 188;
  const hit = f >= WIZARD_CLICK_AT && f < WIZARD_CLICK_AT + 10;
  const cursor = resolveClickCursor(f, WIZARD_CLICK_AT, NEXT_BTN);

  const seg1 = step2 ? 100 : 0;
  const seg2 = step3 ? 100 : 0;

  return (
    <>
      <AppShell>
        <Panel>
          <PageTitle title="Create New Order" subtitle="Order original used auto parts from verified Gulf merchants." />

          <div style={{ display: "flex", alignItems: "center", padding: "0 56px 28px", marginBottom: 28 }}>
            <StepNode n="1" label="Vehicle" done={step2} active={!step2} />
            <Seg fill={seg1} />
            <StepNode n={step2 ? "✓" : "2"} label="Part" done={step3} active={step2 && !step3} />
            <Seg fill={seg2} />
            <StepNode n="3" label="Review" done={false} active={step3} />
          </div>

          <div
            style={{
              background: COLORS.panel,
              border: "1px solid rgba(168,139,62,0.1)",
              borderRadius: 16,
              padding: "28px 32px",
              boxShadow: "inset 0 1px 1px rgba(255,255,255,0.06)",
            }}
          >
            <h3 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 4px", lineHeight: "24px" }}>
              {step2 ? "Part Details" : "Vehicle Details"}
            </h3>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 20, lineHeight: "15px" }}>
              {step2 ? "Describe the spare part you need." : "Enter the car you need the part for."}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <TypedInput label="Manufacturer" value={make} focus={f >= 28 && f < 52} icon="car" />
              <TypedInput label="Vehicle Type" value={model} focus={f >= 64 && f < 88} icon="gear" />
              <TypedInput label={step2 ? "Part Name" : "Year of Manufacture"} value={part} focus={f >= 128 && f < 176} icon="doc" wide />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 24, paddingTop: 20, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
              <div style={{ padding: "12px 24px", color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Back</div>
              <GoldButton
                label="Confirm & Submit Order"
                ready={btnReady}
                hit={hit}
                style={{ width: NEXT_BTN_SIZE.w, height: NEXT_BTN_SIZE.h, padding: "0 28px", boxSizing: "border-box" }}
              />
            </div>
          </div>
        </Panel>
      </AppShell>
      <Cursor x={cursor.x} y={cursor.y} opacity={cursor.opacity} pressed={cursor.pressed} ripple={cursor.ripple} />
    </>
  );
};

const Seg: React.FC<{ fill: number }> = ({ fill }) => (
  <div style={{ flex: 1, height: 4, margin: "0 4px", borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
    <div style={{ width: `${fill}%`, height: "100%", background: `linear-gradient(90deg, ${COLORS.gold600}, ${COLORS.gold400})`, boxShadow: `0 0 10px ${COLORS.gold}` }} />
  </div>
);

const StepNode: React.FC<{ n: string; label: string; done: boolean; active: boolean }> = ({
  n,
  label,
  done,
  active,
}) => (
  <div style={{ position: "relative", width: 44, height: 44, flexShrink: 0 }}>
    <div
      style={{
        width: 44,
        height: 44,
        borderRadius: "50%",
        border: `2px solid ${done || active ? COLORS.gold400 : "rgba(255,255,255,0.12)"}`,
        background: done ? "rgba(168,139,62,0.15)" : COLORS.shell,
        color: done || active ? COLORS.gold400 : "rgba(255,255,255,0.3)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: 14,
        transform: active ? "scale(1.12)" : "scale(1)",
        boxShadow: active ? "0 0 18px rgba(168,139,62,0.4)" : "none",
      }}
    >
      {done && n !== "✓" ? "✓" : n}
    </div>
    <div
      style={{
        position: "absolute",
        top: 52,
        left: "50%",
        transform: "translateX(-50%)",
        fontSize: 11,
        fontWeight: 700,
        color: active ? COLORS.gold400 : done ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.3)",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </div>
  </div>
);
