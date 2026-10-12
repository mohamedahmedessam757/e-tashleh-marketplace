import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AddressGpsField } from "../components/AddressGpsField";
import { AuthShell } from "../components/AuthShell";
import { FormField } from "../components/FormField";
import { Map3D } from "../components/Map3D";
import { MerchantProgress } from "../components/MerchantProgress";
import { GoldButton, LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

const MAKES = ["تويوتا", "هيونداي", "نيسان"];
const MODELS = ["كامري", "كورولا", "النترا"];
const BIO = "متخصصون في قطع غيار السيارات المستعملة.";
const STORE = "تشليح النور";
const ADDRESS = "الرياض، حي العليا، شارع التحلية";

/**
 * Strict order:
 * 1) store name → 2) address fully typed → 3) GPS + map → 4) makes → 5) models → 6) bio → 7) next
 * Specialization never animates while the map overlay is open.
 */
export const StoreGpsScene: React.FC = () => {
  const frame = useCurrentFrame();

  const nameStart = sec(0.4);
  const nameRate = 4.2;
  const nameDone = nameStart + STORE.length * nameRate + 4;

  const addrStart = nameDone + 5;
  const addrRate = 3.4;
  const addrDone = addrStart + ADDRESS.length * addrRate + 4;

  // Map only after address is fully typed — never while typing
  const gpsClickAt = addrDone + 8;
  const mapClose = gpsClickAt + sec(1.9);

  // Specs + bio only after map closes
  const makesStart = mapClose + 6;
  const modelsStart = makesStart + sec(0.95);
  const bioStart = modelsStart + sec(0.9);
  const bioRate = 2.4;
  const bioDone = bioStart + BIO.length * bioRate + 2;
  const clickAt = bioDone + 10;

  const storeName = STORE.slice(0, Math.min(STORE.length, Math.floor(Math.max(0, frame - nameStart) / nameRate)));
  const addressTyped =
    frame < addrStart
      ? ""
      : ADDRESS.slice(0, Math.min(ADDRESS.length, Math.floor((frame - addrStart) / addrRate)));

  const mapOpen = frame >= gpsClickAt && frame < mapClose;
  const mapOp = interpolate(frame, [gpsClickAt, gpsClickAt + 10, mapClose - 8, mapClose], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const mapScale = interpolate(frame, [gpsClickAt, gpsClickAt + 14], [0.74, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const specsVisible = frame >= mapClose;
  const bioTyped = specsVisible
    ? BIO.slice(0, Math.min(BIO.length, Math.floor(Math.max(0, frame - bioStart) / bioRate)))
    : "";

  return (
    <AbsoluteFill style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT }}>
      <AuthShell enterFrom="none" wide width={680}>
        <div style={{ fontFamily: FONT_STACK, direction: "rtl", position: "relative" }}>
          <MerchantProgress activeStep={2} />
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#fff", margin: 0 }}>بيانات المتجر</h2>
          </div>

          <FormField
            label="اسم المتجر"
            placeholder="مثال: مركز التقدم للسيارات"
            value={storeName}
            icon="store"
            focused={frame >= nameStart && frame < nameDone}
          />

          <AddressGpsField
            address={addressTyped}
            gpsClickAt={gpsClickAt}
            coordsAfter={mapClose}
            focused={frame >= addrStart && frame < gpsClickAt}
          />

          {/* Specs stay empty / hidden until map closes */}
          <div
            style={{
              paddingTop: 8,
              borderTop: "1px solid rgba(255,255,255,0.1)",
              marginBottom: 8,
              opacity: specsVisible ? 1 : 0.35,
              filter: mapOpen ? "blur(1px)" : undefined,
            }}
          >
            <div style={{ fontSize: 12, color: "#E8D8A8", marginBottom: 6, fontWeight: 500 }}>
              تخصص شركات السيارات
            </div>
            {specsVisible ? <ChipRow items={MAKES} start={makesStart} /> : <EmptyChips count={3} />}
          </div>

          <div style={{ marginBottom: 8, opacity: specsVisible ? 1 : 0.35 }}>
            <div style={{ fontSize: 12, color: "#E8D8A8", marginBottom: 6, fontWeight: 500 }}>
              تخصص موديلات السيارات
            </div>
            {specsVisible ? <ChipRow items={MODELS} start={modelsStart} /> : <EmptyChips count={3} />}
          </div>

          <div style={{ marginBottom: 10, opacity: specsVisible ? 1 : 0.35 }}>
            <div style={{ fontSize: 12, color: "#E8D8A8", marginBottom: 6, fontWeight: 500 }}>نبذة عن المتجر</div>
            <div
              style={{
                minHeight: 56,
                borderRadius: 12,
                background: "rgba(255,255,255,0.05)",
                border: `1px solid ${frame >= bioStart && frame < bioDone ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
                padding: 12,
                fontSize: 12,
                color: bioTyped ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.25)",
                lineHeight: 1.5,
              }}
            >
              {bioTyped || "اكتب نبذة قصيرة عن متجرك…"}
            </div>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <div
              style={{
                flex: 1,
                padding: "12px 0",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                textAlign: "center",
                color: "rgba(255,255,255,0.55)",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              السابق
            </div>
            <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 90, y: 50 }} style={{ flex: 1 }}>
              <GoldButton
                label="التالي"
                fullWidth
                ready={frame >= bioDone}
                hit={frame >= clickAt && frame < clickAt + 5}
              />
            </LocalClickTarget>
          </div>
        </div>
      </AuthShell>

      {mapOp > 0.02 ? (
        <AbsoluteFill
          style={{
            zIndex: 20,
            justifyContent: "center",
            alignItems: "center",
            background: `rgba(15,14,12,${0.55 * mapOp})`,
            opacity: mapOp,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              width: 720,
              height: 420,
              transform: `scale(${mapScale})`,
              boxShadow: "0 40px 100px rgba(0,0,0,0.55)",
              borderRadius: 20,
            }}
          >
            <Map3D pinDropAt={10} />
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

const EmptyChips: React.FC<{ count: number }> = ({ count }) => (
  <div style={{ display: "flex", gap: 6 }}>
    {Array.from({ length: count }, (_, i) => (
      <div
        key={i}
        style={{
          width: 56,
          height: 26,
          borderRadius: 999,
          background: "rgba(255,255,255,0.04)",
          border: "1px dashed rgba(255,255,255,0.12)",
        }}
      />
    ))}
  </div>
);

const ChipRow: React.FC<{ items: string[]; start: number }> = ({ items, start }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {items.map((m, i) => {
        const chip = spring({
          frame: frame - start - i * 5,
          fps,
          config: { damping: 14, stiffness: 110 },
        });
        return (
          <div
            key={m}
            style={{
              padding: "5px 11px",
              borderRadius: 999,
              background: "rgba(168,139,62,0.15)",
              border: `1px solid ${COLORS.gold}`,
              fontSize: 11,
              fontWeight: 600,
              color: COLORS.gold400,
              opacity: chip,
              transform: `scale(${0.85 + chip * 0.15})`,
            }}
          >
            {m}
          </div>
        );
      })}
    </div>
  );
};
