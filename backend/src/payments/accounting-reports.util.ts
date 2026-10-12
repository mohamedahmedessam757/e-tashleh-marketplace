/** Pure accounting rules for the admin statements tab. No database access. */

export const ACCOUNTING_REPORT_IDS = [
  'sales',
  'stores',
  'store-statement',
  'commission',
  'stripe-fees',
  'shipping',
  'loyalty-referrals',
  'platform-profit',
  'returns-warranty',
] as const;

export type AccountingReportId = (typeof ACCOUNTING_REPORT_IDS)[number];

export const SCREEN_PAGE_SIZE = 50;
export const EXPORT_ROW_CAP = 5000;
export const MAX_PERIOD_MS = 366 * 24 * 60 * 60 * 1000;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function num(value: unknown): number {
  if (value == null) return 0;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function assertReportId(reportId: string): AccountingReportId {
  if ((ACCOUNTING_REPORT_IDS as readonly string[]).includes(reportId)) {
    return reportId as AccountingReportId;
  }
  throw new Error('UNKNOWN_REPORT');
}

export function assertStoreId(storeId: string | null | undefined, required = false): string | null {
  const value = String(storeId || '').trim();
  if (!value) {
    if (required) throw new Error('STORE_REQUIRED');
    return null;
  }
  if (!UUID_RE.test(value)) throw new Error('STORE_INVALID');
  return value;
}

export function assertPeriodWithinLimit(start: Date | null, end: Date | null): void {
  if (!start || !end) return;
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new Error('PERIOD_INVALID');
  if (end.getTime() < start.getTime()) throw new Error('PERIOD_ORDER');
  if (end.getTime() - start.getTime() > MAX_PERIOD_MS) throw new Error('PERIOD_TOO_LONG');
}

export function clampPage(
  page: unknown,
  isExport: boolean,
): { page: number; pageSize: number } {
  if (isExport) return { page: 1, pageSize: EXPORT_ROW_CAP };
  const p = Math.max(1, Math.floor(num(page) || 1));
  return { page: p, pageSize: SCREEN_PAGE_SIZE };
}

export function sanitizeCarrier(raw: unknown): { mode: 'any' | 'named' | 'unspecified'; value: string | null } {
  const text = String(raw || '').trim().slice(0, 80);
  if (!text) return { mode: 'any', value: null };
  if (text === '__unspecified__') return { mode: 'unspecified', value: null };
  const cleaned = text.replace(/[%_\\]/g, '');
  if (!cleaned) return { mode: 'any', value: null };
  return { mode: 'named', value: cleaned };
}

/** Gross customer charge minus refunds that are still inside that gross. */
export function netSales(grossSales: number, refundsInsideGross: number): number {
  return roundMoney(num(grossSales) - num(refundsInsideGross));
}

/** Stored commission minus commission on sales that were partially refunded. */
export function netStoredCommission(storedCommission: number, commissionRefundsInSales: number): number {
  return roundMoney(num(storedCommission) - num(commissionRefundsInSales));
}

export interface OverviewPositionInput {
  storedCommission: number;
  loyaltyPaid: number;
  referralPaid: number;
  gatewayFees: number;
  shippingOnSales: number;
  merchantFeeIncome: number;
  carrierCollected: number;
  loyaltyReversed: number;
  /** Signed platform reconciliation. Omitted means zero, so older callers stay unchanged. */
  manualPlatformAdjustment?: number;
}

/**
 * Same figure as the overview card "صافي ربح المنصة".
 * Part price is not an input. Gateway fees are subtracted once.
 */
export function overviewNetPlatformPosition(input: OverviewPositionInput): number {
  return roundMoney(
    num(input.storedCommission) -
      num(input.loyaltyPaid) -
      num(input.referralPaid) -
      num(input.gatewayFees) +
      num(input.shippingOnSales) +
      num(input.merchantFeeIncome) +
      num(input.carrierCollected) +
      num(input.loyaltyReversed) +
      num(input.manualPlatformAdjustment),
  );
}

/** Same letters and spaces the admin account stores, without changing case. */
export function normalizeSignerName(value: string | null | undefined): string {
  return String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** True only when both names are non-empty and equal after space cleanup. */
export function signerNamesMatch(accountName: string | null | undefined, signerName: string | null | undefined): boolean {
  const account = normalizeSignerName(accountName);
  return account.length > 0 && account === normalizeSignerName(signerName);
}

/** Two decimal places inside the allowed range. Anything else is rejected. */
export function reconciliationCents(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const cents = Math.round((value + Number.EPSILON) * 100);
  const rounded = cents / 100;
  if (Math.abs(value - rounded) > 1e-6) return null;
  if (rounded < 0.01 || rounded > 1_000_000) return null;
  return rounded;
}

/** Credit minus debit. Any other type is left out by the caller. */
export function signedReconciliationTotal(credits: number, debits: number): number {
  const credit = Number(credits);
  const debit = Number(debits);
  if (!Number.isFinite(credit) || !Number.isFinite(debit)) return 0;
  return roundMoney(credit - debit);
}

/** Only a real boolean true moves platform profit. Missing and string values do not. */
export function metadataAffectsPlatformProfit(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return false;
  return (metadata as Record<string, unknown>).affectsPlatformProfit === true;
}

/**
 * Rows that stay on the display-only line.
 * A missing flag, a false flag, and a string "true" stay visible.
 * A JSON boolean true is the only value removed from that line.
 */
export const FLAGGED_ADJUSTMENT_SQL =
  `(COALESCE(metadata, '{}'::jsonb) @> '{"affectsPlatformProfit": true}'::jsonb)`;

export const UNFLAGGED_ADJUSTMENT_SQL =
  `NOT ${FLAGGED_ADJUSTMENT_SQL}`;

export function reconciliationIntentMatches(
  existing: { type: string; amount: unknown; reason: string | null; metadata: unknown },
  next: { type: string; amount: number; reason: string; notes: string; signerName: string },
): boolean {
  const meta = existing.metadata && typeof existing.metadata === 'object' && !Array.isArray(existing.metadata)
    ? existing.metadata as Record<string, unknown>
    : {};
  const notes = typeof meta.notes === 'string' ? meta.notes : '';
  const signer = typeof meta.signerName === 'string' ? meta.signerName : '';
  return existing.type === next.type
    && roundMoney(num(existing.amount)) === next.amount
    && String(existing.reason || '').trim() === next.reason.trim()
    && notes.trim() === next.notes.trim()
    && normalizeSignerName(signer) === normalizeSignerName(next.signerName);
}

/** Same figure as the overview card "صافي إيرادات المنصة". Shipping is not included. The signed reconciliation is. */
export function overviewNetPlatformRevenue(input: {
  storedCommission: number;
  loyaltyPaid: number;
  referralPaid: number;
  commissionRefundsInSales: number;
  gatewayFees: number;
  /** Signed platform reconciliation. Omitted means zero. */
  manualPlatformAdjustment?: number;
}): number {
  return roundMoney(
    num(input.storedCommission) -
      num(input.loyaltyPaid) -
      num(input.referralPaid) -
      num(input.commissionRefundsInSales) -
      num(input.gatewayFees) +
      num(input.manualPlatformAdjustment),
  );
}

/** Same figure as the overview card "الربح الصافي الحقيقي". The signed reconciliation is included. */
export function overviewNetCommission(input: {
  storedCommission: number;
  loyaltyPaid: number;
  referralPaid: number;
  gatewayFees: number;
  /** Signed platform reconciliation. Omitted means zero. */
  manualPlatformAdjustment?: number;
}): number {
  return roundMoney(
    num(input.storedCommission) -
      num(input.loyaltyPaid) -
      num(input.referralPaid) -
      num(input.gatewayFees) +
      num(input.manualPlatformAdjustment),
  );
}

/** Stripe statement shows the stored gateway fee only. Refund-processing percent stays out. */
export function stripeStatementGatewayFee(gatewayFees: number, refundProcessingFees: number): number {
  void refundProcessingFees;
  return roundMoney(num(gatewayFees));
}

export function distinctCount(ids: Array<string | null | undefined>): number {
  const set = new Set<string>();
  for (const id of ids) {
    if (id) set.add(id);
  }
  return set.size;
}

export interface ObligationLineLike {
  status: string;
  amount: number;
  postedToBalance?: boolean;
}

/** Open debts already posted to the wallet must not be subtracted from balance again. */
export function unpostedOpenObligations(lines: ObligationLineLike[]): number {
  return roundMoney(
    lines
      .filter((line) => line.status === 'OPEN' && line.postedToBalance !== true)
      .reduce((sum, line) => sum + num(line.amount), 0),
  );
}

export function storeNetPosition(availableBalance: number, unpostedOpen: number): number {
  return roundMoney(num(availableBalance) - num(unpostedOpen));
}

export function shippingClassLabels(code: string | null | undefined): { ar: string; en: string } {
  switch (String(code || '').toLowerCase()) {
    case 'engine':
      return { ar: 'مكينة', en: 'Engine' };
    case 'gearbox':
      return { ar: 'قير', en: 'Transmission' };
    case 'standard':
      return { ar: 'قياسي', en: 'Standard' };
    default:
      return { ar: 'غير محدد', en: 'Unspecified' };
  }
}

export function carrierLabel(name: string | null | undefined): { ar: string; en: string } {
  const text = String(name || '').trim();
  if (!text) return { ar: 'غير محدد', en: 'Unspecified' };
  return { ar: text, en: text };
}

export interface CasePartyInput {
  gatewayFeeAmount: number;
  refundFeeAmount: number;
  shippingRoundtrip: number;
  feeBearer: string | null;
  shippingPayee: string | null;
  adjudicationFeeAmount: number;
  adjudicationFeePayee: string | null;
  adjudicationFeePaymentStatus: string | null;
  shippingPaymentStatus: string | null;
}

const OPEN_SHIPPING_STATUSES = new Set(['PENDING', 'INSUFFICIENT_FUNDS', 'WITHHELD_PENDING']);

export function casePartyAmounts(row: CasePartyInput): {
  merchantDeducted: number;
  merchantRemaining: number;
  platformBorne: number;
} {
  const fees = num(row.gatewayFeeAmount) + num(row.refundFeeAmount);
  const ship = num(row.shippingRoundtrip);
  const merchantDeducted =
    (row.feeBearer === 'MERCHANT' ? fees : 0) + (row.shippingPayee === 'MERCHANT' ? ship : 0);
  const platformBorne =
    (row.feeBearer === 'PLATFORM' ? fees : 0) + (row.shippingPayee === 'PLATFORM' ? ship : 0);
  const feeRemaining =
    row.adjudicationFeePayee === 'MERCHANT' && row.adjudicationFeePaymentStatus === 'PENDING'
      ? num(row.adjudicationFeeAmount)
      : 0;
  const shipRemaining =
    row.shippingPayee === 'MERCHANT' && OPEN_SHIPPING_STATUSES.has(String(row.shippingPaymentStatus || ''))
      ? ship
      : 0;
  return {
    merchantDeducted: roundMoney(merchantDeducted),
    merchantRemaining: roundMoney(feeRemaining + shipRemaining),
    platformBorne: roundMoney(platformBorne),
  };
}

/** Platform return cost used by the profit statement: fees and shipping the platform itself bears. */
export function platformBorneCaseCost(row: CasePartyInput): number {
  return casePartyAmounts(row).platformBorne;
}
