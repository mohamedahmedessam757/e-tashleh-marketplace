import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AppShell, Cursor, PageTitle, Panel } from "../components";
import { resolveClickCursor } from "../cursor";
import { ACCEPT_BEST, ACCEPT_SIZE } from "../hitTargets";
import { COLORS } from "../timeline";

/** Local frame of Accept click — matches camera track timing in camera.ts */
export const OFFERS_CLICK_AT = 214;

type AvatarKind = "blue" | "gold" | "red";

type OfferProps = {
  inAt: number;
  name: string;
  rating: string;
  price: string;
  cap: string;
  avatar: AvatarKind;
  chips: string[];
  best?: boolean;
  hit?: boolean;
};

export const OffersScene: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const best = f >= 168;
  const hit = f >= OFFERS_CLICK_AT && f < OFFERS_CLICK_AT + 12;
  const cursor = resolveClickCursor(f, OFFERS_CLICK_AT, ACCEPT_BEST);
  const sel = ["23:58:40", "23:58:38", "23:58:35"][Math.min(2, Math.floor(Math.max(0, f - 96) / 18))];

  const Offer: React.FC<OfferProps> = (props) => {
    const enter = spring({ frame: f - props.inAt, fps, config: { damping: 16, stiffness: 90 } });
    const opacity = interpolate(f, [props.inAt, props.inAt + 14], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    return (
      <div
        style={{
          position: "relative",
          background: props.best ? "rgba(168,139,62,0.1)" : "rgba(255,255,255,0.05)",
          border: `${props.best ? 2 : 1}px solid ${props.best ? COLORS.gold : "rgba(255,255,255,0.1)"}`,
          borderRadius: 16,
          padding: 16,
          opacity,
          transform: `translateY(${18 - enter * 18}px)`,
          boxShadow: props.best ? "0 0 24px rgba(168,139,62,0.22)" : "none",
        }}
      >
        {props.best ? (
          <div style={{ position: "absolute", top: 10, right: 10, fontSize: 9, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", padding: "3px 8px", borderRadius: 6, background: COLORS.gold, color: "#1A1408" }}>
            Best value
          </div>
        ) : null}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", overflow: "hidden", border: `2px solid ${props.best ? COLORS.gold400 : "rgba(255,255,255,0.14)"}`, boxShadow: props.best ? "0 0 16px rgba(168,139,62,0.4)" : "0 4px 14px rgba(0,0,0,0.4)" }}>
            <Avatar kind={props.avatar} />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{props.name}</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>{props.rating}</div>
          </div>
        </div>
        <div style={{ fontSize: 26, fontWeight: 700, color: COLORS.gold400, margin: "4px 0 2px" }}>
          {props.price}
          <small style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", fontWeight: 500, marginLeft: 4 }}>AED</small>
        </div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginBottom: 10 }}>{props.cap}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
          {props.chips.map((chip, index) => (
            <Chip key={chip} label={chip} color={chipColor(index, props.avatar)} />
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ width: 52, boxSizing: "border-box", padding: "10px 8px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.7)", fontWeight: 600, fontSize: 12, textAlign: "center" }}>Chat</div>
          <div style={{ flex: 1, height: ACCEPT_SIZE.h, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 12px", borderRadius: 12, background: props.best ? COLORS.gold : "rgba(255,255,255,0.05)", color: props.best ? "#fff" : "rgba(255,255,255,0.5)", fontWeight: 700, fontSize: 13, textAlign: "center", transform: props.hit ? "scale(0.94)" : "scale(1)", boxShadow: props.hit ? `0 0 28px ${COLORS.goldGlow}` : props.best ? "0 4px 16px rgba(168,139,62,0.3)" : "none" }}>
            Accept Offer
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
    <AppShell>
      <Panel>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
          <PageTitle title="Offers for Part 1" subtitle="Automatic Gearbox · 3 merchants responded" style={{ marginBottom: -16 }} />
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "rgba(255,255,255,0.5)", fontSize: 13, fontWeight: 600 }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "rgba(168,139,62,0.2)", border: "1px solid rgba(168,139,62,0.3)", color: COLORS.gold400, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>3</div>
            offers
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", marginBottom: 14, borderRadius: 12, background: "rgba(168,139,62,0.08)", border: "1px solid rgba(168,139,62,0.25)" }}>
          <span style={{ fontSize: 12, color: COLORS.gold400, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600 }}>Selection deadline</span>
          <strong style={{ fontFamily: "ui-monospace, monospace", fontSize: 18 }}>{sel}</strong>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <Offer inAt={20} name="Gulf Auto Yard" rating="★ 4.8 · 126 reviews · Dubai" price="2,100" cap="Final Price" avatar="blue" chips={["Condition: Used", "Warranty: 7 days", "Delivery: 5-7 days", "Type: OEM"]} />
          <Offer inAt={45} name="Japan Direct Parts" rating="★ 4.9 · 214 reviews · Sharjah" price="1,850" cap="Final Price · Shipping Included" avatar="gold" chips={["Condition: Near-new", "Warranty: 14 days", "Photo + video QC", "Type: OEM"]} best={best} hit={hit} />
          <Offer inAt={70} name="Korea Spares Co." rating="★ 4.7 · 89 reviews · Ajman" price="1,920" cap="Final Price" avatar="red" chips={["Condition: Used", "Warranty: 7 days", "Weight: 12 kg", "Type: OEM"]} />
        </div>
      </Panel>
    </AppShell>
      <Cursor x={cursor.x} y={cursor.y} opacity={cursor.opacity} pressed={cursor.pressed} ripple={cursor.ripple} />
    </>
  );
};

const Chip: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 8px", borderRadius: 10, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.05)", fontSize: 10, color: "rgba(255,255,255,0.7)", lineHeight: 1.2 }}>
    <span style={{ width: 6, height: 6, borderRadius: "50%", background: color, flexShrink: 0 }} />
    {label}
  </div>
);

const chipColor = (index: number, avatar: AvatarKind) => {
  if (index === 0 && avatar === "gold") return "#4ade80";
  return ["#60a5fa", COLORS.gold400, avatar === "gold" ? "#60a5fa" : "#fb923c", "#a78bfa"][index] ?? "#60a5fa";
};

const Avatar: React.FC<{ kind: AvatarKind }> = ({ kind }) => {
  if (kind === "blue") {
    return (
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <circle cx="32" cy="32" r="30" fill="#1e3a5f" />
        <ellipse cx="32" cy="54" rx="18" ry="10" fill="#2563eb" />
        <circle cx="32" cy="28" r="14" fill="#e8c4a2" />
        <path d="M18 26c2-12 26-12 28 0v4c-4-8-24-8-28 0z" fill="#1e293b" />
        <path d="M24 30c2 3 4 4 8 4s6-1 8-4" fill="none" stroke="#c4a07a" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="26" cy="28" r="1.6" fill="#2c1810" />
        <circle cx="38" cy="28" r="1.6" fill="#2c1810" />
        <path d="M28 34c2 2 6 2 8 0" fill="none" stroke="#b07a5a" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === "gold") {
    return (
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <circle cx="32" cy="32" r="30" fill="#3d3420" />
        <ellipse cx="32" cy="54" rx="18" ry="10" fill="#A88B3E" />
        <circle cx="32" cy="28" r="14" fill="#f0d5b8" />
        <path d="M17 24c1-11 12-16 22-12 8 3 10 12 8 16-6-9-22-10-30-4z" fill="#4a3728" />
        <path d="M20 22c6-4 18-5 24 0" fill="none" stroke="#2a1f16" strokeWidth="2" strokeLinecap="round" />
        <circle cx="26" cy="28" r="1.6" fill="#2c1810" />
        <circle cx="38" cy="28" r="1.6" fill="#2c1810" />
        <path d="M29 34c1.5 2.2 5 2.2 6.5 0" fill="none" stroke="#c49a78" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="44" cy="36" r="3" fill="#C4A95C" opacity="0.9" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%">
      <circle cx="32" cy="32" r="30" fill="#4a1d1d" />
      <ellipse cx="32" cy="54" rx="18" ry="10" fill="#dc2626" />
      <circle cx="32" cy="28" r="14" fill="#d4a574" />
      <path d="M18 25c3-13 25-13 28 0 0 3-2 5-4 5-3-6-17-6-20 0-2 0-4-2-4-5z" fill="#1a1a1a" />
      <rect x="22" y="18" width="20" height="5" rx="2" fill="#111" />
      <circle cx="26" cy="28" r="1.6" fill="#2c1810" />
      <circle cx="38" cy="28" r="1.6" fill="#2c1810" />
      <path d="M28 35c2.5 1.8 6 1.8 8.5 0" fill="none" stroke="#a87850" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M24 32h4M36 32h4" stroke="#8b5a3c" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
};
