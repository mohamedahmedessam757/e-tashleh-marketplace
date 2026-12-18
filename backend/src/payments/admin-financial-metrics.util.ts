import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { overviewNetCommission, overviewNetPlatformPosition, overviewNetPlatformRevenue } from './accounting-reports.util';
import { EXCLUDED_ORDER_STATUSES_FOR_PURCHASES } from './customer-wallet-metrics.util';

export interface AdminDateRange {
  startDate: Date | null;
  endDate: Date | null;
}

export interface AdminFinancialKpis {
  grossSales: number;
  netSales: number;
  totalSales: number;
  grossCommission: number;
  netCommission: number;
  netPlatformPosition: number;
  manualPlatformAdjustment: number;
  platformRevenue: number;
  platformCommissionBalance: number;
  platformFeesBalance: number;
  shippingCollected: number;
  shippingRevenue: number;
  shippingProfit: number;
  referralPaidOut: number;
  referralEarnings: number;
  referralCount: number;
  loyaltyCashbackPaid: number;
  pendingWithdrawals: number;
  pendingWithdrawalsCount: number;
  frozenFunds: number;
  totalRefunds: number;
  fullRefunds: number;
  partialRefunds: number;
  gatewayFees: number;
  /** Stripe processing fees at payment capture — used in net profit formulas. */
  paymentGatewayFees: number;
  /** Adjudication/refund fees retained at judgment — display only, not subtracted from net. */
  adjudicationGatewayFees: number;
  pendingLiabilities: number;
  loyaltyPointsOutstanding: number;
  customerRewardsInWallets: number;
  opsLast24h: number;
  failedUnsettledCount: number;
  failedUnsettledAmount: number;
  reconciliationDelta: number;
  todayTransactionsCount: number;
  totalReleasedToMerchants: number;
  completedWithdrawals: number;
  completedWithdrawalsCount: number;
  financialDisputesCount: number;
  financialDisputesAmount: number;
  totalPenalties: number;
  dailyTxCount: number;
  monthlyTxCount: number;
  /** Platform revenue report KPIs (2026) */
  platformCommissions: number;
  loyaltyReferralExpenses: number;
  commissionRefunds: number;
  netPlatformRevenue: number;
}

function buildFailedUnsettledWhere(): Prisma.PaymentTransactionWhereInput {
  // refundedAmount is a non-nullable Decimal @default(0); filtering by `null`
  // is invalid in Prisma 7.x and throws PrismaClientValidationError (HTTP 500).
  return {
    status: 'FAILED',
    refundedAmount: { lte: 0 },
  };
}

export interface SalesTrendPoint {
  date: string;
  grossSales: number;
  netSales: number;
}

export function buildAdminDateRange(filters?: {
  startDate?: string;
  endDate?: string;
  period?: 'monthly' | 'quarterly' | 'yearly';
}): AdminDateRange {
  if (filters?.period && !filters?.startDate && !filters?.endDate) {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date(end);
    start.setHours(0, 0, 0, 0);
    if (filters.period === 'monthly') {
      start.setMonth(start.getMonth() - 1);
    } else if (filters.period === 'quarterly') {
      start.setMonth(start.getMonth() - 3);
    } else {
      start.setFullYear(start.getFullYear() - 1);
    }
    return { startDate: start, endDate: end };
  }
  const startDate = filters?.startDate ? new Date(filters.startDate) : null;
  const endDate = filters?.endDate ? new Date(filters.endDate) : null;
  if (endDate) endDate.setHours(23, 59, 59, 999);
  return { startDate, endDate };
}

export function buildPaymentDateFilter(range: AdminDateRange): Prisma.DateTimeFilter | undefined {
  if (!range.startDate && !range.endDate) return undefined;
  const filter: Prisma.DateTimeFilter = {};
  if (range.startDate) filter.gte = range.startDate;
  if (range.endDate) filter.lte = range.endDate;
  return filter;
}

/** Refunds count on the refund timestamp, falling back to the payment row date. */
export function refundRecognizedWhere(
  range: AdminDateRange,
): Prisma.PaymentTransactionWhereInput {
  const dateFilter = buildPaymentDateFilter(range);
  if (!dateFilter) return {};
  return {
    OR: [
      { refundedAt: dateFilter },
      { refundedAt: null, createdAt: dateFilter },
    ],
  };
}

/** SUCCESS payments on non-cancelled/refunded orders — audit-grade GMV base. */
export function buildGrossSalesPaymentWhere(
  range: AdminDateRange,
): Prisma.PaymentTransactionWhereInput {
  const dateFilter = buildPaymentDateFilter(range);
  return {
    status: 'SUCCESS',
    order: { status: { notIn: [...EXCLUDED_ORDER_STATUSES_FOR_PURCHASES] } },
    ...(dateFilter
      ? {
          OR: [
            { paidAt: dateFilter },
            { paidAt: null, createdAt: dateFilter },
          ],
        }
      : {}),
  };
}

/** SUCCESS payments with shipping — carrier payout base (include refunded orders; shipping already owed). */
function buildShippingCollectedPaymentWhere(
  range: AdminDateRange,
): Prisma.PaymentTransactionWhereInput {
  const dateFilter = buildPaymentDateFilter(range);
  return {
    status: 'SUCCESS',
    shippingCost: { gt: 0 },
    order: { status: { not: 'CANCELLED' } },
    ...(dateFilter
      ? {
          OR: [
            { paidAt: dateFilter },
            { paidAt: null, createdAt: dateFilter },
          ],
        }
      : {}),
  };
}

export interface ShippingTrendPoint {
  date: string;
  shippingCollected: number;
  count: number;
}

/** Previous period of equal length, ending the day before range.startDate. */
export function buildPreviousAdminDateRange(
  range: AdminDateRange,
): AdminDateRange {
  if (!range.startDate || !range.endDate) {
    return { startDate: null, endDate: null };
  }
  const periodMs = range.endDate.getTime() - range.startDate.getTime();
  const prevEnd = new Date(range.startDate.getTime() - 1);
  prevEnd.setHours(23, 59, 59, 999);
  const prevStart = new Date(prevEnd.getTime() - periodMs);
  prevStart.setHours(0, 0, 0, 0);
  return { startDate: prevStart, endDate: prevEnd };
}

export function roundMoney(value: number): number {
  return Number(value.toFixed(2));
}

/** Escrow actually released to merchants, net of released-fund clawbacks. Not sale-capture credits. */
export function computeTotalReleasedToMerchants(
  escrowReleased: number,
  clawbackDebits: number,
): number {
  return roundMoney(Math.max(0, escrowReleased - clawbackDebits));
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfMonth(): Date {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function countFinancialTransactionsSince(
  prisma: PrismaService,
  since: Date,
): Promise<number> {
  const dateWhere = { createdAt: { gte: since } };
  const [payments, wallet, escrow, withdrawals] = await Promise.all([
    prisma.paymentTransaction.count({ where: dateWhere }),
    prisma.walletTransaction.count({ where: dateWhere }),
    prisma.escrowTransaction.count({ where: dateWhere }),
    prisma.withdrawalRequest.count({ where: dateWhere }),
  ]);
  return payments + wallet + escrow + withdrawals;
}

export async function computeAdminFinancialKpis(
  prisma: PrismaService,
  range: AdminDateRange,
): Promise<AdminFinancialKpis> {
  const grossSalesWhere = buildGrossSalesPaymentWhere(range);
  const shippingWhere = buildShippingCollectedPaymentWhere(range);
  const dateFilter = buildPaymentDateFilter(range);
  const walletDate = dateFilter ? { createdAt: dateFilter } : {};

  const [
    grossSalesAgg,
    commissionAgg,
    shippingAgg,
    shippingOnSalesAgg,
    merchantFeeAgg,
    carrierCollectedAgg,
    loyaltyReversalAgg,
    scShippingAgg,
    referralAgg,
    referralCountResult,
    pendingWithdrawalsAgg,
    fullRefundsAgg,
    partialRefundsAgg,
    gatewayFeesAgg,
    adjudicationFeesAgg,
    loyaltyPointsAgg,
    platformWallet,
    customerBalanceAgg,
    merchantStoreAgg,
    customerRewardsAgg,
    loyaltyPaidAgg,
    opsLast24h,
    failedUnsettledAgg,
    merchantClawbackAgg,
    escrowReleasedAgg,
    completedWithdrawalsAgg,
    penaltiesAgg,
    disputedOrdersAgg,
    openDisputesAgg,
    dailyTxCount,
    monthlyTxCount,
  ] = await Promise.all([
    prisma.paymentTransaction.aggregate({
      where: grossSalesWhere,
      _sum: { totalAmount: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: grossSalesWhere,
      _sum: { commission: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: shippingWhere,
      _sum: { shippingCost: true },
      _count: { id: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: grossSalesWhere,
      _sum: { shippingCost: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        role: 'VENDOR',
        type: 'DEBIT',
        transactionType: { in: ['ADJUDICATION_FEE', 'SHIPPING_FEE', 'PENALTY'] },
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        role: 'SHIPPING_COMPANY',
        type: 'DEBIT',
        transactionType: 'SHIPPING_COMPANY_SETTLEMENT',
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        role: 'CUSTOMER',
        type: 'DEBIT',
        transactionType: 'ORDER_PROFIT',
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    // Return / adjudication shipping owed to carrier (obligation ledger)
    (prisma as any).shippingCompanyObligation.aggregate({
      where: {
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _sum: { shippingAmount: true, amountOriginal: true },
    }).catch(() => ({ _sum: { shippingAmount: 0, amountOriginal: 0 } })),
    prisma.walletTransaction.aggregate({
      where: {
        type: 'CREDIT',
        transactionType: 'REFERRAL_PROFIT',
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    prisma.walletTransaction.count({
      where: {
        type: 'CREDIT',
        transactionType: 'REFERRAL_PROFIT',
        ...walletDate,
      },
    }),
    prisma.withdrawalRequest.aggregate({
      where: { status: 'PENDING' },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: {
        status: 'REFUNDED',
        ...refundRecognizedWhere(range),
      },
      _sum: { refundedAmount: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: {
        status: 'SUCCESS',
        refundedAmount: { gt: 0 },
        ...refundRecognizedWhere(range),
      },
      _sum: { refundedAmount: true },
    }),
    prisma.paymentTransaction.aggregate({
      where: grossSalesWhere,
      _sum: { gatewayFee: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        role: 'ADMIN',
        type: 'CREDIT',
        transactionType: 'PLATFORM_FEE_RETENTION',
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    prisma.user.aggregate({ _sum: { loyaltyPoints: true } }),
    prisma.platformWallet.findFirst(),
    prisma.user.aggregate({ _sum: { customerBalance: true } }),
    prisma.store.aggregate({
      _sum: { balance: true, pendingBalance: true, frozenBalance: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        role: 'CUSTOMER',
        type: 'CREDIT',
        transactionType: { in: ['ORDER_PROFIT', 'REFERRAL_PROFIT'] },
      },
      _sum: { amount: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        role: 'CUSTOMER',
        type: 'CREDIT',
        transactionType: 'ORDER_PROFIT',
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    computeOpsLast24h(prisma),
    prisma.paymentTransaction.aggregate({
      where: buildFailedUnsettledWhere(),
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        role: 'VENDOR',
        type: 'DEBIT',
        transactionType: { in: ['REFUND', 'refund'] },
        metadata: { path: ['clawback'], equals: true },
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    prisma.escrowTransaction.aggregate({
      where: {
        status: 'RELEASED',
        ...(dateFilter ? { releasedAt: dateFilter } : {}),
      },
      _sum: { merchantAmount: true },
    }),
    prisma.withdrawalRequest.aggregate({
      where: {
        status: { in: ['TRANSFERRED', 'COMPLETED'] },
        ...(dateFilter ? { updatedAt: dateFilter } : {}),
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.walletTransaction.aggregate({
      where: {
        transactionType: { equals: 'penalty', mode: 'insensitive' },
        ...walletDate,
      },
      _sum: { amount: true },
    }),
    prisma.order.aggregate({
      where: {
        status: { in: ['DISPUTED', 'RETURN_REQUESTED'] },
        ...(dateFilter ? { updatedAt: dateFilter } : {}),
      },
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
    prisma.dispute.aggregate({
      where: dateFilter ? { createdAt: dateFilter } : {},
      _count: { id: true },
    }),
    countFinancialTransactionsSince(prisma, startOfToday()),
    countFinancialTransactionsSince(prisma, startOfMonth()),
  ]);

  const commissionRefundsAgg = await prisma.paymentTransaction.aggregate({
    where: {
      refundedAmount: { gt: 0 },
      ...refundRecognizedWhere(range),
    },
    _sum: { commission: true },
  });
  const commissionRefundsInSalesAgg = await prisma.paymentTransaction.aggregate({
    where: {
      ...grossSalesWhere,
      refundedAmount: { gt: 0 },
    },
    _sum: { commission: true },
  });

    const grossSales = Number(grossSalesAgg._sum.totalAmount || 0);
  const grossCommission = Number(commissionAgg._sum.commission || 0);
  const totalReferralPaid = Number(referralAgg._sum.amount || 0);
  const totalLoyaltyPaid = Number(loyaltyPaidAgg._sum.amount || 0);
  const paymentGatewayFees = Number(gatewayFeesAgg._sum?.gatewayFee || 0);
  const adjudicationGatewayFees = Number(adjudicationFeesAgg._sum?.amount || 0);
  const totalGatewayFeesDisplay = paymentGatewayFees + adjudicationGatewayFees;
  const fullRefunds = Number(fullRefundsAgg._sum.refundedAmount || 0);
  const partialRefunds = Number(partialRefundsAgg._sum.refundedAmount || 0);
  const totalRefunds = fullRefunds + partialRefunds;
  const netSales = grossSales - totalRefunds;
  const outboundShipping = Number(shippingAgg._sum.shippingCost || 0);
  const returnCarrierShipping = Number(
    (scShippingAgg as any)?._sum?.shippingAmount || 0,
  );
  // Total owed / paid to shipping company from orders + return liabilities
  const shippingCollected = outboundShipping + returnCarrierShipping;

  // Net profit deducts payment-time Stripe fees only (never adjudication retention).
  const successShipping = Number(shippingOnSalesAgg._sum.shippingCost || 0);
  const merchantFeeIncome = Number(merchantFeeAgg._sum.amount || 0);
  const carrierCollected = Number(carrierCollectedAgg._sum.amount || 0);
  const loyaltyReversed = Number(loyaltyReversalAgg._sum.amount || 0);
  const { sumPlatformReconciliations } = await import('./admin-financial.service');
  const manualPlatformAdjustment = await sumPlatformReconciliations(prisma, range);
  const commissionRefundsInSales = Number(commissionRefundsInSalesAgg._sum.commission || 0);
  const profitBase = {
    storedCommission: grossCommission,
    loyaltyPaid: totalLoyaltyPaid,
    referralPaid: totalReferralPaid,
    gatewayFees: paymentGatewayFees,
  };
  // Wallet reconciliation stays on earned commission. The signed entry is a
  // profit correction and does not move platform_wallet.commissionBalance.
  const operationalNetCommission = overviewNetCommission(profitBase);
  const netCommission = overviewNetCommission({ ...profitBase, manualPlatformAdjustment });
  // Refunded orders are already outside gross commission. Subtracting the
  // customer's full refund would remove the merchant's part price as well.
  const netPlatformPosition = overviewNetPlatformPosition({
    ...profitBase,
    shippingOnSales: successShipping,
    merchantFeeIncome,
    carrierCollected,
    loyaltyReversed,
    manualPlatformAdjustment,
  });

  const platformCommissionBal = Number(platformWallet?.commissionBalance || 0);
  const platformFeesBal = Number(platformWallet?.feesBalance || 0);
  const platformTotalRevenue = Number(platformWallet?.totalRevenue || 0);
  const reconciliationDelta = roundMoney(operationalNetCommission - platformCommissionBal);

  const merchantEscrowHeld =
    Number(merchantStoreAgg._sum.pendingBalance || 0) +
    Number(merchantStoreAgg._sum.frozenBalance || 0);
  const userWalletLiabilitiesAed =
    Number(customerBalanceAgg._sum.customerBalance || 0) +
    Number(merchantStoreAgg._sum.balance || 0);
  const pendingLiabilities =
    userWalletLiabilitiesAed +
    paymentGatewayFees +
    Number((platformWallet as any)?.shippingCompanyLiabilityBalance || 0);

  const escrowReleased = Number(escrowReleasedAgg._sum.merchantAmount || 0);
  const clawbackDebits = Number(merchantClawbackAgg._sum.amount || 0);
  const totalReleasedToMerchants = computeTotalReleasedToMerchants(
    escrowReleased,
    clawbackDebits,
  );

  const financialDisputesCount =
    disputedOrdersAgg._count.id + openDisputesAgg._count.id;
  const financialDisputesAmount = roundMoney(
    Number(disputedOrdersAgg._sum.totalAmount || 0),
  );

  return {
    grossSales: roundMoney(grossSales),
    netSales: roundMoney(netSales),
    totalSales: roundMoney(grossSales),
    grossCommission: roundMoney(grossCommission),
    netCommission: roundMoney(netCommission),
    netPlatformPosition: roundMoney(netPlatformPosition),
    manualPlatformAdjustment: roundMoney(manualPlatformAdjustment),
    platformRevenue: roundMoney(platformTotalRevenue),
    platformCommissionBalance: roundMoney(platformCommissionBal),
    platformFeesBalance: roundMoney(platformFeesBal),
    shippingCollected: roundMoney(shippingCollected),
    shippingRevenue: roundMoney(shippingCollected),
    shippingProfit: roundMoney(shippingCollected),
    referralPaidOut: roundMoney(totalReferralPaid),
    referralEarnings: roundMoney(totalReferralPaid),
    referralCount: referralCountResult,
    loyaltyCashbackPaid: roundMoney(totalLoyaltyPaid),
    pendingWithdrawals: roundMoney(Number(pendingWithdrawalsAgg._sum.amount || 0)),
    pendingWithdrawalsCount: pendingWithdrawalsAgg._count.id,
    frozenFunds: roundMoney(merchantEscrowHeld),
    totalRefunds: roundMoney(totalRefunds),
    fullRefunds: roundMoney(fullRefunds),
    partialRefunds: roundMoney(partialRefunds),
    gatewayFees: roundMoney(totalGatewayFeesDisplay),
    paymentGatewayFees: roundMoney(paymentGatewayFees),
    adjudicationGatewayFees: roundMoney(adjudicationGatewayFees),
    pendingLiabilities: roundMoney(pendingLiabilities),
    loyaltyPointsOutstanding: Number(loyaltyPointsAgg._sum?.loyaltyPoints || 0),
    customerRewardsInWallets: roundMoney(Number(customerRewardsAgg._sum.amount || 0)),
    opsLast24h,
    failedUnsettledCount: failedUnsettledAgg._count.id,
    failedUnsettledAmount: roundMoney(Number(failedUnsettledAgg._sum.totalAmount || 0)),
    reconciliationDelta,
    todayTransactionsCount: opsLast24h,
    totalReleasedToMerchants,
    completedWithdrawals: roundMoney(Number(completedWithdrawalsAgg._sum.amount || 0)),
    completedWithdrawalsCount: completedWithdrawalsAgg._count.id,
    financialDisputesCount,
    financialDisputesAmount,
    totalPenalties: roundMoney(Number(penaltiesAgg._sum.amount || 0)),
    dailyTxCount,
    monthlyTxCount,
    platformCommissions: roundMoney(grossCommission),
    loyaltyReferralExpenses: roundMoney(totalLoyaltyPaid + totalReferralPaid),
    commissionRefunds: roundMoney(Number(commissionRefundsAgg._sum.commission || 0)),
    netPlatformRevenue: overviewNetPlatformRevenue({
      ...profitBase,
      commissionRefundsInSales,
      manualPlatformAdjustment,
    }),
  };
}

async function computeOpsLast24h(prisma: PrismaService): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const dateWhere = { createdAt: { gte: since } };
  const [payments, wallet, escrow, withdrawals] = await Promise.all([
    prisma.paymentTransaction.count({ where: dateWhere }),
    prisma.walletTransaction.count({ where: dateWhere }),
    prisma.escrowTransaction.count({ where: dateWhere }),
    prisma.withdrawalRequest.count({ where: dateWhere }),
  ]);
  return payments + wallet + escrow + withdrawals;
}

export async function computeSalesTrend(
  prisma: PrismaService,
  range: AdminDateRange,
): Promise<SalesTrendPoint[]> {
  const { startDate, endDate } = range;

  const rows =
    startDate && endDate
      ? await prisma.$queryRaw<Array<{ day: Date; gross: unknown; refunds: unknown }>>`
          SELECT
            DATE(COALESCE(pt."paid_at", pt."created_at")) AS day,
            COALESCE(SUM(pt."total_amount"), 0) AS gross,
            COALESCE(SUM(pt."refunded_amount"), 0) AS refunds
          FROM "payment_transactions" pt
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED')
            AND COALESCE(pt."paid_at", pt."created_at") BETWEEN ${startDate} AND ${endDate}
          GROUP BY DATE(COALESCE(pt."paid_at", pt."created_at"))
          ORDER BY day ASC`
      : await prisma.$queryRaw<Array<{ day: Date; gross: unknown; refunds: unknown }>>`
          SELECT
            DATE(COALESCE(pt."paid_at", pt."created_at")) AS day,
            COALESCE(SUM(pt."total_amount"), 0) AS gross,
            COALESCE(SUM(pt."refunded_amount"), 0) AS refunds
          FROM "payment_transactions" pt
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED')
          GROUP BY DATE(COALESCE(pt."paid_at", pt."created_at"))
          ORDER BY day ASC`;

  return rows.map((r) => {
    const gross = Number(r.gross || 0);
    const refunds = Number(r.refunds || 0);
    const day = r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day);
    return {
      date: day,
      grossSales: roundMoney(gross),
      netSales: roundMoney(gross - refunds),
    };
  });
}

/** Daily shipping totals owed to the carrier (order outbound shipping from paid transactions). */
export async function computeShippingTrend(
  prisma: PrismaService,
  range: AdminDateRange,
): Promise<ShippingTrendPoint[]> {
  const { startDate, endDate } = range;

  const rows =
    startDate && endDate
      ? await prisma.$queryRaw<Array<{ day: Date; shipping: unknown; cnt: unknown }>>`
          SELECT
            DATE(COALESCE(pt."paid_at", pt."created_at")) AS day,
            COALESCE(SUM(pt."shipping_cost"), 0) AS shipping,
            COUNT(*)::int AS cnt
          FROM "payment_transactions" pt
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND pt."shipping_cost" > 0
            AND o."status" <> 'CANCELLED'
            AND COALESCE(pt."paid_at", pt."created_at") BETWEEN ${startDate} AND ${endDate}
          GROUP BY DATE(COALESCE(pt."paid_at", pt."created_at"))
          ORDER BY day ASC`
      : await prisma.$queryRaw<Array<{ day: Date; shipping: unknown; cnt: unknown }>>`
          SELECT
            DATE(COALESCE(pt."paid_at", pt."created_at")) AS day,
            COALESCE(SUM(pt."shipping_cost"), 0) AS shipping,
            COUNT(*)::int AS cnt
          FROM "payment_transactions" pt
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND pt."shipping_cost" > 0
            AND o."status" <> 'CANCELLED'
          GROUP BY DATE(COALESCE(pt."paid_at", pt."created_at"))
          ORDER BY day ASC`;

  return rows.map((r) => {
    const day = r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day);
    return {
      date: day,
      shippingCollected: roundMoney(Number(r.shipping || 0)),
      count: Number(r.cnt || 0),
    };
  });
}

export async function computeTopSpenders(
  prisma: PrismaService,
  range: AdminDateRange,
  limit = 5,
) {
  const { startDate, endDate } = range;

  const raw =
    startDate && endDate
      ? await prisma.$queryRaw<
          Array<{ customerId: string; totalAmount: unknown; ordersCount: bigint }>
        >`
          SELECT
            pt."customer_id" AS "customerId",
            SUM(pt."total_amount") AS "totalAmount",
            COUNT(DISTINCT pt."order_id") AS "ordersCount"
          FROM "payment_transactions" pt
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND pt."customer_id" IS NOT NULL
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED')
            AND COALESCE(pt."paid_at", pt."created_at") BETWEEN ${startDate} AND ${endDate}
          GROUP BY pt."customer_id"
          ORDER BY "totalAmount" DESC
          LIMIT ${limit}`
      : await prisma.$queryRaw<
          Array<{ customerId: string; totalAmount: unknown; ordersCount: bigint }>
        >`
          SELECT
            pt."customer_id" AS "customerId",
            SUM(pt."total_amount") AS "totalAmount",
            COUNT(DISTINCT pt."order_id") AS "ordersCount"
          FROM "payment_transactions" pt
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND pt."customer_id" IS NOT NULL
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED')
          GROUP BY pt."customer_id"
          ORDER BY "totalAmount" DESC
          LIMIT ${limit}`;

  const spenderIds = raw.map((s) => s.customerId).filter(Boolean);
  const spenderUsers = await prisma.user.findMany({
    where: { id: { in: spenderIds } },
    select: { id: true, name: true, avatar: true },
  });

  return raw.map((s) => {
    const user = spenderUsers.find((u) => u.id === s.customerId);
    return {
      id: s.customerId,
      name: user?.name || 'Unknown',
      avatar: user?.avatar || null,
      totalSpent: roundMoney(Number(s.totalAmount || 0)),
      ordersCount: Number(s.ordersCount || 0),
    };
  });
}

export async function computeTopEarners(
  prisma: PrismaService,
  range: AdminDateRange,
  limit = 5,
) {
  const { startDate, endDate } = range;

  const raw =
    startDate && endDate
      ? await prisma.$queryRaw<
          Array<{ storeId: string; totalAmount: unknown; ordersCount: bigint }>
        >`
          SELECT
            off."store_id" AS "storeId",
            SUM(pt."unit_price") AS "totalAmount",
            COUNT(DISTINCT pt."order_id") AS "ordersCount"
          FROM "payment_transactions" pt
          JOIN "offers" off ON pt."offer_id" = off."id"
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND off."store_id" IS NOT NULL
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED')
            AND COALESCE(pt."paid_at", pt."created_at") BETWEEN ${startDate} AND ${endDate}
          GROUP BY off."store_id"
          ORDER BY "totalAmount" DESC
          LIMIT ${limit}`
      : await prisma.$queryRaw<
          Array<{ storeId: string; totalAmount: unknown; ordersCount: bigint }>
        >`
          SELECT
            off."store_id" AS "storeId",
            SUM(pt."unit_price") AS "totalAmount",
            COUNT(DISTINCT pt."order_id") AS "ordersCount"
          FROM "payment_transactions" pt
          JOIN "offers" off ON pt."offer_id" = off."id"
          JOIN "orders" o ON o."id" = pt."order_id"
          WHERE pt."status" = 'SUCCESS'
            AND off."store_id" IS NOT NULL
            AND o."status" NOT IN ('CANCELLED', 'REFUNDED')
          GROUP BY off."store_id"
          ORDER BY "totalAmount" DESC
          LIMIT ${limit}`;

  const storeIds = raw.map((e) => e.storeId).filter(Boolean);
  const earnerStores = await prisma.store.findMany({
    where: { id: { in: storeIds } },
    select: { id: true, name: true, logo: true, rating: true, merchantKind: true },
  });

  return raw.map((e) => {
    const store = earnerStores.find((s) => s.id === e.storeId);
    return {
      id: e.storeId,
      name: store?.name || 'Unknown Store',
      logo: store?.logo || null,
      merchantKind: store?.merchantKind || 'STORE',
      rating: store?.rating || 0,
      totalEarned: roundMoney(Number(e.totalAmount || 0)),
      ordersCount: Number(e.ordersCount || 0),
    };
  });
}
