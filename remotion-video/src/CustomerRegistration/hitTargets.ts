/** Stage-local centers (1280×800) tuned to rebuilt accurate UI layouts. */

export type Point = { x: number; y: number };

export const CURSOR_REST: Point = { x: 1080, y: 680 };
export const CURSOR_TIP_OFFSET = { x: -4, y: -2 } as const;

/** Role selection — customer button (طلبات القطع للعملاء) — bottom-left cell of the 2×2 grid */
export const CUSTOMER_CARD: Point = { x: 295, y: 571 };

/** HowWeWork — "انتقل للطلب الآن" gold button */
export const ORDER_NOW_BTN: Point = { x: 734, y: 623 };

/** Shipping notice — "فهمت، متابعة" confirm button */
export const SHIPPING_CONFIRM: Point = { x: 640, y: 657 };

/** Login — سجّل الآن pill near bottom of auth card */
export const REGISTER_NOW_BTN: Point = { x: 640, y: 655 };

/** Register form */
export const NAME_FIELD: Point = { x: 640, y: 300 };
export const EMAIL_FIELD: Point = { x: 640, y: 370 };
export const PHONE_FIELD: Point = { x: 640, y: 450 };
export const TERMS_CHECK: Point = { x: 560, y: 530 };
export const SUBMIT_BTN: Point = { x: 640, y: 600 };

/** OTP method — WhatsApp card */
export const WHATSAPP_CARD: Point = { x: 640, y: 400 };

/** OTP verify */
export const OTP_DIGITS: Point = { x: 640, y: 360 };
export const VERIFY_BTN: Point = { x: 640, y: 500 };

export const FOCUS_POINTS = {
  customerCard: CUSTOMER_CARD,
  shippingConfirm: SHIPPING_CONFIRM,
  orderNow: ORDER_NOW_BTN,
  registerNow: REGISTER_NOW_BTN,
  nameField: NAME_FIELD,
  emailField: EMAIL_FIELD,
  phoneField: PHONE_FIELD,
  termsCheck: TERMS_CHECK,
  submitBtn: SUBMIT_BTN,
  whatsappCard: WHATSAPP_CARD,
  otpDigits: OTP_DIGITS,
  verifyBtn: VERIFY_BTN,
} as const;

export type FocusName = keyof typeof FOCUS_POINTS;
