import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconCheckCircle2, IconStar, IconStore, IconUser, IconWallet } from "../components/Icons";
import { LocalClick } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

/**
 * "نفس البرنامج · نفس الربح" — full creative replacement.
 * Story: a referred CUSTOMER (عبدالله) places an order at the merchant's store →
 * the merchant confirms it with a human tap → a golden 1% coin flies into his
 * wallet → the balance credits, and recurring income shows. The merchant never
 * invites another merchant — the referral pays on the customer's orders.
 */
export const MerchantScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const confirmAt = sec(1.6);
  const flyFrom = confirmAt; // coin pops the instant the tap lands
  const flyTo = confirmAt + sec(0.8); // short flight down to the wallet
  const creditAt = flyTo; // amount appears immediately on landing
  const badgeAt = sec(5.0);
  const againAt = sec(6.3);
  const confirmed = frame >= confirmAt;

  const headerIn = spring({ frame, fps, config: { damping: 14, stiffness: 105 } });
  const order = spring({ frame: frame - sec(0.6), fps, config: { damping: 14, stiffness: 100 } });
  const credit = spring({ frame: frame - creditAt, fps, config: { damping: 11, stiffness: 140 } });
  const walletGlow = Math.sin(frame / 8) * 0.5 + 0.5;
  const badge = spring({ frame: frame - badgeAt, fps, config: { damping: 13, stiffness: 120 } });
  const again = spring({ frame: frame - againAt, fps, config: { damping: 12, stiffness: 130 } });

  // Coin flight: pops at the pressed button → lands exactly on the earnings amount (left side)
  const ft = interpolate(frame, [flyFrom, flyTo], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const coinX = interpolate(ft, [0, 1], [-17, -151]);
  const coinY = interpolate(ft, [0, 0.6, 1], [-65, -25, 40]);
  const coinRot = interpolate(ft, [0, 1], [0, 360]);
  const coinScale = interpolate(ft, [0, 0.2, 1], [0.3, 1.1, 0.92]);
  const vanish = interpolate(frame, [flyTo, flyTo + 4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flying = frame >= flyFrom && frame <= flyTo + 4;

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_STACK,
        direction: "rtl",
        gap: 14,
      }}
    >
      {/* ─── store header ─── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          opacity: headerIn,
          transform: `translateY(${(1 - headerIn) * -14}px)`,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: "rgba(168,139,62,0.12)",
            border: "1px solid rgba(168,139,62,0.3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconStore size={20} color={COLORS.gold400} />
        </div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: "#fff" }}>متجرك على إي تشليح</div>
          <div style={{ fontSize: 11, color: COLORS.gold400, fontWeight: 700, marginTop: 2 }}>حساب تاجر — نفس برنامج الإحالات</div>
        </div>
      </div>

      {/* ─── order card from the referred customer ─── */}
      <div
        style={{
          width: "100%",
          maxWidth: 520,
          borderRadius: 18,
          border: "1px solid rgba(255,255,255,0.1)",
          background: "linear-gradient(150deg, rgba(37,99,235,0.08), rgba(26,24,20,0.92) 50%)",
          padding: 18,
          opacity: order,
          transform: `translateY(${(1 - order) * 24}px)`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 999,
                background: "linear-gradient(135deg, rgba(37,99,235,0.5), rgba(168,139,62,0.4))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IconUser size={18} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>طلب جديد — عبدالله</div>
              <div style={{ fontSize: 10, color: COLORS.blue400, fontWeight: 800, marginTop: 2 }}>عميل من إحالتك ✓</div>
            </div>
          </div>
          <div style={{ textAlign: "left", direction: "ltr" }}>
            <div style={{ fontSize: 9, color: "rgba(255,255,255,0.4)", fontWeight: 700 }}>قيمة الطلب</div>
            <div style={{ fontSize: 15, fontWeight: 900, color: "#fff", fontFamily: "ui-monospace, monospace" }}>350 AED</div>
          </div>
        </div>

        <LocalClick frame={frame} clickAt={confirmAt} fromOffset={{ x: 0, y: 90 }} accent={COLORS.emerald}>
          <div
            style={{
              marginTop: 14,
              padding: "12px 0",
              borderRadius: 12,
              background: confirmed ? COLORS.emerald : COLORS.blue,
              color: confirmed ? "#000" : "#fff",
              fontWeight: 900,
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              transform: frame >= confirmAt && frame < confirmAt + 5 ? "scale(0.96)" : "scale(1)",
              boxShadow: confirmed ? "0 8px 26px rgba(52,211,153,0.4)" : "0 8px 26px rgba(37,99,235,0.35)",
            }}
          >
            <span style={{ opacity: frame >= confirmAt - 2 && frame < confirmAt + 12 ? 0 : 1, display: "inline-flex" }}>
              {confirmed ? <IconCheckCircle2 size={15} color="#000" /> : <IconStar size={15} color="#fff" />}
            </span>
            {confirmed ? "تم تأكيد الطلب" : "تأكيد الطلب"}
          </div>
        </LocalClick>
      </div>

      {/* ─── flying 1% coin ─── */}
      {flying ? (
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0, pointerEvents: "none", zIndex: 60 }}>
          <div
            style={{
              position: "absolute",
              transform: `translate(${coinX}px, ${coinY}px) rotate(${coinRot}deg) scale(${coinScale * vanish})`,
              width: 40,
              height: 40,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 30%, #ffe9b0, ${COLORS.gold400} 60%, ${COLORS.gold})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 13,
              fontWeight: 900,
              color: "#000",
              boxShadow: "0 12px 30px rgba(196,169,92,0.5), 0 0 22px rgba(196,169,92,0.35)",
            }}
          >
            1%
          </div>
        </div>
      ) : null}

      {/* ─── merchant wallet strip ─── */}
      <div
        style={{
          width: "100%",
          maxWidth: 520,
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "14px 18px",
          borderRadius: 16,
          background: "rgba(26,24,20,0.9)",
          border: `1px solid rgba(196,169,92,${0.3 + walletGlow * 0.25})`,
          boxShadow: `0 12px 40px rgba(0,0,0,0.45), 0 0 ${10 + walletGlow * 16}px rgba(196,169,92,0.2)`,
          opacity: order,
        }}
      >
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: "rgba(168,139,62,0.12)",
            border: "1px solid rgba(168,139,62,0.3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            transform: `scale(${1 + credit * 0.08})`,
          }}
        >
          <IconWallet size={20} color={COLORS.gold400} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>أرباح الإحالات — من محفظتك</div>
          <div style={{ fontSize: 10, color: "rgba(255,255,255,0.45)", fontWeight: 700, marginTop: 3 }}>
            {frame >= badgeAt ? "1% من كل طلب — لمدة 6 أشهر من تسجيل العميل" : "تُضاف عمولتك مع كل طلب مكتمل"}
          </div>
        </div>
        <div style={{ textAlign: "left", direction: "ltr" }}>
          <div
            style={{
              fontSize: 18,
              fontWeight: 900,
              color: COLORS.gold400,
              fontFamily: "ui-monospace, monospace",
              opacity: credit,
              transform: `scale(${0.7 + credit * 0.3}) translateY(${(1 - credit) * 6}px)`,
              textShadow: credit > 0.5 ? "0 0 14px rgba(196,169,92,0.5)" : "none",
            }}
          >
            +3.50
          </div>
          <div
            style={{
              fontSize: 10,
              fontWeight: 800,
              color: COLORS.blue400,
              fontFamily: "ui-monospace, monospace",
              opacity: again,
              marginTop: 3,
            }}
          >
            +2.10 ↑
          </div>
        </div>
      </div>

      {/* ─── recurring badge ─── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "9px 16px",
          borderRadius: 999,
          background: "rgba(16,185,129,0.08)",
          border: "1px solid rgba(52,211,153,0.3)",
          opacity: badge,
          transform: `scale(${0.85 + badge * 0.15}) translateY(${(1 - badge) * 10}px)`,
        }}
      >
        <IconCheckCircle2 size={15} color={COLORS.emerald} />
        <span style={{ fontSize: 12, fontWeight: 800, color: "#fff" }}>كل طلب من عملاء إحالاتك = ربح جديد</span>
      </div>
    </AbsoluteFill>
  );
};