import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle, IconMapPin } from "./PlatformIcons";
import { LocalClickTarget } from "./Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/**
 * Pixel-faithful to VendorRegister store step:
 * address input + MapPin + GPS button → green coords confirmation.
 * No fake 2.5D map.
 */
export const AddressGpsField: React.FC<{
  address: string;
  gpsClickAt?: number;
  /** When set, coords confirmation waits until map closes */
  coordsAfter?: number;
  focused?: boolean;
}> = ({ address, gpsClickAt = sec(2.8), coordsAfter, focused = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const confirmAt = coordsAfter ?? gpsClickAt + 6;
  const captured = frame >= confirmAt;
  const gpsHit = frame >= gpsClickAt && frame < gpsClickAt + 8;
  const gpsPulse = spring({
    frame: Math.max(0, frame - gpsClickAt),
    fps,
    config: { damping: 12, stiffness: 160 },
  });
  const confirmOp = interpolate(frame, [confirmAt, confirmAt + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const lat = 24.7136;
  const lng = 46.6753;

  return (
    <div style={{ marginBottom: 14, fontFamily: FONT_STACK, direction: "rtl" }}>
      <label
        style={{
          display: "block",
          fontSize: 13,
          fontWeight: 500,
          color: "#E8D8A8",
          marginBottom: 8,
        }}
      >
        عنوان أو موقع المتجر
      </label>

      <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
        <div style={{ position: "relative", flex: 1 }}>
          <div
            style={{
              position: "absolute",
              top: 16,
              right: 16,
              zIndex: 2,
              pointerEvents: "none",
            }}
          >
            <IconMapPin size={20} color={focused ? COLORS.gold : "rgba(255,255,255,0.4)"} />
          </div>
          <div
            style={{
              width: "100%",
              background: "rgba(255,255,255,0.05)",
              border: `1px solid ${focused ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
              borderRadius: 12,
              padding: "16px 48px 16px 16px",
              minHeight: 56,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              boxShadow: focused ? "0 0 0 2px rgba(168,139,62,0.25)" : "none",
            }}
          >
            <span
              style={{
                fontSize: 14,
                color: address ? "#fff" : "rgba(255,255,255,0.2)",
                flex: 1,
                textAlign: "right",
              }}
            >
              {address || "أدخل عنوان المتجر بوضوح"}
            </span>
          </div>
        </div>

        <LocalClickTarget frame={frame} clickAt={gpsClickAt} fromOffset={{ x: 40, y: 50 }}>
          <div
            style={{
              width: 56,
              minHeight: 56,
              borderRadius: 12,
              background: gpsHit ? "rgba(168,139,62,0.25)" : "rgba(255,255,255,0.1)",
              border: `1px solid ${gpsHit || captured ? "rgba(168,139,62,0.5)" : "rgba(255,255,255,0.1)"}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: gpsHit || captured ? COLORS.gold400 : "rgba(255,255,255,0.6)",
              transform: `scale(${gpsHit ? 0.92 : 1 + (gpsPulse > 0 && !captured ? (1 - gpsPulse) * 0.08 : 0)})`,
              boxShadow: gpsHit ? `0 0 24px ${COLORS.goldGlow}` : "none",
            }}
            title="تحديد الموقع GPS"
          >
            <IconMapPin size={24} color="currentColor" />
          </div>
        </LocalClickTarget>
      </div>

      {captured ? (
        <p
          style={{
            fontSize: 12,
            color: "#4ade80",
            marginTop: 8,
            marginRight: 4,
            display: "flex",
            alignItems: "center",
            gap: 6,
            opacity: confirmOp,
            transform: `translateY(${interpolate(confirmOp, [0, 1], [6, 0])}px)`,
          }}
        >
          <IconCheckCircle size={12} color="#4ade80" />
          تم التقاط إحداثيات الموقع: {lat.toFixed(4)}, {lng.toFixed(4)}
        </p>
      ) : null}
    </div>
  );
};
