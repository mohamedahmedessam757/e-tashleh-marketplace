/**
 * Stage-local centers (1280×800) for camera focus + cursor clicks.
 * AppShell fills the stage: header 72, body pad 28×36 (= panel inset).
 * Clickable buttons use matching explicit sizes in scene JSX so centers stay exact.
 * Cursor tip offset (−4, −2) applied in resolveClickCursor (HTML clickElement).
 */

export type Point = { x: number; y: number };

const HEADER = 72;
const PAD_X = 36;
const PAD_Y = 28;
const PANEL_L = PAD_X;
const PANEL_T = HEADER + PAD_Y;
const PANEL_W = 1280 - PAD_X * 2;

/** Explicit size for wizard Confirm button (must match GoldButton style in WizardScene) */
export const NEXT_BTN_SIZE = { w: 248, h: 44 } as const;
/** Explicit size for Accept Offer (middle card) */
export const ACCEPT_SIZE = { h: 38 } as const;
/** Explicit size for Pay Now */
export const PAY_BTN_SIZE = { h: 48 } as const;

/**
 * Wizard vertical stack (must stay in sync with WizardScene / PageTitle):
 * title 34+6 + sub 18+28 = 86; stepper 44+28 pad +28 mb = 100
 * card: pad 28 + h3 28 + hint 35 + form 155 + foot(24+20+44)
 */
const WIZARD_TITLE = 86;
const WIZARD_STEPPER = 100;
const WIZARD_CARD_TOP = PANEL_T + WIZARD_TITLE + WIZARD_STEPPER;
const WIZARD_BEFORE_FOOT =
  28 /* card pad */ + 28 /* h3 */ + 35 /* hint */ + 155 /* form */;
const WIZARD_FOOT_TOP = WIZARD_CARD_TOP + WIZARD_BEFORE_FOOT + 24 + 20;

/** Confirm & Submit — right-aligned in card (pad 32) */
export const NEXT_BTN: Point = {
  x: PANEL_L + PANEL_W - 32 - NEXT_BTN_SIZE.w / 2,
  y: WIZARD_FOOT_TOP + NEXT_BTN_SIZE.h / 2,
};

/** Collecting countdown digits (#cdVal) */
export const CD_VAL: Point = { x: 640, y: 530 };

/** Middle offer card (#of2) — camera tracks the card */
export const OF2_CARD: Point = { x: 640, y: 360 };

/**
 * Offers grid: head≈80 + sel timer≈52 → gridTop
 * Middle col, Accept is flex:1 beside Chat (~52px) with gap 8, card pad 16
 */
const OFFERS_GRID_TOP = PANEL_T + 80 + 52;
const COL_W = (PANEL_W - 24) / 3;
const OF2_L = PANEL_L + COL_W + 12;
const CHAT_W = 52;
const ACCEPT_L = OF2_L + 16 + CHAT_W + 8;
const ACCEPT_R = OF2_L + COL_W - 16;
/** Content above accept row inside card */
const OFFER_ABOVE_ACCEPT = 16 + 62 + 53 + 66;

export const ACCEPT_BEST: Point = {
  x: (ACCEPT_L + ACCEPT_R) / 2,
  y: OFFERS_GRID_TOP + OFFER_ABOVE_ACCEPT + ACCEPT_SIZE.h / 2,
};

/** Pay Now — full width of right column content */
const PAY_TITLE = 84;
const PAY_GRID_TOP = PANEL_T + PAY_TITLE;
const COL1 = ((PANEL_W - 16) * 1.1) / 2;
const COL2 = ((PANEL_W - 16) * 0.9) / 2;
const PAY_RIGHT_L = PANEL_L + COL1 + 16;
const PAY_ABOVE =
  22 /* pad */ + 28 /* h4 */ + 144 /* slots */ + 28 /* escrow margins */ + 46; /* escrow */

export const PAY_BTN: Point = {
  x: PAY_RIGHT_L + COL2 / 2,
  y: PAY_GRID_TOP + PAY_ABOVE + PAY_BTN_SIZE.h / 2,
};

/** Zigzag journey panel (#journeyA) */
export const JOURNEY_A: Point = { x: 640, y: 301 };

/** Live 2.5D map (#map3d) */
export const MAP_3D: Point = { x: 640, y: 420 };

/** HTML hideCursor resting position */
export const CURSOR_REST: Point = { x: 1100, y: 700 };

export const FOCUS_POINTS = {
  nextBtn: NEXT_BTN,
  cdVal: CD_VAL,
  of2: OF2_CARD,
  payBtn: PAY_BTN,
  journeyA: JOURNEY_A,
  map3d: MAP_3D,
} as const;

export type FocusName = keyof typeof FOCUS_POINTS;

/** HTML clickElement: tip offset from element center */
export const CURSOR_TIP_OFFSET = { x: -4, y: -2 } as const;
