/** Stage-local centers (1280×800) for merchant registration promo. */

export type Point = { x: number; y: number };

export const CURSOR_REST: Point = { x: 1080, y: 680 };
export const CURSOR_TIP_OFFSET = { x: -4, y: -2 } as const;

export const MERCHANT_CARD: Point = { x: 985, y: 492 };
export const REGISTER_NOW_BTN: Point = { x: 640, y: 620 };
export const NAME_FIELD: Point = { x: 640, y: 320 };
export const NEXT_BTN: Point = { x: 780, y: 620 };
export const WHATSAPP_CARD: Point = { x: 640, y: 380 };
export const VERIFY_BTN: Point = { x: 640, y: 560 };
export const GPS_PIN: Point = { x: 520, y: 400 };
export const STORE_NEXT: Point = { x: 780, y: 680 };
export const CONTRACT_CHECK: Point = { x: 560, y: 560 };
export const SUBMIT_DOCS: Point = { x: 780, y: 680 };

export const FOCUS_POINTS = {
  merchantCard: MERCHANT_CARD,
  registerNow: REGISTER_NOW_BTN,
  nameField: NAME_FIELD,
  nextBtn: NEXT_BTN,
  whatsappCard: WHATSAPP_CARD,
  verifyBtn: VERIFY_BTN,
  gpsPin: GPS_PIN,
  storeNext: STORE_NEXT,
  contractCheck: CONTRACT_CHECK,
  submitDocs: SUBMIT_DOCS,
} as const;

export type FocusName = keyof typeof FOCUS_POINTS;
