import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IconMail, IconPhone, IconShieldAlert } from "../components/Icons";
import { AuthShell, RecoveryHeader, YesNoRow } from "../components/WizardUI";
import { LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

/**
 * Decision tree: email? → phone? → reveal three floating outcome cards.
 * This is the “if you choose X, you get path Y” beat.
 *
 * pathsOnly + clickCard: reused between paths — shows ONLY the three path cards
 * with the cursor actually clicking the chosen card (no fake “separator” cut).
 */
export const DecisionScene: React.FC<{ pathsOnly?: boolean; clickCard?: 1 | 2 | 3 }> = ({
  pathsOnly = false,
  clickCard,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const phase: "q1" | "q2" | "paths" = pathsOnly
    ? "paths"
    : frame < sec(2.0)
      ? "q1"
      : frame < sec(3.8)
        ? "q2"
        : "paths";

  const pathsFrom = pathsOnly ? sec(0.25) : sec(3.85);
  const yesAt = sec(1.35);
  const no2At = sec(3.35);
  const cardClickAt = sec(2.8);

  const cardEnter = (delay: number) =>
    spring({ frame: Math.max(0, frame - pathsFrom - delay), fps, config: { damping: 14, stiffness: 100 } });

  const pathCard = (
    enter: number,
    x: number,
    rot: number,
    title: string,
    sub: string,
    accent: string,
    icon: React.ReactNode,
    isTarget = false,
  ) => {
    const pulse = isTarget && frame >= sec(1.4) ? Math.sin(frame / 6) * 0.5 + 0.5 : 0;
    const card = (
      <div
        style={{
          width: 210,
          padding: "18px 14px",
          borderRadius: 18,
          background: "rgba(26,24,20,0.78)",
          border: `1px solid ${accent}`,
          backdropFilter: "blur(14px)",
          boxShadow: pulse > 0
            ? `0 22px 50px rgba(0,0,0,0.45), 0 0 ${18 + pulse * 22}px ${pulse * 0.35} rgba(196,169,92,0.8)`
            : "0 22px 50px rgba(0,0,0,0.45)",
          opacity: enter,
          transform: `translateX(${x * (1 - enter)}px) translateY(${(1 - enter) * 30}px) rotateY(${rot * (1 - enter)}deg) scale(${(0.88 + enter * 0.12) * (isTarget && frame >= cardClickAt && frame < cardClickAt + 5 ? 0.96 : 1)})`,
          textAlign: "center",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            margin: "0 auto 10px",
            borderRadius: 12,
            background: "rgba(168,139,62,0.12)",
            border: `1px solid ${accent}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, color: "#fff" }}>{title}</div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", marginTop: 8, lineHeight: 1.45 }}>{sub}</div>
      </div>
    );
    return isTarget ? (
      <LocalClickTarget frame={frame} clickAt={cardClickAt} fromOffset={{ x: 0, y: 150 }}>
        {card}
      </LocalClickTarget>
    ) : (
      card
    );
  };

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        background: COLORS.panel,
        fontFamily: FONT_STACK,
        direction: "rtl",
        perspective: 1200,
      }}
    >
      {phase !== "paths" ? (
        <AuthShell width={440}>
          <RecoveryHeader />
          {phase === "q1" ? (
            <>
              <p style={{ textAlign: "center", fontSize: 15, fontWeight: 600, color: "#fff", marginBottom: 14, lineHeight: 1.5 }}>
                هل لديك وصول إلى البريد الإلكتروني المسجل في الحساب؟
              </p>
              <LocalClickTarget frame={frame} clickAt={yesAt} fromOffset={{ x: 90, y: 70 }} target={{ x: 103, y: 0 }}>
                <YesNoRow
                  highlight={frame >= yesAt ? "yes" : null}
                  yesHit={frame >= yesAt && frame < yesAt + 5}
                />
              </LocalClickTarget>
              <p style={{ textAlign: "center", fontSize: 11, color: COLORS.gold400, marginTop: 12 }}>
                نعم → المسار ١ &nbsp;|&nbsp; لا → سؤال الجوال
              </p>
            </>
          ) : (
            <>
              <p style={{ textAlign: "center", fontSize: 15, fontWeight: 600, color: "#fff", marginBottom: 14, lineHeight: 1.5 }}>
                هل لديك وصول إلى رقم الجوال المسجل في الحساب؟
              </p>
              <LocalClickTarget frame={frame} clickAt={no2At} fromOffset={{ x: -90, y: 70 }} target={{ x: -103, y: 0 }}>
                <YesNoRow
                  highlight={frame >= no2At ? "no" : null}
                  noHit={frame >= no2At && frame < no2At + 5}
                />
              </LocalClickTarget>
              <p style={{ textAlign: "center", fontSize: 11, color: COLORS.gold400, marginTop: 12 }}>
                نعم → المسار ٢ &nbsp;|&nbsp; لا → المسار ٣ (عالي الخطورة)
              </p>
            </>
          )}
        </AuthShell>
      ) : (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: "#fff",
              marginBottom: 28,
              opacity: interpolate(frame, [pathsFrom, pathsFrom + 10], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            اختر وضعك → يظهر مسارك
          </div>
          <div style={{ display: "flex", gap: 18, alignItems: "stretch" }}>
            {pathCard(
              cardEnter(0),
              -80,
              -14,
              "المسار ١",
              "لديك الإيميل → تحقق → جوال جديد",
              "rgba(168,139,62,0.55)",
              <IconMail size={18} color={COLORS.gold400} />,
              clickCard === 1,
            )}
            {pathCard(
              cardEnter(4),
              0,
              0,
              "المسار ٢",
              "لديك الجوال → واتساب → إيميل جديد",
              "rgba(168,139,62,0.55)",
              <IconPhone size={18} color={COLORS.gold400} />,
              clickCard === 2,
            )}
            {pathCard(
              cardEnter(8),
              80,
              14,
              "المسار ٣",
              "فقد الاتنين → طلب مراجعة → رمز بالبريد",
              "rgba(249,115,22,0.55)",
              <IconShieldAlert size={18} color={COLORS.orange} />,
              clickCard === 3,
            )}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};