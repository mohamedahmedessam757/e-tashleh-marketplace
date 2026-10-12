/** Merchant financial center rules. No database access and no new balances. */

import {
  CasePartyInput,
  casePartyAmounts,
  num,
  roundMoney,
  storeNetPosition,
  unpostedOpenObligations,
  type ObligationLineLike,
} from './accounting-reports.util';

export const MERCHANT_REPORT_IDS = ['summary', 'statement', 'transfers', 'commission', 'returns'] as const;
export type MerchantReportId = (typeof MERCHANT_REPORT_IDS)[number];

export const MERCHANT_MOVEMENT_TYPES = [
  'PAYMENT',
  'SALE',
  'ESCROW_RELEASE',
  'ESCROW_TRANSFER',
  'COMMISSION',
  'REFERRAL_PROFIT',
  'SHIPPING_FEE',
  'ADJUDICATION_FEE',
  'REFUND',
  'PENALTY',
  'FRAUD_PENALTY',
  'WITHDRAWAL',
  'MANUAL_PAYOUT',
  'OBLIGATION_SETTLEMENT',
  'WALLET_TOPUP',
] as const;

export const MERCHANT_SETTLEMENT_STATUSES = [
  'SUCCESS',
  'REFUNDED',
  'PENDING',
  'HELD',
  'RELEASED',
  'FROZEN',
  'FAILED',
  'CANCELLED',
] as const;

export const MERCHANT_TRANSFER_STATUSES = [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'TRANSFERRED',
  'REJECTED',
  'CANCELLED',
] as const;

export function assertMerchantReportId(reportId: string): MerchantReportId {
  if ((MERCHANT_REPORT_IDS as readonly string[]).includes(reportId)) return reportId as MerchantReportId;
  throw new Error('UNKNOWN_REPORT');
}

export function assertAllowList(value: string | null, allowed: readonly string[], code: string): string | null {
  if (!value) return null;
  const text = value.trim().toUpperCase();
  if (!allowed.includes(text)) throw new Error(code);
  return text;
}

export function sanitizeOrderNumber(raw: unknown): string | null {
  const cleaned = String(raw || '')
    .trim()
    .slice(0, 40)
    .replace(/[%_\\]/g, '');
  return cleaned || null;
}

export interface OfferPaymentRow {
  offerId: string | null;
  at: string | Date;
  unitPrice: unknown;
  commission: unknown;
  refundedAmount: unknown;
  totalAmount: unknown;
}

/** One SUCCESS payment per offer: the latest timestamp wins. Duplicate charges are not sales twice. */
export function pickLatestOfferPayments<T extends { offerId: string | null; at: string | Date }>(rows: T[]): T[] {
  const chosen = new Map<string, T>();
  for (const row of rows) {
    if (!row.offerId) continue;
    const prev = chosen.get(row.offerId);
    const rowAt = new Date(row.at).getTime();
    const prevAt = prev ? new Date(prev.at).getTime() : -1;
    // Strictly newer replaces. Equal timestamps keep the first row, so a createdAt-desc list matches the wallet.
    if (!prev || rowAt > prevAt) chosen.set(row.offerId, row);
  }
  return [...chosen.values()];
}

/** Merchant sales are part prices. Customer totalAmount is ignored on purpose. */
export function sumPickedMerchantSales(rows: Array<Pick<OfferPaymentRow, 'unitPrice' | 'commission' | 'refundedAmount' | 'totalAmount'>>): {
  sales: number;
  commission: number;
  refundsInside: number;
} {
  let sales = 0;
  let commission = 0;
  let refundsInside = 0;
  for (const row of rows) {
    sales += num(row.unitPrice);
    commission += num(row.commission);
    refundsInside += num(row.refundedAmount);
  }
  return {
    sales: roundMoney(sales),
    commission: roundMoney(commission),
    refundsInside: roundMoney(refundsInside),
  };
}

export function merchantFeesTotal(rows: CasePartyInput[]): number {
  return roundMoney(rows.reduce((sum, row) => sum + casePartyAmounts(row).merchantDeducted, 0));
}

/** Platform commission plus merchant-borne case fees. Refund amounts are not included. */
export function merchantChargesTotal(commission: number, otherFees: number): number {
  return roundMoney(num(commission) + num(otherFees));
}

/** Gateway fee the merchant bears, without the separate refund-processing fee. */
export function merchantGatewayFeeOnly(row: CasePartyInput): number {
  return row.feeBearer === 'MERCHANT' ? roundMoney(num(row.gatewayFeeAmount)) : 0;
}

export function merchantNetPosition(available: number, lines: ObligationLineLike[]): number {
  return storeNetPosition(available, unpostedOpenObligations(lines));
}
