export type FocusName =
  | "recoveryCta"
  | "triageNo"
  | "claimSubmit"
  | "adminApprove"
  | "resumeField"
  | "doneSignIn";

/** Stage-local centers (1280×800) tuned to recovery layouts. */
export const FOCUS_POINTS: Record<FocusName, { x: number; y: number }> = {
  recoveryCta: { x: 640, y: 520 },
  triageNo: { x: 640, y: 430 },
  claimSubmit: { x: 640, y: 560 },
  adminApprove: { x: 980, y: 340 },
  resumeField: { x: 640, y: 400 },
  doneSignIn: { x: 640, y: 480 },
};
