import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, sec } from "../timeline";

/**
 * Pixel-faithful recreation of the CURRENT landing page (RoleSelectionScreen):
 * HomeNavbar + HomeHero + HomeFeatureCards + HomePrimaryCta + HomeRoleButtons (2×2 grid) + HomeEarnBanner.
 * Cursor lands on the gold customer button (طلبات القطع للعملاء — bottom-left cell).
 */

const NAV_ITEMS = ["الرئيسية", "من نحن", "كيف نعمل", "الأسئلة الشائعة", "تواصل معنا"];

// HomeRoleButtons — desktop order (md:order-*): store, wholesale, earn, customer
const ROLE_BUTTONS = [
  {
    key: "store",
    title: "دخول المتاجر",
    desc: "إدارة متجرك وعروضك",
    bg: "linear-gradient(135deg, rgba(232, 122, 45, 0.9), rgba(200, 100, 35, 0.8))",
    border: "rgba(232, 122, 45, 0.5)",
    shadow: "rgba(232, 122, 45, 0.2)",
    icon: (
      <>
        <path d="M3 9l1-4h16l1 4" />
        <path d="M4 9v10h16V9" />
        <path d="M9 19v-6h6v6" />
      </>
    ),
  },
  {
    key: "wholesale",
    title: "دخول طلبات الجملة للشركات",
    desc: "أسعار خاصة للشركات والموردين",
    bg: "linear-gradient(135deg, rgba(46, 150, 94, 0.9), rgba(35, 120, 75, 0.8))",
    border: "rgba(46, 150, 94, 0.5)",
    shadow: "rgba(46, 150, 94, 0.2)",
    icon: (
      <>
        <circle cx="9" cy="20" r="1.5" />
        <circle cx="18" cy="20" r="1.5" />
        <path d="M3 4h2l2.5 12h11l2-8H7" />
      </>
    ),
  },
  {
    key: "earn",
    title: "اكسب دخل شهري معنا",
    desc: "من برنامج الإحالة والمكافآت",
    bg: "linear-gradient(135deg, #ef4444, #b91c1c)",
    border: "rgba(255, 255, 255, 0.2)",
    shadow: "rgba(239, 68, 68, 0.3)",
    icon: (
      <>
        <path d="M3 17l6-6 4 4 7-7" />
        <path d="M14 8h6v6" />
      </>
    ),
  },
  {
    key: "customer",
    title: "طلبات القطع للعملاء",
    desc: "متابعة طلباتك وعروض المتاجر",
    bg: "linear-gradient(135deg, rgba(156, 138, 90, 0.9), rgba(138, 120, 75, 0.8))",
    border: "rgba(156, 138, 90, 0.5)",
    shadow: "rgba(156, 138, 90, 0.2)",
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      </>
    ),
  },
] as const;

// HomeFeatureCards — ShieldCheck / Truck / Wallet / ScanSearch, vertical centered cards
const FEATURES: { title: string; desc: string; icon: React.ReactNode }[] = [
  {
    title: "ضمان وإرجاع",
    desc: "حسب الشروط والسياسات",
    icon: (
      <>
        <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
  },
  {
    title: "شحن إلى السعودية",
    desc: "إلى باب بيتك أو ورشتك",
    icon: (
      <>
        <rect x="2" y="7" width="13" height="10" rx="1" />
        <path d="M15 10h4l3 3v4h-7" />
        <circle cx="6" cy="19" r="1.6" />
        <circle cx="18" cy="19" r="1.6" />
      </>
    ),
  },
  {
    title: "حماية دفعتك",
    desc: "لا يتم تحويل المبلغ للمتجر إلا بعد استلامك للقطعة",
    icon: (
      <>
        <path d="M3 7h18v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7z" />
        <path d="M16 12h5" />
        <circle cx="16" cy="12.5" r="1" fill={COLORS.gold400} />
      </>
    ),
  },
  {
    title: "مطابقة القطعة",
    desc: "نتحقق من مطابقة القطعة قبل شحنها",
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-5-5" />
        <path d="M8.5 11l1.8 1.8 3.4-3.4" />
      </>
    ),
  },
];

export const RoleSelectScene: React.FC<{ frozen?: boolean }> = ({ frozen = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clickAt = frozen ? Number.POSITIVE_INFINITY : sec(4.4);
  const zoomOut = frame >= clickAt
    ? interpolate(frame, [clickAt, clickAt + 18], [1, 1.32], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 1;

  // Static render (dimmed background behind the shipping-notice modal)
  const st = (delay: number) => (frozen ? 1 : spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 100 } }));

  // Fit the tall landing page into the 1280×800 stage
  const PAGE_SCALE = 0.86;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: COLORS.panel,
        fontFamily: FONT_STACK,
        direction: "rtl",
        overflow: "hidden",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <GoldGlowOrb x="80%" y="0%" size={480} />
      <div style={{ transform: `scale(${zoomOut})`, transformOrigin: "38% 62%" }}>
        <div style={{ width: 1280, transform: `scale(${PAGE_SCALE})`, transformOrigin: "50% 0%" }}>
          {/* ── HomeNavbar — exact layout: logo (start/right) · nav (center) · LanguageToggle (end/left) ── */}
          <div
            style={{
              height: 76,
              background: "rgba(26,24,20,0.85)",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              padding: "0 40px",
              backdropFilter: "blur(10px)",
            }}
          >
            <div style={{ flexShrink: 0, display: "flex", alignItems: "center" }}>
              <Img src={staticFile("logo.webp")} style={{ width: 68, height: 68, objectFit: "contain" }} />
            </div>
            <nav style={{ display: "flex", alignItems: "center", gap: 32 }}>
              {NAV_ITEMS.map((label, i) => (
                <span
                  key={label}
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: i === 0 ? COLORS.gold400 : "rgba(255,255,255,0.8)",
                    borderBottom: i === 0 ? `2px solid ${COLORS.gold400}` : "none",
                    paddingBottom: 4,
                    opacity: st(4 + i * 3),
                  }}
                >
                  {label}
                </span>
              ))}
            </nav>
            <div
              style={{
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 12px",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(255,255,255,0.05)",
                fontSize: 12,
                fontWeight: 700,
                color: "rgba(255,255,255,0.8)",
              }}
            >
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke={COLORS.gold} strokeWidth={2}>
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18" />
                <path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18z" />
              </svg>
              English
            </div>
          </div>

          {/* ── HomeHero ── */}
          <div style={{ position: "relative", height: 320, overflow: "hidden" }}>
            <Img
              src={staticFile("landing/hero-1024.webp")}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "70% center",
                translate: "-6.5px -22.2px",
                scale: 0.964,
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                // HomeHero: bg-gradient-to-r from-[#1A1814]/95 via-55% to-transparent — dark on the LEFT where the text sits
                background:
                  "linear-gradient(to right, rgba(26,24,20,0.95) 0%, rgba(26,24,20,0.55) 50%, rgba(26,24,20,0.1) 100%)",
              }}
            />
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, background: "linear-gradient(to top, #1A1814, transparent 55%)" }} />
            <div style={{ position: "relative", padding: "42px 40px 0", maxWidth: 780, marginRight: "auto" }}>
              <h1 style={{ fontSize: 56, lineHeight: 1.1, fontWeight: 900, color: "#fff", margin: 0, letterSpacing: "-0.01em", opacity: st(2) }}>
                إي-تشليح
              </h1>
              <p style={{ fontSize: 25, lineHeight: 1.45, fontWeight: 700, color: COLORS.gold400, margin: "14px 0 0", opacity: st(8) }}>
                منصتك الإلكترونية لطلب قطع غيار السيارات المستعملة الأصلية
              </p>
              <p style={{ fontSize: 19, lineHeight: 1.45, fontWeight: 600, color: "#fff", margin: "10px 0 0", opacity: st(12) }}>
                من الإمارات إلى بابك في السعودية
              </p>
              <p style={{ fontSize: 14.5, lineHeight: 1.5, color: "rgba(255,255,255,0.75)", margin: "8px 0 0", opacity: st(15) }}>
                من خلال تشاليح ومتاجر موثوقة ومعتمدة لدينا
              </p>
              <span
                style={{
                  display: "inline-block",
                  marginTop: 16,
                  padding: "8px 18px",
                  borderRadius: 999,
                  border: `1px solid rgba(168,139,62,0.4)`,
                  background: "rgba(168,139,62,0.1)",
                  color: COLORS.gold400,
                  fontSize: 14,
                  lineHeight: 1.4,
                  fontWeight: 700,
                  opacity: st(18),
                }}
              >
                اطلبها إلكترونيًا… ونحن نتولى الباقي.
              </span>
            </div>
          </div>

          {/* ── Overlapping content ── */}
          <div style={{ position: "relative", marginTop: -48, padding: "0 40px", zIndex: 2 }}>
            {/* HomeFeatureCards — vertical centered cards with gold circle icons */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
              {FEATURES.map((f, i) => {
                const s = st(14 + i * 4);
                return (
                  <div
                    key={f.title}
                    style={{
                      background: "rgba(26,24,20,0.8)",
                      border: "1px solid rgba(168,139,62,0.25)",
                      borderRadius: 16,
                      padding: "18px 16px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                      gap: 8,
                      boxShadow: "0 10px 24px rgba(0,0,0,0.25)",
                      backdropFilter: "blur(8px)",
                      opacity: s,
                      transform: `translateY(${interpolate(s, [0, 1], [18, 0])}px)`,
                    }}
                  >
                    <div
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: "50%",
                        border: "1px solid rgba(168,139,62,0.5)",
                        background: "rgba(168,139,62,0.1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke={COLORS.gold400} strokeWidth={1.7}>
                        {f.icon}
                      </svg>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: "#fff", lineHeight: 1.3 }}>{f.title}</div>
                    <div style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", lineHeight: 1.5 }}>{f.desc}</div>
                  </div>
                );
              })}
            </div>

            {/* Primary CTA — اطلب قطعتك الآن */}
            <div
              style={{
                marginTop: 14,
                borderRadius: 16,
                padding: "16px 22px",
                background: "linear-gradient(135deg, #D9BE6F, #A88B3E)",
                boxShadow: "0 8px 30px rgba(196, 169, 92, 0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                opacity: st(26),
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ width: 52, height: 52, borderRadius: "50%", background: "rgba(26,24,20,0.85)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke={COLORS.gold400} strokeWidth={1.8}>
                    <path d="M5 16l1.5-4.5A2 2 0 0 1 8.4 10h7.2a2 2 0 0 1 1.9 1.5L19 16" />
                    <path d="M4 16h16v3a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3z" />
                  </svg>
                </div>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: "#1A1814" }}>اطلب قطعتك الآن</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(26,24,20,0.75)" }}>
                    ابحث عن القطعة المناسبة واحصل على أفضل العروض من متاجر معتمدة
                  </div>
                </div>
              </div>
              <span style={{ fontSize: 22, color: "#1A1814" }}>←</span>
            </div>

            {/* Role buttons — 2×2 grid, desktop order */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 14 }}>
              {ROLE_BUTTONS.map((b, i) => {
                const isCustomer = b.key === "customer";
                const s = st(30 + i * 4);
                const pulse = !frozen && isCustomer && frame >= sec(2.6) ? Math.sin(frame / 7) * 0.5 + 0.5 : 0;
                return isCustomer ? (
                  frozen ? (
                    <div key={b.key} style={{ opacity: s }}>
                      <RoleButton b={b} pulse={0} />
                    </div>
                  ) : (
                    <LocalClickTarget key={b.key} frame={frame} clickAt={clickAt} fromOffset={{ x: 180, y: 120 }} style={{ opacity: s, transform: `translateY(${interpolate(s, [0, 1], [20, 0])}px)` }}>
                      <RoleButton b={b} pulse={pulse} />
                    </LocalClickTarget>
                  )
                ) : (
                  <div key={b.key} style={{ opacity: s, transform: `translateY(${interpolate(s, [0, 1], [20, 0])}px)` }}>
                    <RoleButton b={b} pulse={0} />
                  </div>
                );
              })}
            </div>

            {/* Earn banner */}
            <div
              style={{
                marginTop: 14,
                borderRadius: 16,
                border: "1px solid rgba(168,139,62,0.4)",
                background: "linear-gradient(to left, #2a2419, #1A1814)",
                padding: "12px 20px",
                display: "flex",
                alignItems: "center",
                gap: 16,
                opacity: st(44),
              }}
            >
              <Img src={staticFile("landing/crestal-160.webp")} style={{ width: 56, height: 56, objectFit: "contain", flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 18, fontWeight: 900, color: COLORS.gold400 }}>فرصة لزيادة دخلك</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)" }}>
                  انضم إلى برنامج الولاء والإحالة وابدأ بجني المكافآت من كل طلب
                </div>
              </div>
              <span
                style={{
                  borderRadius: 999,
                  background: COLORS.gold400,
                  color: "#1A1814",
                  fontSize: 12,
                  fontWeight: 700,
                  padding: "7px 16px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                اكتشف المزيد ←
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const RoleButton: React.FC<{ b: (typeof ROLE_BUTTONS)[number]; pulse: number }> = ({ b, pulse }) => (
  <div
    style={{
      width: "100%",
      minHeight: 78,
      borderRadius: 12,
      padding: "14px 20px",
      background: b.bg,
      border: `1px solid ${b.border}`,
      boxShadow: pulse > 0 ? `0 ${8 + pulse * 6}px ${28 + pulse * 16}px ${b.shadow}` : `0 4px 20px ${b.shadow}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      direction: "rtl",
      position: "relative",
      overflow: "hidden",
      boxSizing: "border-box",
    }}
  >
    {pulse > 0 ? (
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.22) 50%, transparent 65%)",
          transform: `translateX(${interpolate((pulse * 100) % 100, [0, 1], [-120, 220])}%)`,
        }}
      />
    ) : null}
    <div style={{ display: "flex", alignItems: "center", gap: 14, position: "relative", zIndex: 1 }}>
      <div style={{ width: 42, height: 42, borderRadius: "50%", background: "rgba(0,0,0,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="#fff" strokeWidth={2}>
          {b.icon}
        </svg>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 16.5, fontWeight: 700, color: "#fff", whiteSpace: "nowrap" }}>{b.title}</div>
        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)", marginTop: 2, whiteSpace: "nowrap" }}>{b.desc}</div>
      </div>
    </div>
    <span style={{ color: "rgba(255,255,255,0.8)", fontSize: 18, position: "relative", zIndex: 1 }}>←</span>
  </div>
);

const GoldGlowOrb: React.FC<{ x: string; y: string; size: number }> = ({ x, y, size }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: size,
      height: size,
      borderRadius: "50%",
      background: "rgba(168,139,62,0.08)",
      filter: "blur(110px)",
      pointerEvents: "none",
    }}
  />
);