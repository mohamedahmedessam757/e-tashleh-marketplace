import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { DOC_UPLOAD_ITEMS, DocUploadVault } from "../components/DocUploadVault";
import { IconCheckCircle, IconFileText, IconUpload } from "../components/PlatformIcons";
import { MerchantProgress } from "../components/MerchantProgress";
import { GoldButton, LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

const STAGGER = 48;
const VAULT_START = sec(1.3);

/**
 * Step 5 — single clean AuthShell layout (no floating dock / no crop issues).
 * Compact 3D vault on top + platform rows + actions always visible.
 */
export const DocsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const clickAt = sec(10.2);
  const vaultDone = frame >= VAULT_START + 5 * STAGGER + 6;

  return (
    <AuthShell enterFrom="none" wide width={680}>
      <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
        <MerchantProgress activeStep={4} />

        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, color: "#fff", margin: 0 }}>المستندات المطلوبة</h2>
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
            يرجى رفع المستندات الـ 5 المطلوبة لإكمال التسجيل
          </p>
        </div>

        <div style={{ height: 200, marginBottom: 10, borderRadius: 16, overflow: "hidden" }}>
          <DocUploadVault startAt={VAULT_START} stagger={STAGGER} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 10 }}>
          {DOC_UPLOAD_ITEMS.map((doc, i) => (
            <DocRow key={doc.key} label={doc.label} index={i} activateAt={VAULT_START + i * STAGGER + 18} />
          ))}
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
          <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 80, y: 45 }} style={{ flex: 1 }}>
            <GoldButton
              label="إرسال الطلب"
              fullWidth
              ready={vaultDone}
              hit={frame >= clickAt && frame < clickAt + 5}
            />
          </LocalClickTarget>
        </div>
      </div>
    </AuthShell>
  );
};

const DocRow: React.FC<{ label: string; index: number; activateAt: number }> = ({
  label,
  index,
  activateAt,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - 2 - index * 2),
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  const local = frame - activateAt;
  const progress = interpolate(local, [0, 14], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const uploading = local >= 0 && progress < 100;
  const done = progress >= 100;
  const highlight = local >= -3 && local < 18;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 10px",
        borderRadius: 10,
        background: highlight ? "rgba(168,139,62,0.12)" : "rgba(255,255,255,0.05)",
        border: `1px solid ${done ? "rgba(74,222,128,0.4)" : highlight ? "rgba(196,169,92,0.45)" : "rgba(255,255,255,0.1)"}`,
        opacity: enter,
        transform: `translateX(${interpolate(enter, [0, 1], [10, 0])}px)`,
        boxShadow: highlight ? `0 0 12px ${COLORS.goldGlow}` : "none",
      }}
    >
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 7,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: done ? "rgba(34,197,94,0.1)" : "rgba(255,255,255,0.05)",
        }}
      >
        {done ? <IconCheckCircle size={15} color="#4ade80" /> : <IconFileText size={15} color="rgba(255,255,255,0.35)" />}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <h4 style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#fff" }}>{label}</h4>
          {uploading ? <span style={{ fontSize: 10, color: COLORS.gold400 }}>{Math.round(progress)}%</span> : null}
          {done ? <span style={{ fontSize: 10, color: "#4ade80" }}>تم الرفع</span> : null}
          {!uploading && !done ? <span style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>PDF, JPG, PNG</span> : null}
        </div>
        {uploading ? (
          <div style={{ height: 3, marginTop: 4, background: "rgba(255,255,255,0.1)", borderRadius: 999, overflow: "hidden" }}>
            <div style={{ width: `${progress}%`, height: "100%", background: COLORS.gold }} />
          </div>
        ) : null}
        {(done || uploading) && (
          <div style={{ marginTop: 3, fontSize: 9, color: "rgba(255,255,255,0.35)" }}>تاريخ الانتهاء: 2027-12-31</div>
        )}
      </div>

      <div style={{ flexShrink: 0 }}>
        {!done ? (
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: 7,
              border: "1px dashed rgba(255,255,255,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: uploading ? COLORS.gold400 : "rgba(255,255,255,0.4)",
            }}
          >
            <IconUpload size={13} color="currentColor" />
          </div>
        ) : (
          <div
            style={{
              width: 26,
              height: 26,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(255,255,255,0.45)",
            }}
          >
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};
