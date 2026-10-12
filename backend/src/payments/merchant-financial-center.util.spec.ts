import { assertPeriodWithinLimit, casePartyAmounts } from './accounting-reports.util';
import {
  assertAllowList,
  assertMerchantReportId,
  MERCHANT_MOVEMENT_TYPES,
  merchantChargesTotal,
  merchantFeesTotal,
  merchantGatewayFeeOnly,
  merchantNetPosition,
  pickLatestOfferPayments,
  sanitizeOrderNumber,
  sumPickedMerchantSales,
} from './merchant-financial-center.util';

describe('merchant financial center formulas', () => {
  it('counts part price once per offer and ignores the customer total', () => {
    const picked = pickLatestOfferPayments([
      { offerId: 'a', at: '2026-01-01T00:00:00.000Z', unitPrice: 80, commission: 20, refundedAmount: 0, totalAmount: 150 },
      { offerId: 'a', at: '2026-02-01T00:00:00.000Z', unitPrice: 100, commission: 25, refundedAmount: 10, totalAmount: 5000 },
      { offerId: 'b', at: '2026-01-15T00:00:00.000Z', unitPrice: 40, commission: 10, refundedAmount: 0, totalAmount: 70 },
    ]);
    const totals = sumPickedMerchantSales(picked);
    expect(picked).toHaveLength(2);
    expect(totals.sales).toBe(140);
    expect(totals.commission).toBe(35);
    expect(totals.refundsInside).toBe(10);
    expect(totals.sales).not.toBe(5000 + 70);
  });

  it('does not subtract a posted obligation from available balance twice', () => {
    const net = merchantNetPosition(500, [
      { status: 'OPEN', amount: 100, postedToBalance: true },
      { status: 'OPEN', amount: 40, postedToBalance: false },
    ]);
    expect(net).toBe(460);
    expect(net).not.toBe(360);
  });

  it('keeps the refund fee out of the gateway-only line', () => {
    const row = {
      gatewayFeeAmount: 3.78,
      refundFeeAmount: 1.62,
      shippingRoundtrip: 10,
      feeBearer: 'MERCHANT',
      shippingPayee: 'MERCHANT',
      adjudicationFeeAmount: 0,
      adjudicationFeePayee: null,
      adjudicationFeePaymentStatus: null,
      shippingPaymentStatus: null,
    };
    expect(merchantGatewayFeeOnly(row)).toBe(3.78);
    expect(casePartyAmounts(row).merchantDeducted).toBe(15.4);
    expect(merchantFeesTotal([row])).toBe(15.4);
    expect(merchantGatewayFeeOnly(row)).not.toBe(3.78 + 1.62);
  });

  it('keeps the first payment when two charges share the same timestamp', () => {
    const picked = pickLatestOfferPayments([
      { offerId: 'a', at: '2026-02-01T00:00:00.000Z', unitPrice: 80 },
      { offerId: 'a', at: '2026-02-01T00:00:00.000Z', unitPrice: 100 },
    ]);
    expect(sumPickedMerchantSales(picked.map((row) => ({ ...row, commission: 0, refundedAmount: 0, totalAmount: 999 })))).toMatchObject({
      sales: 80,
    });
  });

  it('adds commission and merchant fees without folding refunds into that total', () => {
    const row = {
      gatewayFeeAmount: 3.78,
      refundFeeAmount: 1.62,
      shippingRoundtrip: 10,
      feeBearer: 'MERCHANT',
      shippingPayee: 'MERCHANT',
      adjudicationFeeAmount: 0,
      adjudicationFeePayee: null,
      adjudicationFeePaymentStatus: null,
      shippingPaymentStatus: null,
    };
    const charges = merchantChargesTotal(25, merchantFeesTotal([row]));
    expect(charges).toBe(40.4);
    expect(charges).not.toBe(40.4 + 10);
  });

  it('rejects an unknown report, a period over 366 days, and wildcard characters in an order number', () => {
    expect(() => assertMerchantReportId('admin')).toThrow('UNKNOWN_REPORT');
    expect(assertMerchantReportId('summary')).toBe('summary');
    expect(() => assertAllowList('drop', MERCHANT_MOVEMENT_TYPES, 'MOVEMENT_INVALID')).toThrow('MOVEMENT_INVALID');
    expect(assertAllowList('withdrawal', MERCHANT_MOVEMENT_TYPES, 'MOVEMENT_INVALID')).toBe('WITHDRAWAL');
    expect(sanitizeOrderNumber('%_\\\\ORD-1')).toBe('ORD-1');
    expect(() => assertPeriodWithinLimit(new Date('2024-01-01T00:00:00.000Z'), new Date('2026-01-02T00:00:00.000Z'))).toThrow('PERIOD_TOO_LONG');
  });
});
