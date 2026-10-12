import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { AppShell, Cursor, GoldButton, PageTitle, Panel } from "../components";
import { resolveClickCursor } from "../cursor";
import { PAY_BTN, PAY_BTN_SIZE } from "../hitTargets";
import { COLORS } from "../timeline";

/** Local frame of Pay click — matches camera track timing in camera.ts */
export const PAY_CLICK_AT = 92;

export const PayScene: React.FC = () => {
  const f = useCurrentFrame();
  const ready = f >= 42;
  const hit = f >= PAY_CLICK_AT && f < PAY_CLICK_AT + 10;
  const locked = f >= PAY_CLICK_AT;
  const escrowOpacity = interpolate(f, [28, 42], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const escrowY = interpolate(f, [28, 42], [8, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cursor = resolveClickCursor(f, PAY_CLICK_AT, PAY_BTN);

  return (
    <>
      <AppShell>
        <Panel>
          <PageTitle title="Checkout" subtitle="Secure payment · escrow protected" />
          <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 16, height: "100%" }}>
            <div style={{ background: COLORS.pay, border: `1px solid ${COLORS.payBorder}`, borderRadius: 16, padding: 22 }}>
              <h4 style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(255,255,255,0.45)", marginBottom: 14 }}>
                Order Summary
              </h4>
              <Row left="Automatic Gearbox · Camry 2019" right="AED 1,850" />
              <Row left="Shipping (GCC)" right="AED 120" />
              <div
                style={{
                  marginTop: 12,
                  padding: 14,
                  background: "#241d0f",
                  border: "1px solid #4a3e20",
                  borderRadius: 12,
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 18,
                  fontWeight: 700,
                  color: COLORS.gold400,
                  fontFamily: "ui-monospace, monospace",
                }}
              >
                <span>Total</span>
                <span>AED 1,970</span>
              </div>
            </div>
            <div style={{ background: COLORS.pay, border: `1px solid ${COLORS.payBorder}`, borderRadius: 16, padding: 22 }}>
              <h4 style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(255,255,255,0.45)", marginBottom: 14 }}>
                Pay for Accepted Offers
              </h4>
              <Slot w="100%" />
              <Slot w="70%" />
              <Slot w="45%" />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 14px",
                  borderRadius: 12,
                  margin: "14px 0",
                  background: "rgba(168,139,62,0.08)",
                  border: "1px solid rgba(168,139,62,0.3)",
                  fontSize: 13,
                  color: COLORS.gold400,
                  fontWeight: 500,
                  opacity: escrowOpacity,
                  transform: `translateY(${escrowY}px)`,
                  boxShadow: locked ? "0 0 20px rgba(168,139,62,0.25)" : "none",
                }}
              >
                <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke={COLORS.gold400} strokeWidth={1.8}>
                  <path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" />
                  <path d="M9.5 12.2l1.8 1.8 3.6-3.8" />
                </svg>
                <span>{locked ? "Payment secured in escrow" : "Funds held until you approve the part"}</span>
              </div>
              <GoldButton
                label="Pay Now"
                ready={ready}
                hit={hit}
                style={{
                  width: "100%",
                  height: PAY_BTN_SIZE.h,
                  padding: 0,
                  boxSizing: "border-box",
                  color: "#000",
                  fontWeight: 800,
                  fontSize: 15,
                }}
              />
            </div>
          </div>
        </Panel>
      </AppShell>
      <Cursor x={cursor.x} y={cursor.y} opacity={cursor.opacity} pressed={cursor.pressed} ripple={cursor.ripple} />
    </>
  );
};

const Row: React.FC<{ left: string; right: string }> = ({ left, right }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      padding: "10px 0",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
      fontSize: 14,
    }}
  >
    <span>{left}</span>
    <span>{right}</span>
  </div>
);

const Slot: React.FC<{ w: string }> = ({ w }) => (
  <div
    style={{
      width: w,
      height: 40,
      borderRadius: 10,
      marginBottom: 8,
      background: "rgba(255,255,255,0.04)",
      border: "1px solid rgba(255,255,255,0.08)",
    }}
  />
);
