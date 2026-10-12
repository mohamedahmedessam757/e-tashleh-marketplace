import React from "react";
import { useCurrentFrame } from "remotion";
import { AuthShell } from "../components/AuthShell";
import { FormField, PhoneRow } from "../components/FormField";
import { MerchantProgress } from "../components/MerchantProgress";
import { GoldButton, LocalClickTarget } from "../components/Shared";
import { FONT_STACK, sec } from "../timeline";

const NAME = "محمد أحمد";
const EMAIL = "store@email.com";
const PHONE = "512345678";

const formatPhone = (raw: string) => {
  let f = "";
  if (raw.length > 0) f += raw[0];
  if (raw.length > 1) f += " " + raw.slice(1, 3);
  if (raw.length > 3) f += " " + raw.slice(3, 5);
  if (raw.length > 5) f += " " + raw.slice(5, 7);
  if (raw.length > 7) f += " " + raw.slice(7, 9);
  return f;
};

/** Slower typing — frames per character. */
const typed = (full: string, startSec: number, frame: number, rate = 5.5) => {
  const chars = Math.floor(Math.max(0, frame - sec(startSec)) / rate);
  return full.slice(0, Math.min(full.length, chars));
};

/** VendorRegister step 1 — slower readable typing across ~7.8s. */
export const AccountStepScene: React.FC = () => {
  const frame = useCurrentFrame();
  const clickAt = sec(6.6);
  const nameVal = typed(NAME, 0.55, frame, 5.8);
  const phoneRaw = typed(PHONE, 2.2, frame, 5.2);
  const emailVal = typed(EMAIL, 4.2, frame, 4.6);

  return (
    <AuthShell enterFrom="none" wide width={640}>
      <div style={{ fontFamily: FONT_STACK, direction: "rtl" }}>
        <MerchantProgress activeStep={0} />
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: "#fff", margin: 0 }}>سجل كتاجر</h2>
          <p
            style={{
              fontSize: 12,
              color: "rgba(255,255,255,0.55)",
              marginTop: 8,
              lineHeight: 1.55,
              maxWidth: 480,
              marginInline: "auto",
            }}
          >
            انضم الآن إلى شبكتنا المتخصصة في بيع قطع غيار السيارات المستعملة، وابدأ في الوصول إلى آلاف العملاء في جميع أنحاء الخليج.
          </p>
        </div>

        <FormField
          label="الاسم"
          placeholder="مثال: محمد أحمد"
          value={nameVal}
          icon="user"
          focused={frame >= sec(0.55) && frame < sec(2.2)}
        />

        <div style={{ marginBottom: 4 }}>
          <div style={{ fontSize: 12, color: "#E8D8A8", marginBottom: 6, textAlign: "right", fontWeight: 500 }}>
            الجوال
          </div>
          <PhoneRow phoneFormatted={formatPhone(phoneRaw)} focused={frame >= sec(2.2) && frame < sec(4.2)} />
        </div>

        <FormField
          label="البريد"
          placeholder="merchant@example.com"
          value={emailVal}
          icon="mail"
          focused={frame >= sec(4.2) && frame < sec(6.3)}
          ltr
        />

        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
          <div style={{ flex: 1 }} />
          <LocalClickTarget frame={frame} clickAt={clickAt} fromOffset={{ x: 80, y: 60 }} style={{ flex: 1 }}>
            <GoldButton
              label="التالي"
              fullWidth
              ready={emailVal.length >= 8}
              hit={frame >= clickAt && frame < clickAt + 5}
            />
          </LocalClickTarget>
        </div>
      </div>
    </AuthShell>
  );
};
