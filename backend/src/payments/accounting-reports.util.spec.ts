import {
  assertPeriodWithinLimit,
  assertStoreId,
  casePartyAmounts,
  distinctCount,
  netSales,
  netStoredCommission,
  platformNetProfit,
  shippingClassLabels,
  storeNetPosition,
  stripeStatementGatewayFee,
  unpostedOpenObligations,
} from './accounting-reports.util';

describe('accounting report formulas', () => {
  it('keeps part price and customer shipping out of platform profit', () => {
    const profit = platformNetProfit({
      storedCommission: 250,
      commissionRefundsInSales: 50,
      loyaltyPaid: 10,
      referralPaid: 5,
      loyaltyReversed: 2,
      gatewayFees: 11,
      platformReturnCosts: 4,
    });
    expect(profit).toBe(172);
    const unitPrice = 1000;
    const shippingCollected = 80;
    expect(profit).not.toBe(roundAway(profit, unitPrice, shippingCollected));
  });

  it('subtracts the stored gateway fee once and leaves the refund fee out of Stripe', () => {
    expect(stripeStatementGatewayFee(11, 3)).toBe(11);
    expect(stripeStatementGatewayFee(11, 3)).not.toBe(14);
  });

  it('subtracts only commission that is still inside sales', () => {
    expect(netStoredCommission(250, 40)).toBe(210);
    const allRefundedCommission = 250;
    expect(netStoredCommission(250, 40)).not.toBe(250 - allRefundedCommission);
  });

  it('nets sales by refunds that remain inside the gross figure', () => {
    expect(netSales(500, 25)).toBe(475);
  });

  it('does not subtract a posted obligation from the store balance twice', () => {
    const unposted = unpostedOpenObligations([
      { status: 'OPEN', amount: 100, postedToBalance: true },
      { status: 'OPEN', amount: 40, postedToBalance: false },
      { status: 'SETTLED', amount: 70, postedToBalance: false },
    ]);
    expect(unposted).toBe(40);
    expect(storeNetPosition(500, unposted)).toBe(460);
    expect(storeNetPosition(500, unposted)).not.toBe(360);
  });

  it('splits a case without adding the refund fee into the gateway line', () => {
    const split = casePartyAmounts({
      gatewayFeeAmount: 11,
      refundFeeAmount: 3,
      shippingRoundtrip: 20,
      feeBearer: 'PLATFORM',
      shippingPayee: 'MERCHANT',
      adjudicationFeeAmount: 14,
      adjudicationFeePayee: 'MERCHANT',
      adjudicationFeePaymentStatus: 'PENDING',
      shippingPaymentStatus: 'PENDING',
    });
    expect(split.platformBorne).toBe(14);
    expect(split.merchantDeducted).toBe(20);
    expect(split.merchantRemaining).toBe(34);
    expect(split.platformBorne).not.toBe(11);
  });

  it('counts orders once when several parts share an order', () => {
    expect(distinctCount(['a', 'a', 'b', null, undefined])).toBe(2);
  });

  it('rejects a period longer than 366 days and a bad store id', () => {
    const start = new Date('2024-01-01T00:00:00.000Z');
    const end = new Date('2025-02-01T00:00:00.000Z');
    expect(() => assertPeriodWithinLimit(start, end)).toThrow('PERIOD_TOO_LONG');
    expect(() => assertStoreId('not-a-uuid')).toThrow('STORE_INVALID');
    expect(assertStoreId('')).toBeNull();
    expect(() => assertStoreId('', true)).toThrow('STORE_REQUIRED');
  });

  it('does not invent a shipping class', () => {
    expect(shippingClassLabels(null)).toEqual({ ar: 'غير محدد', en: 'Unspecified' });
    expect(shippingClassLabels('gearbox').en).toBe('Transmission');
    expect(shippingClassLabels('engine').ar).toBe('مكينة');
  });
});

function roundAway(profit: number, unitPrice: number, shipping: number): number {
  return profit + unitPrice + shipping;
}
