import {
  assertPeriodWithinLimit,
  assertStoreId,
  casePartyAmounts,
  distinctCount,
  FLAGGED_ADJUSTMENT_SQL,
  metadataAffectsPlatformProfit,
  netSales,
  netStoredCommission,
  overviewNetCommission,
  overviewNetPlatformPosition,
  overviewNetPlatformRevenue,
  reconciliationCents,
  reconciliationIntentMatches,
  shippingClassLabels,
  signedReconciliationTotal,
  signerNamesMatch,
  storeNetPosition,
  stripeStatementGatewayFee,
  UNFLAGGED_ADJUSTMENT_SQL,
  unpostedOpenObligations,
} from './accounting-reports.util';

describe('accounting report formulas', () => {
  it('matches the overview platform profit and leaves the part price out', () => {
    const input = {
      storedCommission: 250,
      loyaltyPaid: 10,
      referralPaid: 5,
      gatewayFees: 11,
      shippingOnSales: 80,
      merchantFeeIncome: 7,
      carrierCollected: 3,
      loyaltyReversed: 2,
    };
    const profit = overviewNetPlatformPosition(input);
    expect(profit).toBe(316);
    expect(profit).not.toBe(profit + 1000);
    expect(overviewNetCommission(input)).toBe(224);
    expect(overviewNetPlatformRevenue({ ...input, commissionRefundsInSales: 40 })).toBe(184);
    expect(overviewNetPlatformRevenue({ ...input, commissionRefundsInSales: 40 })).not.toBe(profit);
    expect(overviewNetPlatformPosition({ ...input, manualPlatformAdjustment: 10 })).toBe(326);
    expect(overviewNetPlatformPosition({ ...input, manualPlatformAdjustment: -4 })).toBe(312);
    expect(overviewNetCommission({ ...input, manualPlatformAdjustment: 10 })).toBe(234);
    expect(overviewNetCommission({ ...input, manualPlatformAdjustment: -4 })).toBe(220);
    expect(overviewNetPlatformRevenue({ ...input, commissionRefundsInSales: 40, manualPlatformAdjustment: 10 })).toBe(194);
    expect(overviewNetPlatformRevenue({ ...input, commissionRefundsInSales: 40, manualPlatformAdjustment: -4 })).toBe(180);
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

  it('adds credits and subtracts debits, and ignores a missing flag', () => {
    expect(signedReconciliationTotal(10, 4)).toBe(6);
    expect(signedReconciliationTotal(0, 4)).toBe(-4);
    expect(metadataAffectsPlatformProfit(null)).toBe(false);
    expect(metadataAffectsPlatformProfit({})).toBe(false);
    expect(metadataAffectsPlatformProfit({ affectsPlatformProfit: 'true' })).toBe(false);
    expect(metadataAffectsPlatformProfit({ affectsPlatformProfit: true })).toBe(true);
    expect(UNFLAGGED_ADJUSTMENT_SQL).toContain('affectsPlatformProfit');
    expect(UNFLAGGED_ADJUSTMENT_SQL.startsWith('NOT (')).toBe(true);
    expect(FLAGGED_ADJUSTMENT_SQL).toContain(`@> '{"affectsPlatformProfit": true}'`);
  });

  it('accepts the account name after space cleanup and rejects a different case or a blank account', () => {
    expect(signerNamesMatch('  Mohamed   Essam ', 'Mohamed Essam')).toBe(true);
    expect(signerNamesMatch('Mohamed Essam', 'mohamed essam')).toBe(false);
    expect(signerNamesMatch('   ', 'Mohamed')).toBe(false);
    expect(signerNamesMatch('', 'Mohamed')).toBe(false);
  });

  it('keeps fils amounts and rejects a third decimal, zero, and a non-number', () => {
    expect(reconciliationCents(10.5)).toBe(10.5);
    expect(reconciliationCents(0.01)).toBe(0.01);
    expect(reconciliationCents(1000000)).toBe(1000000);
    expect(reconciliationCents(10.555)).toBeNull();
    expect(reconciliationCents(0)).toBeNull();
    expect(reconciliationCents(Number.NaN)).toBeNull();
    expect(reconciliationCents(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('treats the same confirmation as a replay and a changed amount as a different entry', () => {
    const existing = {
      type: 'CREDIT',
      amount: 10,
      reason: 'Stripe was higher',
      metadata: { notes: 'Checked the payout', signerName: 'Mohamed Essam', affectsPlatformProfit: true },
    };
    expect(reconciliationIntentMatches(existing, {
      type: 'CREDIT', amount: 10, reason: 'Stripe was higher', notes: 'Checked the payout', signerName: 'Mohamed  Essam',
    })).toBe(true);
    expect(reconciliationIntentMatches(existing, {
      type: 'DEBIT', amount: 10, reason: 'Stripe was higher', notes: 'Checked the payout', signerName: 'Mohamed Essam',
    })).toBe(false);
    expect(reconciliationIntentMatches(existing, {
      type: 'CREDIT', amount: 11, reason: 'Stripe was higher', notes: 'Checked the payout', signerName: 'Mohamed Essam',
    })).toBe(false);
  });
});
