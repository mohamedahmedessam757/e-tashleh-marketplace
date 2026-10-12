import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { ContractPaperOverlay } from "../components/ContractPaperOverlay";
import { IconCheckCircle } from "../components/PlatformIcons";
import { MerchantProgress } from "../components/MerchantProgress";
import { GoldButton, LocalClickTarget } from "../components/Shared";
import { COLORS, FONT_STACK, STAGE_HEIGHT, STAGE_WIDTH, sec } from "../timeline";

type FieldSeed = {
  id: string;
  label: string;
  value: string;
  locked?: boolean;
  span?: boolean;
  section: "sp" | "sig";
};

type FieldDef = FieldSeed & {
  start: number;
  rate: number;
  end: number;
};

const SEEDS: FieldSeed[] = [
  { id: "co", label: "إسم الشركة / المؤسسة", value: "مؤسسة النور للسيارات", section: "sp" },
  { id: "mgr", label: "إسم المدير المفوض", value: "محمد أحمد", section: "sp" },
  { id: "cr", label: "رقم السجل التجاري", value: "1010123456", section: "sp" },
  { id: "lic", label: "رقم الرخصة التجارية", value: "CR-77821", section: "sp" },
  { id: "exp", label: "تاريخ إنتهاء الرخصة", value: "2027-12-31", section: "sp" },
  { id: "emi", label: "الإمارة / المنطقة", value: "الرياض", section: "sp" },
  { id: "cty", label: "الدولة", value: "المملكة العربية السعودية", section: "sp", span: true },
  { id: "sign", label: "الإسم المعتمد للتوقيع", value: "محمد أحمد", section: "sig" },
  { id: "em", label: "البريد الإلكتروني", value: "store@email.com", section: "sig", locked: true },
  { id: "ph", label: "رقم الجوال", value: "+966512345678", section: "sig", locked: true },
  { id: "dt", label: "تاريخ التوقيع", value: "٩/٩/٢٠٢٦", section: "sig", locked: true },
  { id: "addr", label: "العنوان / مقر الشركة", value: "الرياض، حي العليا", section: "sig", span: true },
];

/** One field at a time — next field starts only after previous typing ends. */
const CHAR_RATE = 2.9;
const GAP = 4;
const TYPING_START = sec(0.5);

const buildFields = (): FieldDef[] => {
  let cursor = TYPING_START;
  return SEEDS.map((seed) => {
    const start = cursor;
    const end = start + seed.value.length * CHAR_RATE + 6;
    cursor = end + GAP;
    return { ...seed, start, rate: CHAR_RATE, end };
  });
};

const typedValue = (f: FieldDef, frame: number) => {
  if (frame < f.start) return "";
  if (frame >= f.end) return f.value;
  const chars = Math.floor((frame - f.start) / f.rate);
  return f.value.slice(0, Math.min(f.value.length, chars));
};

/**
 * Contract: strictly sequential typing (never two fields at once),
 * paper opens only after the last field finishes.
 */
export const ContractScene: React.FC = () => {
  const frame = useCurrentFrame();
  const FIELDS = useMemo(() => buildFields(), []);
  const typingDoneAt = FIELDS[FIELDS.length - 1].end + 10;

  const paperFrom = typingDoneAt + 8;
  const paperUntil = paperFrom + sec(1.6);
  const checked = frame >= paperUntil + 12;
  const clickAt = paperUntil + sec(1.2);

  const active = FIELDS.find((f) => frame >= f.start && frame < f.end) ?? null;

  const scrollY = interpolate(
    frame,
    [
      0,
      FIELDS[2]?.start ?? sec(3),
      FIELDS[5]?.start ?? sec(7),
      FIELDS[8]?.start ?? sec(12),
      typingDoneAt,
      paperUntil + 8,
      clickAt,
    ],
    [0, 40, 120, 200, 280, 330, 345],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const formDim = interpolate(frame, [paperFrom, paperFrom + 8, paperUntil, paperUntil + 10], [1, 0.4, 0.4, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const exitT = interpolate(frame, [clickAt + 8, clickAt + sec(0.9)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const spFields = FIELDS.filter((f) => f.section === "sp");
  const sigFields = FIELDS.filter((f) => f.section === "sig");

  return (
    <AbsoluteFill
      style={{
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        transform: `scale(${interpolate(exitT, [0, 1], [1, 0.97])})`,
        opacity: interpolate(exitT, [0, 1], [1, 0.6]),
      }}
    >
      <AuthShell enterFrom="none" wide width={720}>
        <div style={{ fontFamily: FONT_STACK, direction: "rtl", opacity: formDim }}>
          <MerchantProgress activeStep={3} />
          <div style={{ textAlign: "center", marginBottom: 8 }}>
            <h2 style={{ fontSize: 17, fontWeight: 700, color: "#fff", margin: 0 }}>عقد الشراكة</h2>
          </div>

          <div style={{ height: 480, overflow: "hidden", position: "relative", borderRadius: 14 }}>
            <div style={{ transform: `translateY(${-scrollY}px)`, willChange: "transform" }}>
              <div
                style={{
                  background: "rgba(255,255,255,0.05)",
                  borderRadius: 16,
                  border: "1px solid rgba(255,255,255,0.1)",
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <h4
                  style={{
                    margin: "0 0 10px",
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#fff",
                    borderBottom: "1px solid rgba(255,255,255,0.1)",
                    paddingBottom: 7,
                  }}
                >
                  بيانات الطرف الثاني (التاجر)
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                  {spFields.map((f) => (
                    <MiniField
                      key={f.id}
                      label={f.label}
                      value={typedValue(f, frame)}
                      focused={active?.id === f.id}
                      locked={f.locked}
                      span={f.span}
                    />
                  ))}
                </div>

                <h4
                  style={{
                    margin: "14px 0 10px",
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#fff",
                    borderBottom: "1px solid rgba(255,255,255,0.1)",
                    paddingBottom: 7,
                  }}
                >
                  بيانات التوقيع
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                  {sigFields.map((f) => (
                    <MiniField
                      key={f.id}
                      label={f.label}
                      value={typedValue(f, frame)}
                      focused={active?.id === f.id}
                      locked={f.locked}
                      span={f.span}
                    />
                  ))}
                </div>
              </div>

              <div
                style={{
                  borderRadius: 14,
                  background: "rgba(255,255,255,0.05)",
                  border: `1px solid ${frame >= paperFrom - 6 ? "rgba(196,169,92,0.45)" : "rgba(255,255,255,0.1)"}`,
                  padding: "10px 14px",
                  marginBottom: 10,
                  opacity: frame >= typingDoneAt ? 1 : 0.45,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>عقد الشراكة مع ELLIPP FZ LLC</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginTop: 4 }}>
                  {frame >= typingDoneAt ? "اضغط لعرض نص العقد الكامل…" : "أكمل البيانات أولاً…"}
                </div>
              </div>

              {frame >= paperUntil ? (
                <>
                  <LocalClickTarget
                    frame={frame}
                    clickAt={paperUntil + 10}
                    fromOffset={{ x: 70, y: 40 }}
                    style={{ width: "100%" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: 14,
                        borderRadius: 12,
                        border: `1px solid ${checked ? "rgba(168,139,62,0.5)" : "rgba(255,255,255,0.1)"}`,
                        background: checked ? "rgba(168,139,62,0.1)" : "rgba(255,255,255,0.05)",
                        boxShadow: checked ? "0 0 15px rgba(168,139,62,0.1)" : "none",
                        marginBottom: 10,
                      }}
                    >
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 6,
                          border: `1px solid ${checked ? COLORS.gold : "rgba(255,255,255,0.3)"}`,
                          background: checked ? COLORS.gold : "transparent",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {checked ? <IconCheckCircle size={14} color="#fff" /> : null}
                      </div>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>أوافق على العقد والشروط</div>
                        <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>
                          بالموافقة تقر بصحة بياناتك وقابليتها للمراجعة
                        </div>
                      </div>
                    </div>
                  </LocalClickTarget>

                  <div style={{ display: "flex", gap: 10, paddingBottom: 8 }}>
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
                    <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 80, y: 50 }} style={{ flex: 1 }}>
                      <GoldButton
                        label="التالي"
                        fullWidth
                        ready={checked}
                        hit={frame >= clickAt && frame < clickAt + 5}
                      />
                    </LocalClickTarget>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {active ? (
            <div style={{ marginTop: 8, fontSize: 11, color: COLORS.gold400, textAlign: "center", opacity: 0.9 }}>
              جاري تعبئة: {active.label}
            </div>
          ) : null}
        </div>
      </AuthShell>

      {/* Paper only after every field finished */}
      <ContractPaperOverlay visibleFrom={paperFrom} visibleUntil={paperUntil} />
    </AbsoluteFill>
  );
};

const MiniField: React.FC<{
  label: string;
  value: string;
  locked?: boolean;
  span?: boolean;
  focused?: boolean;
}> = ({ label, value, locked, span, focused }) => {
  const frame = useCurrentFrame();
  const caret = focused && frame % 26 < 15;

  return (
    <div style={{ gridColumn: span ? "1 / -1" : undefined }}>
      <div style={{ fontSize: 11, color: "#E8D8A8", marginBottom: 4, fontWeight: 500 }}>{label}</div>
      <div
        style={{
          background: locked ? "rgba(255,255,255,0.03)" : focused ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.05)",
          border: `1px solid ${focused ? COLORS.gold400 : "rgba(255,255,255,0.1)"}`,
          boxShadow: focused ? `0 0 0 2px rgba(168,139,62,0.22), 0 0 16px ${COLORS.goldGlow}` : "none",
          borderRadius: 12,
          padding: "9px 12px",
          fontSize: 13,
          color: locked ? "rgba(255,255,255,0.5)" : value ? "#fff" : "rgba(255,255,255,0.2)",
          minHeight: 40,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap: 4,
        }}
      >
        <span style={{ flex: 1 }}>{value || (focused ? "" : "—")}</span>
        {focused ? (
          <span style={{ width: 2, height: 16, background: COLORS.gold400, opacity: caret ? 1 : 0, flexShrink: 0 }} />
        ) : null}
      </div>
    </div>
  );
};
