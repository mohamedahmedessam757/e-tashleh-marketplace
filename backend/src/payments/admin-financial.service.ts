import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ActorType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { StripeService } from '../stripe/stripe.service';
import { FinancialConfigService } from '../common/financial-config.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  computeAdminFinancialKpis,
  buildAdminDateRange,
  type AdminDateRange,
  computeSalesTrend,
  computeShippingTrend,
  computeTopSpenders,
  computeTopEarners,
  roundMoney,
} from './admin-financial-metrics.util';
import {
  metadataAffectsPlatformProfit,
  normalizeSignerName,
  FLAGGED_ADJUSTMENT_SQL,
  reconciliationCents,
  reconciliationIntentMatches,
  signedReconciliationTotal,
  signerNamesMatch,
} from './accounting-reports.util';
import { buildAdminKpiBreakdown } from './admin-kpi-breakdown.util';
import {
  computeMerchantGrossSales,
  computeMerchantEscrowBalances,
} from './merchant-wallet-metrics.util';
import { countOpenMerchantCases } from './merchant-withdrawal-governance.util';
import {
  buildExportMeta,
  buildStyledCsvPayload,
  buildSummaryRows,
  formatExportCell,
  getDetailColumnOrder,
  normalizeExportLang,
  resolveColumnLabel,
  sanitizeExportFilename,
  GOLD_FILL,
  GOLD_HEADER_FONT,
} from './financial-report-export.util';
import {
  normalizeSearchQuery,
  resolveUserIds,
  resolveStoreIds,
  resolveOrderIds,
  mergeWhereWithSearch,
} from '../common/search/admin-entity-search.util';

export const FINANCIAL_REPORT_IDS = [
  'sales-summary',
  'commission-summary',
  'refund-summary',
  'withdrawal-summary',
  'escrow-summary',
  'penalty-summary',
  'seller-earnings',
  'customer-spending',
  'platform-revenue',
  'platform-revenue-summary',
  'reconciliation',
  'daily-transactions',
  // Legacy / UI aliases (resolved before switch)
  'gateway-fees',
  'shipping-collected',
  'refunds-summary',
  'withdrawals-summary',
  'escrow-holdings',
  'seller-balances',
  'customer-balances',
  'penalties-summary',
  'platform-reconciliation',
] as const;

const REPORT_ID_ALIASES: Record<string, FinancialReportId> = {
  'platform-revenue-summary': 'platform-revenue',
  'gateway-fees': 'commission-summary',
  'refunds-summary': 'refund-summary',
  'withdrawals-summary': 'withdrawal-summary',
  'escrow-holdings': 'escrow-summary',
  'seller-balances': 'seller-earnings',
  'customer-balances': 'customer-spending',
  'penalties-summary': 'penalty-summary',
  'platform-reconciliation': 'reconciliation',
};

type CoreReportId =
  | 'sales-summary'
  | 'commission-summary'
  | 'refund-summary'
  | 'withdrawal-summary'
  | 'escrow-summary'
  | 'penalty-summary'
  | 'seller-earnings'
  | 'customer-spending'
  | 'platform-revenue'
  | 'reconciliation'
  | 'daily-transactions'
  | 'shipping-collected';

export type FinancialReportId = (typeof FINANCIAL_REPORT_IDS)[number];

/** Signed platform-profit corrections. Older adjustment rows stay out of this sum. */
export async function sumPlatformReconciliations(
  prisma: PrismaService | Prisma.TransactionClient,
  range: AdminDateRange,
): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ total: unknown }>>`
    SELECT COALESCE(SUM(
      CASE
        WHEN type = 'CREDIT' THEN amount
        WHEN type = 'DEBIT' THEN -amount
        ELSE 0
      END
    ), 0) AS total
    FROM "financial_adjustments"
    WHERE ${Prisma.raw(FLAGGED_ADJUSTMENT_SQL)}
    ${range.startDate ? Prisma.sql`AND created_at >= ${range.startDate}` : Prisma.empty}
    ${range.endDate ? Prisma.sql`AND created_at <= ${range.endDate}` : Prisma.empty}
  `;
  return signedReconciliationTotal(Number(rows[0]?.total || 0), 0);
}

function publicReconciliation(row: {
  id: string;
  adjustmentNumber: string;
  type: string;
  amount: unknown;
  reason: string;
  metadata: unknown;
  createdAt: Date;
}) {
  const meta = row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
    ? row.metadata as Record<string, unknown>
    : {};
  return {
    id: row.id,
    adjustmentNumber: row.adjustmentNumber,
    type: row.type,
    amount: roundMoney(Number(row.amount)),
    reason: row.reason,
    notes: typeof meta.notes === 'string' ? meta.notes : '',
    signerName: typeof meta.signerName === 'string' ? meta.signerName : '',
    createdAt: row.createdAt,
  };
}

@Injectable()
export class AdminFinancialService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly stripeService: StripeService,
    private readonly financialConfig: FinancialConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  getKpiBreakdown(filters?: {
    metric?: string;
    startDate?: string;
    endDate?: string;
    includedCursor?: string;
    excludedCursor?: string;
    limit?: number;
  }) {
    return buildAdminKpiBreakdown(this.prisma, filters || {});
  }

  async getSellerAccounts(filters?: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
    const skip = (page - 1) * limit;

    const search = normalizeSearchQuery(filters?.search);
    let storeWhere: Prisma.StoreWhereInput = {};
    if (search) {
      const storeIds = await resolveStoreIds(this.prisma, search);
      storeWhere = storeIds.length ? { id: { in: storeIds } } : { id: 'none' };
    }

    const [stores, total] = await Promise.all([
      this.prisma.store.findMany({
        where: storeWhere,
        select: {
          id: true,
          name: true,
          balance: true,
          pendingBalance: true,
          frozenBalance: true,
          ownerId: true,
          merchantKind: true,
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.store.count({ where: storeWhere }),
    ]);

    const rows = await Promise.all(
      stores.map(async (store) => {
        const [
          escrow,
          totalSales,
          refundsAgg,
          openCases,
          penaltiesAgg,
          withdrawalsAgg,
          pendingWithdrawalsAgg,
        ] = await Promise.all([
          computeMerchantEscrowBalances(this.prisma, store.id),
          computeMerchantGrossSales(this.prisma, store.id),
          this.prisma.paymentTransaction.aggregate({
            where: {
              status: { in: ['REFUNDED', 'SUCCESS'] },
              offer: { storeId: store.id },
              OR: [
                { status: 'REFUNDED' },
                { refundedAmount: { gt: 0 } },
              ],
            },
            _sum: { refundedAmount: true },
          }),
          countOpenMerchantCases(this.prisma, store.id),
          this.prisma.walletTransaction.aggregate({
            where: {
              userId: store.ownerId,
              role: 'VENDOR',
              transactionType: { equals: 'penalty', mode: 'insensitive' },
            },
            _sum: { amount: true },
          }),
          this.prisma.withdrawalRequest.aggregate({
            where: {
              storeId: store.id,
              status: { in: ['TRANSFERRED', 'COMPLETED'] },
            },
            _sum: { amount: true },
          }),
          this.prisma.withdrawalRequest.aggregate({
            where: { storeId: store.id, status: { in: ['PENDING', 'PROCESSING'] } },
            _sum: { amount: true },
          }),
        ]);

        const available = Number(store.balance || 0);
        const pending = Number(store.pendingBalance || 0) || escrow.pending;
        const frozen = Number(store.frozenBalance || 0) || escrow.frozen;
        const withdrawalHold = Number(pendingWithdrawalsAgg._sum.amount || 0);

        return {
          storeName: store.name,
          storeId: store.id,
          merchantKind: store.merchantKind,
          pending: roundMoney(pending),
          available: roundMoney(available),
          frozen: roundMoney(frozen),
          totalSales: roundMoney(totalSales),
          totalRefunds: roundMoney(Number(refundsAgg._sum.refundedAmount || 0)),
          disputes: openCases.openCasesCount,
          penalties: roundMoney(Number(penaltiesAgg._sum.amount || 0)),
          withdrawals: roundMoney(Number(withdrawalsAgg._sum.amount || 0)),
          frozenBreakdown: {
            withdrawalHold: roundMoney(withdrawalHold),
            disputeHold: roundMoney(openCases.hasOpenReturnOrDispute ? frozen * 0.5 : 0),
            penaltyHold: roundMoney(Math.max(0, frozen - withdrawalHold)),
            escrowHold: roundMoney(escrow.pending + escrow.frozen),
          },
        };
      }),
    );

    return { data: rows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async getCustomerAccounts(filters?: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
    const skip = (page - 1) * limit;

    const search = normalizeSearchQuery(filters?.search);
    let userWhere: Prisma.UserWhereInput = { role: 'CUSTOMER' };
    if (search) {
      const userIds = await resolveUserIds(this.prisma, search);
      userWhere = userIds.length
        ? { id: { in: userIds }, role: 'CUSTOMER' }
        : { id: 'none', role: 'CUSTOMER' };
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where: userWhere,
        select: {
          id: true,
          name: true,
          email: true,
          customerBalance: true,
          customerFrozenBalance: true,
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where: userWhere }),
    ]);

    const rows = await Promise.all(
      users.map(async (user) => {
        const [ordersCount, refundsAgg, disputesCount, withdrawalsAgg] = await Promise.all([
          this.prisma.order.count({ where: { customerId: user.id } }),
          this.prisma.paymentTransaction.aggregate({
            where: { customerId: user.id, refundedAmount: { gt: 0 } },
            _sum: { refundedAmount: true },
          }),
          this.prisma.dispute.count({
            where: {
              customerId: user.id,
              status: { notIn: ['CLOSED', 'RESOLVED'] },
            },
          }),
          this.prisma.withdrawalRequest.aggregate({
            where: {
              userId: user.id,
              role: 'CUSTOMER',
              status: { in: ['TRANSFERRED', 'COMPLETED'] },
            },
            _sum: { amount: true },
          }),
        ]);

        return {
          customerName: user.name || user.email,
          customerId: user.id,
          walletBalance: roundMoney(Number(user.customerBalance || 0)),
          pending: 0,
          frozen: roundMoney(Number(user.customerFrozenBalance || 0)),
          totalOrders: ordersCount,
          totalRefunds: roundMoney(Number(refundsAgg._sum.refundedAmount || 0)),
          disputes: disputesCount,
          withdrawals: roundMoney(Number(withdrawalsAgg._sum.amount || 0)),
        };
      }),
    );

    return { data: rows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async getFinancialRefunds(filters?: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
    const skip = (page - 1) * limit;

    const search = normalizeSearchQuery(filters?.search);
    let baseWhere: Prisma.ReturnRequestWhereInput = {};
    if (search) {
      const [userIds, storeIds, orderIds] = await Promise.all([
        resolveUserIds(this.prisma, search),
        resolveStoreIds(this.prisma, search),
        resolveOrderIds(this.prisma, search),
      ]);
      const or: Prisma.ReturnRequestWhereInput[] = [];
      if (userIds.length) or.push({ customerId: { in: userIds } });
      if (storeIds.length) or.push({ storeId: { in: storeIds } });
      if (orderIds.length) or.push({ orderId: { in: orderIds } });
      if (or.length) baseWhere = { OR: or };
      else baseWhere = { id: 'none' };
    }

    const [returns, total] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where: baseWhere,
        include: {
          customer: { select: { id: true, name: true, email: true } },
          store: { select: { id: true, name: true } },
          order: { select: { id: true, orderNumber: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.returnRequest.count({ where: baseWhere }),
    ]);

    const data = await Promise.all(
      returns.map(async (ret) => {
        const invoice = ret.invoiceId
          ? await this.prisma.invoice.findUnique({ where: { id: ret.invoiceId } })
          : await this.prisma.invoice.findFirst({ where: { orderId: ret.orderId } });
        const payment = invoice
          ? await this.prisma.paymentTransaction.findUnique({
              where: { id: invoice.paymentId },
              select: { id: true, status: true, refundedAmount: true, gatewayFee: true },
            })
          : null;

        return {
          id: ret.id,
          customer: ret.customer?.name || ret.customer?.email || 'Unknown',
          customerId: ret.customerId,
          store: ret.store?.name || 'Unknown',
          storeId: ret.storeId,
          orderId: ret.orderId,
          orderNumber: ret.order?.orderNumber,
          invoice: invoice?.invoiceNumber || null,
          invoiceId: invoice?.id || null,
          reason: ret.reason,
          refundAmount: roundMoney(
            Number(
              ret.finalCustomerRefundAmount ||
                ret.refundAmount ||
                ret.netRefundAmount ||
                payment?.refundedAmount ||
                0,
            ),
          ),
          finalRefundDecision: ret.finalRefundDecision || null,
          refundExecutionStatus: ret.refundExecutionStatus || 'NOT_REQUIRED',
          shippingFee: roundMoney(Number(ret.shippingRoundtrip || ret.shippingRefund || 0)),
          gatewayFee: roundMoney(Number(ret.gatewayFeeAmount || payment?.gatewayFee || 0)),
          costBearer: ret.feeBearer || ret.faultParty || null,
          status: ret.status,
          createdAt: ret.createdAt,
        };
      }),
    );

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async getFinancialPenalties(filters?: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
    const skip = (page - 1) * limit;

    const search = normalizeSearchQuery(filters?.search);
    let baseWhere: Prisma.WalletTransactionWhereInput = {
      transactionType: { equals: 'penalty', mode: 'insensitive' },
    };
    if (search) {
      const userIds = await resolveUserIds(this.prisma, search);
      const storeIds = await resolveStoreIds(this.prisma, search);
      const or: Prisma.WalletTransactionWhereInput[] = [
        { description: { contains: search, mode: 'insensitive' } },
      ];
      if (userIds.length) or.push({ userId: { in: userIds } });
      if (storeIds.length) {
        const stores = await this.prisma.store.findMany({
          where: { id: { in: storeIds } },
          select: { ownerId: true },
        });
        or.push({ userId: { in: stores.map((s) => s.ownerId) } });
      }
      baseWhere = mergeWhereWithSearch(baseWhere, { OR: or });
    }

    const [rows, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where: baseWhere,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          payment: { select: { orderId: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.walletTransaction.count({ where: baseWhere }),
    ]);

    return {
      data: rows.map((tx) => ({
        id: tx.id,
        userId: tx.userId,
        userName: tx.user?.name || tx.user?.email || 'Unknown',
        userRole: tx.user?.role || tx.role,
        amount: roundMoney(Number(tx.amount)),
        type: tx.type,
        description: tx.description,
        orderId: tx.payment?.orderId || null,
        createdAt: tx.createdAt,
        metadata: tx.metadata,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getSettlementSummary() {
    const range = buildAdminDateRange({});
    const kpis = await computeAdminFinancialKpis(this.prisma, range);

    const [
      escrowHeldAgg,
      storeBalancesAgg,
      agentBalancesAgg,
      platformWallet,
      completedWithdrawalsAgg,
      lastSettlement,
    ] = await Promise.all([
      this.prisma.escrowTransaction.aggregate({
        where: { status: 'HELD' },
        _sum: { merchantAmount: true },
      }),
      this.prisma.store.aggregate({
        _sum: { balance: true, pendingBalance: true, frozenBalance: true },
      }),
      this.prisma.store.aggregate({
        where: { merchantKind: 'PLATFORM_AGENT' },
        _sum: { balance: true, pendingBalance: true, frozenBalance: true },
      }),
      this.prisma.platformWallet.findFirst(),
      this.prisma.withdrawalRequest.aggregate({
        where: { status: { in: ['TRANSFERRED', 'COMPLETED'] } },
        _sum: { amount: true },
      }),
      this.prisma.financialSettlement.findFirst({
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    let stripeBalance: number | null = null;
    try {
      stripeBalance = await this.stripeService.getPlatformBalance();
    } catch {
      stripeBalance = null;
    }

    const escrowHeld = roundMoney(Number(escrowHeldAgg._sum.merchantAmount || 0));
    const transferable = roundMoney(
      Number(storeBalancesAgg._sum.balance || 0) +
        Number(platformWallet?.commissionBalance || 0),
    );
    const transferred = roundMoney(Number(completedWithdrawalsAgg._sum.amount || 0));
    const agentHeldOnPlatformStripe = roundMoney(
      Number(agentBalancesAgg._sum.balance || 0) +
        Number(agentBalancesAgg._sum.pendingBalance || 0) +
        Number(agentBalancesAgg._sum.frozenBalance || 0),
    );

    return {
      stripeBalance,
      escrowHeld,
      transferable,
      transferred,
      agentHeldOnPlatformStripe,
      agentCashNote:
        'Agent wallet cash stays on the platform Stripe account and remains a merchant liability, not platform profit.',
      reconciliationDelta: kpis.reconciliationDelta,
      platformCommissionBalance: kpis.platformCommissionBalance,
      pendingWithdrawals: kpis.pendingWithdrawals,
      lastSettlementAt: lastSettlement?.createdAt || null,
      lastSettlementDelta: lastSettlement
        ? roundMoney(Number(lastSettlement.reconciliationDelta))
        : null,
    };
  }

  async runSettlement(
    adminId: string,
    body: {
      notes?: string;
      reason: string;
      adminSignature?: string;
      adminName?: string;
    },
    auditContext?: { ip?: string | null },
  ) {
    if (!body.reason?.trim() || body.reason.trim().length < 10) {
      throw new BadRequestException('Settlement reason is required (min 10 characters)');
    }

    const summary = await this.getSettlementSummary();
    const snapshot = {
      ...summary,
      capturedAt: new Date().toISOString(),
    };

    const settlement = await this.prisma.financialSettlement.create({
      data: {
        stripeBalance: summary.stripeBalance ?? 0,
        escrowHeld: summary.escrowHeld,
        transferableAmount: summary.transferable,
        transferredAmount: summary.transferred,
        reconciliationDelta: summary.reconciliationDelta,
        dbSnapshot: snapshot as Prisma.InputJsonValue,
        runById: adminId,
        notes: body.notes || null,
      },
    });

    await this.auditLogs.logFinancialAction({
      entity: 'FINANCIAL',
      action: 'FINANCIAL_SETTLEMENT_RUN',
      actorType: ActorType.ADMIN,
      actorId: adminId,
      actorName: body.adminName,
      reason: body.reason.trim(),
      metadata: {
        settlementId: settlement.id,
        adminSignature: body.adminSignature,
        reconciliationDelta: summary.reconciliationDelta,
        ip: auditContext?.ip ?? null,
        beforeData: null,
        afterData: snapshot,
      },
    });

    return {
      success: true,
      message: 'Settlement snapshot recorded successfully',
      settlement,
      summary,
    };
  }

  async getSettlementHistory(limit = 5) {
    const rows = await this.prisma.financialSettlement.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(50, Math.max(1, limit)),
      include: {
        runBy: { select: { id: true, name: true, email: true } },
      },
    });
    return {
      data: rows.map((r) => ({
        id: r.id,
        reconciliationDelta: roundMoney(Number(r.reconciliationDelta)),
        escrowHeld: roundMoney(Number(r.escrowHeld)),
        transferableAmount: roundMoney(Number(r.transferableAmount)),
        transferredAmount: roundMoney(Number(r.transferredAmount)),
        notes: r.notes,
        createdAt: r.createdAt,
        runBy: r.runBy?.name || r.runBy?.email || r.runById,
      })),
    };
  }

  async getFinancialAdjustments(filters?: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
    const skip = (page - 1) * limit;

    const search = normalizeSearchQuery(filters?.search);
    let baseWhere: Prisma.FinancialAdjustmentWhereInput = {};
    if (search) {
      const or: Prisma.FinancialAdjustmentWhereInput[] = [
        { adjustmentNumber: { contains: search, mode: 'insensitive' } },
        { reason: { contains: search, mode: 'insensitive' } },
      ];
      const [userIds, orderIds] = await Promise.all([
        resolveUserIds(this.prisma, search),
        resolveOrderIds(this.prisma, search),
      ]);
      if (userIds.length) or.push({ targetUserId: { in: userIds } });
      if (orderIds.length) or.push({ orderId: { in: orderIds } });
      baseWhere = or.length ? { OR: or } : { id: 'none' };
    }

    const [rows, total] = await Promise.all([
      this.prisma.financialAdjustment.findMany({
        where: baseWhere,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.financialAdjustment.count({ where: baseWhere }),
    ]);

    return {
      data: rows.map((row) => ({
        ...row,
        amount: roundMoney(Number(row.amount)),
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async createFinancialAdjustment(
    adminId: string,
    body: {
      type: 'CREDIT' | 'DEBIT';
      amount: number;
      reason: string;
      invoiceId?: string;
      orderId?: string;
      targetUserId?: string;
      targetStoreId?: string;
      currency?: string;
    },
  ) {
    if (!body.amount || body.amount <= 0) {
      throw new BadRequestException('Amount must be positive');
    }
    if (!body.reason?.trim()) {
      throw new BadRequestException('Reason is required');
    }

    const adjustmentNumber = `ADJ-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const adjustment = await tx.financialAdjustment.create({
        data: {
          adjustmentNumber,
          type: body.type,
          amount: body.amount,
          currency: body.currency || 'AED',
          reason: body.reason.trim(),
          invoiceId: body.invoiceId || null,
          orderId: body.orderId || null,
          targetUserId: body.targetUserId || null,
          targetStoreId: body.targetStoreId || null,
          createdById: adminId,
          metadata: {},
        },
      });

      if (body.targetUserId) {
        // Lock the row to prevent concurrent adjustments racing the solvency check.
        await tx.$executeRaw`SELECT id FROM users WHERE id = ${body.targetUserId}::uuid FOR UPDATE`;
        const user = await tx.user.findUnique({ where: { id: body.targetUserId } });
        if (!user) throw new NotFoundException('Target user not found');

        const delta = body.type === 'CREDIT' ? body.amount : -body.amount;
        if (body.type === 'DEBIT' && Number(user.customerBalance || 0) < body.amount) {
          throw new BadRequestException('Insufficient balance for debit adjustment');
        }
        const updated = await tx.user.update({
          where: { id: body.targetUserId },
          data: { customerBalance: { increment: delta } },
        });

        await tx.walletTransaction.create({
          data: {
            userId: body.targetUserId,
            role: 'CUSTOMER',
            type: body.type === 'CREDIT' ? 'CREDIT' : 'DEBIT',
            transactionType: 'ADJUSTMENT',
            amount: body.amount,
            description: `Financial adjustment: ${body.reason}`,
            balanceAfter: Number(updated.customerBalance),
            metadata: { adjustmentId: adjustment.id },
          },
        });
      } else if (body.targetStoreId) {
        await tx.$executeRaw`SELECT id FROM stores WHERE id = ${body.targetStoreId}::uuid FOR UPDATE`;
        const store = await tx.store.findUnique({ where: { id: body.targetStoreId } });
        if (!store) throw new NotFoundException('Target store not found');

        const delta = body.type === 'CREDIT' ? body.amount : -body.amount;
        if (body.type === 'DEBIT' && Number(store.balance || 0) < body.amount) {
          throw new BadRequestException('Insufficient balance for debit adjustment');
        }
        const updated = await tx.store.update({
          where: { id: body.targetStoreId },
          data: { balance: { increment: delta } },
        });

        await tx.walletTransaction.create({
          data: {
            userId: store.ownerId,
            role: 'VENDOR',
            type: body.type === 'CREDIT' ? 'CREDIT' : 'DEBIT',
            transactionType: 'ADJUSTMENT',
            amount: body.amount,
            description: `Financial adjustment: ${body.reason}`,
            balanceAfter: Number(updated.balance),
            metadata: { adjustmentId: adjustment.id, storeId: store.id },
          },
        });
      }

      return adjustment;
    });

    await this.auditLogs.logAction({
      entity: 'FINANCIAL',
      action: 'FINANCIAL_ADJUSTMENT_CREATED',
      actorType: ActorType.ADMIN,
      actorId: adminId,
      orderId: body.orderId,
      metadata: {
        adjustmentId: result.id,
        adjustmentNumber: result.adjustmentNumber,
        type: body.type,
        amount: body.amount,
        beforeData: null,
        afterData: result,
      },
    });

    return { ...result, amount: roundMoney(Number(result.amount)) };
  }

  async listPlatformReconciliations(role?: string) {
    if (role && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Admin only');
    }
    const rows = await this.prisma.financialAdjustment.findMany({
      where: { metadata: { path: ['affectsPlatformProfit'], equals: true } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        adjustmentNumber: true,
        type: true,
        amount: true,
        reason: true,
        metadata: true,
        createdAt: true,
      },
    });
    return { data: rows.filter((row) => metadataAffectsPlatformProfit(row.metadata)).map(publicReconciliation) };
  }

  async createPlatformReconciliation(
    adminId: string,
    role: string | undefined,
    body: {
      type: 'CREDIT' | 'DEBIT';
      amount: number;
      reason: string;
      notes: string;
      signerName: string;
      acknowledged: boolean;
      idempotencyKey: string;
    },
  ) {
    if (role && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Admin only');
    }
    if (body.acknowledged !== true) {
      throw new BadRequestException('Acknowledgement is required');
    }
    const amount = reconciliationCents(body.amount);
    if (amount == null) {
      throw new BadRequestException('Amount must be between 0.01 and 1000000 with two decimal places');
    }
    const reason = body.reason.trim();
    const notes = body.notes.trim();
    const signerName = normalizeSignerName(body.signerName);
    const idempotencyKey = body.idempotencyKey.trim();
    if (reason.length < 10 || reason.length > 500) {
      throw new BadRequestException('Reason must be 10 to 500 characters');
    }
    if (notes.length < 10 || notes.length > 1000) {
      throw new BadRequestException('Notes must be 10 to 1000 characters');
    }
    if (idempotencyKey.length < 8 || idempotencyKey.length > 80 || /[\u0000-\u001f\u007f]/.test(idempotencyKey)) {
      throw new BadRequestException('Invalid confirmation key');
    }
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { name: true, role: true, status: true },
    });
    const dbRole = String(admin?.role || '');
    if (!admin || (dbRole !== 'ADMIN' && dbRole !== 'SUPER_ADMIN') || admin.status === 'SUSPENDED' || admin.status === 'BLOCKED') {
      throw new ForbiddenException('Admin only');
    }
    if (!signerNamesMatch(admin.name, signerName)) {
      throw new BadRequestException('Signer name must match the admin account name');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(87201621, hashtext(${idempotencyKey}))`;
      const existing = await tx.financialAdjustment.findFirst({
        where: {
          AND: [
            { metadata: { path: ['idempotencyKey'], equals: idempotencyKey } },
            { metadata: { path: ['affectsPlatformProfit'], equals: true } },
          ],
        },
      });
      if (existing) {
        if (!reconciliationIntentMatches(existing, { type: body.type, amount, reason, notes, signerName })) {
          throw new ConflictException('This confirmation key was already used for a different entry');
        }
        return existing;
      }

      const adjustment = await tx.financialAdjustment.create({
        data: {
          adjustmentNumber: `PRC-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`,
          type: body.type,
          amount,
          currency: 'AED',
          reason,
          createdById: adminId,
          metadata: {
            affectsPlatformProfit: true,
            notes,
            signerName,
            acknowledgedAt: new Date().toISOString(),
            idempotencyKey,
          },
        },
      });

      await this.auditLogs.logAction({
        entity: 'FINANCIAL',
        action: 'PLATFORM_RECONCILIATION_CREATED',
        actorType: ActorType.ADMIN,
        actorId: adminId,
        actorName: normalizeSignerName(admin.name),
        reason,
        metadata: {
          adjustmentId: adjustment.id,
          adjustmentNumber: adjustment.adjustmentNumber,
          type: body.type,
          amount,
          signerName,
        },
      }, tx);

      return adjustment;
    });

    return publicReconciliation(result);
  }

  async getFinancialAudit(filters?: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
    const skip = (page - 1) * limit;

    const search = normalizeSearchQuery(filters?.search);
    let baseWhere: Prisma.AuditLogWhereInput = { entity: 'FINANCIAL' };
    if (search) {
      const or: Prisma.AuditLogWhereInput[] = [
        { action: { contains: search, mode: 'insensitive' } },
        { actorName: { contains: search, mode: 'insensitive' } },
        { reason: { contains: search, mode: 'insensitive' } },
      ];
      const userIds = await resolveUserIds(this.prisma, search);
      if (userIds.length) or.push({ actorId: { in: userIds } });
      baseWhere = mergeWhereWithSearch(baseWhere, { OR: or });
    }

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: baseWhere,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where: baseWhere }),
    ]);

    return {
      data: logs.map((log) => {
        const meta = (log.metadata || {}) as Record<string, unknown>;
        return {
          id: log.id,
          userName: log.actorName || log.actorId || 'System',
          action: log.action,
          beforeData: meta.beforeData ?? log.previousState ?? null,
          afterData: meta.afterData ?? log.newState ?? null,
          timestamp: log.timestamp,
          ip: meta.ip ?? null,
          reason: log.reason,
          orderId: log.orderId,
          metadata: log.metadata,
        };
      }),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getFinancialReport(
    reportId: string,
    filters?: { startDate?: string; endDate?: string; limit?: number; period?: 'monthly' | 'quarterly' | 'yearly'; format?: string },
  ) {
    const resolvedId = (REPORT_ID_ALIASES[reportId] ?? reportId) as CoreReportId;
    const coreIds: CoreReportId[] = [
      'sales-summary',
      'commission-summary',
      'refund-summary',
      'withdrawal-summary',
      'escrow-summary',
      'penalty-summary',
      'seller-earnings',
      'customer-spending',
      'platform-revenue',
      'reconciliation',
      'daily-transactions',
      'shipping-collected',
    ];
    if (!coreIds.includes(resolvedId)) {
      throw new NotFoundException(`Unknown report type: ${reportId}`);
    }

    const range = buildAdminDateRange(filters);
    const limit = Math.min(500, Number(filters?.limit) || 100);
    const dateFilter = range.startDate || range.endDate
      ? {
          ...(range.startDate ? { gte: range.startDate } : {}),
          ...(range.endDate ? { lte: range.endDate } : {}),
        }
      : undefined;

    const base = { reportId, requestedReportId: reportId, generatedAt: new Date().toISOString() };

    switch (resolvedId) {
      case 'sales-summary': {
        const [kpis, trend] = await Promise.all([
          computeAdminFinancialKpis(this.prisma, range),
          computeSalesTrend(this.prisma, range),
        ]);
        const rows = (trend || []).map((t: { date?: string; total?: number; count?: number }) => ({
          date: t.date,
          total: t.total,
          count: t.count,
        }));
        return {
          ...base,
          summary: {
            totalSales: kpis.totalSales,
            grossCommission: kpis.grossCommission,
            platformReconciliation: kpis.manualPlatformAdjustment,
            netCommission: kpis.netCommission,
          },
          rows,
          kpis,
          trend,
        };
      }
      case 'commission-summary': {
        const kpis = await computeAdminFinancialKpis(this.prisma, range);
        const isGatewayOnly = reportId === 'gateway-fees';
        const rows = await this.prisma.paymentTransaction.findMany({
          where: {
            status: 'SUCCESS',
            ...(dateFilter ? { createdAt: dateFilter } : {}),
          },
          select: {
            id: true,
            orderId: true,
            commission: true,
            gatewayFee: true,
            totalAmount: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        });
        return {
          ...base,
          summary: isGatewayOnly
            ? { gatewayFees: kpis.gatewayFees }
            : {
                grossCommission: kpis.grossCommission,
                platformReconciliation: kpis.manualPlatformAdjustment,
                netCommission: kpis.netCommission,
                gatewayFees: kpis.gatewayFees,
              },
          rows: rows.map((r) => ({
            id: r.id,
            orderId: r.orderId,
            commission: roundMoney(Number(r.commission)),
            gatewayFee: roundMoney(Number(r.gatewayFee || 0)),
            totalAmount: roundMoney(Number(r.totalAmount)),
            createdAt: r.createdAt,
          })),
        };
      }
      case 'refund-summary': {
        const kpis = await computeAdminFinancialKpis(this.prisma, range);
        const rows = await this.prisma.returnRequest.findMany({
          where: dateFilter ? { createdAt: dateFilter } : {},
          select: {
            id: true,
            orderId: true,
            status: true,
            refundAmount: true,
            finalCustomerRefundAmount: true,
            finalRefundDecision: true,
            refundExecutionStatus: true,
            netRefundAmount: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        });
        return {
          ...base,
          summary: {
            totalRefunds: kpis.totalRefunds,
            fullRefunds: kpis.fullRefunds,
            partialRefunds: kpis.partialRefunds,
          },
          rows: rows.map((r) => ({
            id: r.id,
            orderId: r.orderId,
            status: r.status,
            refundAmount: roundMoney(
              Number(r.finalCustomerRefundAmount || r.refundAmount || 0),
            ),
            netRefundAmount: roundMoney(Number(r.netRefundAmount || 0)),
            finalRefundDecision: r.finalRefundDecision || null,
            refundExecutionStatus: r.refundExecutionStatus || 'NOT_REQUIRED',
            createdAt: r.createdAt,
          })),
        };
      }
      case 'withdrawal-summary': {
        const rows = await this.prisma.withdrawalRequest.findMany({
          where: dateFilter ? { createdAt: dateFilter } : {},
          include: {
            store: { select: { name: true } },
            user: { select: { name: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        });
        const totals = await this.prisma.withdrawalRequest.groupBy({
          by: ['status'],
          where: dateFilter ? { createdAt: dateFilter } : {},
          _sum: { amount: true },
          _count: { id: true },
        });
        const byStatus = Object.fromEntries(
          totals.map((t) => [
            t.status,
            {
              amount: roundMoney(Number(t._sum.amount || 0)),
              count: t._count.id,
            },
          ]),
        );
        return {
          ...base,
          summary: {
            totalAmount: roundMoney(
              totals.reduce((sum, t) => sum + Number(t._sum.amount || 0), 0),
            ),
            totalCount: totals.reduce((sum, t) => sum + t._count.id, 0),
            pendingAmount: byStatus.PENDING?.amount ?? 0,
            pendingCount: byStatus.PENDING?.count ?? 0,
            approvedAmount: byStatus.APPROVED?.amount ?? 0,
            approvedCount: byStatus.APPROVED?.count ?? 0,
            transferredAmount:
              (byStatus.TRANSFERRED?.amount ?? 0) + (byStatus.COMPLETED?.amount ?? 0),
            transferredCount:
              (byStatus.TRANSFERRED?.count ?? 0) + (byStatus.COMPLETED?.count ?? 0),
            rejectedAmount: byStatus.REJECTED?.amount ?? 0,
            rejectedCount: byStatus.REJECTED?.count ?? 0,
          },
          rows: rows.map((r) => ({
            id: r.id,
            role: r.role,
            target: r.store?.name || r.user?.name || r.user?.email,
            amount: roundMoney(Number(r.amount)),
            status: r.status,
            payoutMethod: r.payoutMethod,
            createdAt: r.createdAt,
          })),
        };
      }
      case 'escrow-summary': {
        const grouped = await this.prisma.escrowTransaction.groupBy({
          by: ['status'],
          where: dateFilter ? { createdAt: dateFilter } : {},
          _sum: { merchantAmount: true, commissionAmount: true },
          _count: { id: true },
        });
        const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g]));
        const held = byStatus.HELD;
        const released = byStatus.RELEASED;
        return {
          ...base,
          summary: {
            heldMerchantAmount: roundMoney(Number(held?._sum.merchantAmount || 0)),
            heldCommissionAmount: roundMoney(Number(held?._sum.commissionAmount || 0)),
            heldCount: held?._count.id ?? 0,
            releasedMerchantAmount: roundMoney(Number(released?._sum.merchantAmount || 0)),
            releasedCommissionAmount: roundMoney(Number(released?._sum.commissionAmount || 0)),
            releasedCount: released?._count.id ?? 0,
          },
          rows: grouped.map((g) => ({
            status: g.status,
            merchantAmount: roundMoney(Number(g._sum.merchantAmount || 0)),
            commissionAmount: roundMoney(Number(g._sum.commissionAmount || 0)),
            count: g._count.id,
          })),
        };
      }
      case 'penalty-summary': {
        const agg = await this.prisma.walletTransaction.aggregate({
          where: {
            transactionType: { equals: 'penalty', mode: 'insensitive' },
            ...(dateFilter ? { createdAt: dateFilter } : {}),
          },
          _sum: { amount: true },
          _count: { id: true },
        });
        const rows = await this.prisma.walletTransaction.findMany({
          where: {
            transactionType: { equals: 'penalty', mode: 'insensitive' },
            ...(dateFilter ? { createdAt: dateFilter } : {}),
          },
          include: { user: { select: { name: true, email: true } } },
          orderBy: { createdAt: 'desc' },
          take: limit,
        });
        return {
          ...base,
          summary: {
            totalPenalties: roundMoney(Number(agg._sum.amount || 0)),
            count: agg._count.id,
          },
          rows: rows.map((r) => ({
            id: r.id,
            user: r.user?.name || r.user?.email,
            amount: roundMoney(Number(r.amount)),
            transactionType: r.transactionType,
            createdAt: r.createdAt,
          })),
        };
      }
      case 'seller-earnings': {
        const earners = await computeTopEarners(this.prisma, range, limit);
        return { ...base, rows: earners };
      }
      case 'customer-spending': {
        const spenders = await computeTopSpenders(this.prisma, range, limit);
        return { ...base, rows: spenders };
      }
      case 'platform-revenue': {
        const kpis = await computeAdminFinancialKpis(this.prisma, range);
        // Single source of truth — avoid diverging recomputation vs KPI cards
        const platformCommissions = kpis.grossCommission;
        const loyaltyReferralExpenses = roundMoney(
          Number(kpis.loyaltyCashbackPaid || 0) + Number(kpis.referralPaidOut || 0),
        );
        const commissionRefunds = roundMoney(Number(kpis.commissionRefunds || 0));
        const paymentGatewayFees = roundMoney(Number(kpis.paymentGatewayFees || 0));
        const netPlatformRevenue = roundMoney(Number(kpis.netPlatformRevenue || 0));
        const platformReconciliation = roundMoney(Number(kpis.manualPlatformAdjustment || 0));
        const netPlatformPosition = roundMoney(Number(kpis.netPlatformPosition || 0));
        return {
          ...base,
          summary: {
            platformCommissions,
            loyaltyReferralExpenses,
            commissionRefunds,
            paymentGatewayFees,
            platformReconciliation,
            netPlatformRevenue,
            netPlatformPosition,
            periodStart: range.startDate,
            periodEnd: range.endDate,
          },
          rows: [
            {
              metric: 'platformCommissions',
              label: 'platformCommissions',
              amount: platformCommissions,
            },
            {
              metric: 'loyaltyReferralExpenses',
              label: 'loyaltyReferralExpenses',
              amount: loyaltyReferralExpenses,
            },
            {
              metric: 'commissionRefunds',
              label: 'commissionRefunds',
              amount: commissionRefunds,
            },
            {
              metric: 'paymentGatewayFees',
              label: 'paymentGatewayFees',
              amount: paymentGatewayFees,
            },
            {
              metric: 'platformReconciliation',
              label: 'platformReconciliation',
              amount: platformReconciliation,
            },
            {
              metric: 'netPlatformRevenue',
              label: 'netPlatformRevenue',
              amount: netPlatformRevenue,
            },
            {
              metric: 'netPlatformPosition',
              label: 'netPlatformPosition',
              amount: netPlatformPosition,
            },
          ],
        };
      }
      case 'reconciliation': {
        const recon = await this.getSettlementSummary();
        return {
          ...base,
          summary: {
            stripeBalance: recon.stripeBalance,
            escrowHeld: recon.escrowHeld,
            transferable: recon.transferable,
            transferred: recon.transferred,
            agentHeldOnPlatformStripe: recon.agentHeldOnPlatformStripe,
            reconciliationDelta: recon.reconciliationDelta,
            platformCommissionBalance: recon.platformCommissionBalance,
            pendingWithdrawals: recon.pendingWithdrawals,
            lastSettlementAt: recon.lastSettlementAt,
            lastSettlementDelta: recon.lastSettlementDelta,
          },
          rows: [
            {
              stripeBalance: recon.stripeBalance,
              escrowHeld: recon.escrowHeld,
              transferable: recon.transferable,
              transferred: recon.transferred,
              reconciliationDelta: recon.reconciliationDelta,
            },
          ],
        };
      }
      case 'daily-transactions': {
        const trend = await computeSalesTrend(this.prisma, range);
        const kpis = await computeAdminFinancialKpis(this.prisma, range);
        const rows = (trend || []).map((t: { date?: string; grossSales?: number }) => ({
          date: t.date,
          total: t.grossSales,
        }));
        return {
          ...base,
          summary: {
            dailyTxCount: kpis.dailyTxCount,
            monthlyTxCount: kpis.monthlyTxCount,
            shippingCollected: kpis.shippingCollected,
          },
          rows,
          trend,
        };
      }
      case 'shipping-collected': {
        const [shippingTrend, kpis] = await Promise.all([
          computeShippingTrend(this.prisma, range),
          computeAdminFinancialKpis(this.prisma, range),
        ]);
        const rows = (shippingTrend || []).map((t) => ({
          date: t.date,
          shippingCollected: t.shippingCollected,
          count: t.count,
        }));
        return {
          ...base,
          summary: {
            shippingCollected: kpis.shippingCollected,
            rowCount: rows.length,
            paymentCount: rows.reduce((s, r) => s + Number(r.count || 0), 0),
          },
          rows,
          trend: shippingTrend,
        };
      }
      default:
        throw new NotFoundException(`Unknown report type: ${reportId}`);
    }
  }

  async getFinancialSettings() {
    const config = await this.financialConfig.getConfig();
    const withdrawalLimits = await this.prisma.platformSettings.findUnique({
      where: { settingKey: 'withdrawal_limits' },
    });
    return {
      financial: {
        commissionRate: config.commissionRatePercent,
        minCommission: config.minCommissionAed,
        gatewayFeePercent: config.gatewayFeePercent,
        gatewayFeeFixedAed: config.gatewayFeeFixedAed,
        escrowHoldHoursCustomer: config.escrowHoldHoursCustomer,
        escrowHoldHoursMerchant: config.escrowHoldHoursMerchant,
        payoutDelayDaysMerchant: config.payoutDelayDaysMerchant,
        payoutDelayDaysCustomer: config.payoutDelayDaysCustomer,
        loyaltyPointsRate: config.loyaltyPointsRate,
        minWithdrawalCustomer: config.minWithdrawalCustomer,
        minWithdrawalMerchant: config.minWithdrawalMerchant,
        supportedCurrencies: config.supportedCurrencies,
        currencyActivatedAt: config.currencyActivatedAt,
        loyaltyTiers: config.loyaltyTiers,
        customerTierThresholds: config.customerTierThresholds,
        storeLoyaltyTiers: config.storeLoyaltyTiers,
        stripeConnectEnabled: config.stripeConnectEnabled,
        disputeWithdrawalHoldEnabled: config.disputeWithdrawalHoldEnabled,
        disputeWithdrawalHoldPercent: config.disputeWithdrawalHoldPercent,
      },
      withdrawalLimits: withdrawalLimits?.settingValue ?? null,
    };
  }

  async updateFinancialSettings(
    adminId: string,
    financial: Record<string, unknown>,
    auditContext?: { ip?: string | null },
  ) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      select: { role: true },
    });
    if (String(admin?.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only SUPER_ADMIN can update financial settings');
    }

    const reason = String(financial.reason || '').trim();
    if (reason.length < 10) {
      throw new BadRequestException('Financial audit reason is required (min 10 characters)');
    }
    const { reason: _r, adminName, adminSignature, ...financialFields } = financial;

    if (financialFields.gatewayFeePercent !== undefined) {
      const pct = Number(financialFields.gatewayFeePercent);
      if (!Number.isFinite(pct) || pct < 0 || pct > 10) {
        throw new BadRequestException('gatewayFeePercent must be between 0 and 10');
      }
      financialFields.gatewayFeePercent = pct;
    }
    if (financialFields.gatewayFeeFixedAed !== undefined) {
      const fixed = Number(financialFields.gatewayFeeFixedAed);
      if (!Number.isFinite(fixed) || fixed < 0 || fixed > 50) {
        throw new BadRequestException('gatewayFeeFixedAed must be between 0 and 50');
      }
      financialFields.gatewayFeeFixedAed = fixed;
    }
    if (financialFields.refundFeePercent !== undefined) {
      const refundPct = Number(financialFields.refundFeePercent);
      if (!Number.isFinite(refundPct) || refundPct < 0 || refundPct > 20) {
        throw new BadRequestException('refundFeePercent must be between 0 and 20');
      }
      financialFields.refundFeePercent = refundPct;
    }
    if (financialFields.disputeWithdrawalHoldEnabled !== undefined) {
      financialFields.disputeWithdrawalHoldEnabled =
        financialFields.disputeWithdrawalHoldEnabled === true;
    }
    if (financialFields.disputeWithdrawalHoldPercent !== undefined) {
      const holdPct = Number(financialFields.disputeWithdrawalHoldPercent);
      if (!Number.isFinite(holdPct) || holdPct < 0 || holdPct > 90) {
        throw new BadRequestException('disputeWithdrawalHoldPercent must be between 0 and 90');
      }
      financialFields.disputeWithdrawalHoldPercent = Math.round(holdPct);
    }

    const existing = await this.prisma.platformSettings.findUnique({
      where: { settingKey: 'system_config' },
    });
    const currentValue = (existing?.settingValue as Record<string, unknown>) ?? {};
    const beforeFinancial = (currentValue.financial as Record<string, unknown>) ?? {};
    const prevStripeEnabled = beforeFinancial.stripeConnectEnabled === true;

    const prevCurrencies = Array.isArray(beforeFinancial.supportedCurrencies)
      ? (beforeFinancial.supportedCurrencies as string[])
      : ['AED'];
    const nextCurrencies = Array.isArray(financialFields.supportedCurrencies)
      ? (financialFields.supportedCurrencies as string[])
      : prevCurrencies;
    const prevActivated =
      typeof beforeFinancial.currencyActivatedAt === 'object' &&
      beforeFinancial.currencyActivatedAt !== null
        ? { ...(beforeFinancial.currencyActivatedAt as Record<string, string>) }
        : { AED: new Date(0).toISOString() };
    const currencyActivatedAt = { ...prevActivated };
    for (const code of nextCurrencies) {
      if (!prevCurrencies.includes(code)) {
        currencyActivatedAt[code] = new Date().toISOString();
      }
    }

    const nextFinancial: Record<string, unknown> = {
      ...beforeFinancial,
      ...financialFields,
      supportedCurrencies: nextCurrencies,
      currencyActivatedAt,
    };

    const customerMin = Number(
      nextFinancial.minWithdrawalCustomer ?? beforeFinancial.minWithdrawalCustomer ?? 100,
    );
    const merchantMin = Number(
      nextFinancial.minWithdrawalMerchant ?? beforeFinancial.minWithdrawalMerchant ?? 100,
    );

    // Keep loyalty/store tier floors in sync so stale withdrawalMin:100 cannot override
    // the platform minimum the admin just saved.
    const loyaltyTiers = {
      ...((beforeFinancial.loyaltyTiers as Record<string, any>) || {}),
      ...((nextFinancial.loyaltyTiers as Record<string, any>) || {}),
    };
    for (const key of Object.keys(loyaltyTiers)) {
      loyaltyTiers[key] = {
        ...(loyaltyTiers[key] || {}),
        withdrawalMin: customerMin,
      };
    }
    nextFinancial.loyaltyTiers = loyaltyTiers;

    const storeLoyaltyTiers = {
      ...((beforeFinancial.storeLoyaltyTiers as Record<string, any>) || {}),
      ...((nextFinancial.storeLoyaltyTiers as Record<string, any>) || {}),
    };
    for (const key of Object.keys(storeLoyaltyTiers)) {
      storeLoyaltyTiers[key] = {
        ...(storeLoyaltyTiers[key] || {}),
        withdrawalMin: merchantMin,
      };
    }
    nextFinancial.storeLoyaltyTiers = storeLoyaltyTiers;

    await this.prisma.platformSettings.upsert({
      where: { settingKey: 'system_config' },
      update: {
        settingValue: { ...currentValue, financial: nextFinancial } as Prisma.InputJsonValue,
      },
      create: {
        settingKey: 'system_config',
        settingValue: { financial: nextFinancial } as Prisma.InputJsonValue,
      },
    });

    const withdrawalRow = await this.prisma.platformSettings.findUnique({
      where: { settingKey: 'withdrawal_limits' },
    });
    const prevLimits = (withdrawalRow?.settingValue as Record<string, unknown>) ?? {};
    const nextLimits = {
      ...prevLimits,
      min: customerMin,
      customerMin,
      merchantMin,
    };
    await this.prisma.platformSettings.upsert({
      where: { settingKey: 'withdrawal_limits' },
      update: { settingValue: nextLimits as Prisma.InputJsonValue },
      create: { settingKey: 'withdrawal_limits', settingValue: nextLimits as Prisma.InputJsonValue },
    });

    this.financialConfig.invalidateCache();

    const nextStripeEnabled = nextFinancial.stripeConnectEnabled === true;
    if (prevStripeEnabled !== nextStripeEnabled) {
      await this.broadcastStripeConnectToggle(nextStripeEnabled);
      await this.auditLogs.logFinancialAction({
        entity: 'FINANCIAL',
        action: 'STRIPE_CONNECT_TOGGLED',
        actorType: ActorType.ADMIN,
        actorId: adminId,
        actorName: typeof adminName === 'string' ? adminName : undefined,
        reason,
        metadata: {
          adminSignature,
          ip: auditContext?.ip ?? null,
          enabled: nextStripeEnabled,
        },
      });
    }

    await this.auditLogs.logFinancialAction({
      entity: 'FINANCIAL',
      action: 'UPDATE_FINANCIAL_SETTINGS',
      actorType: ActorType.ADMIN,
      actorId: adminId,
      actorName: typeof adminName === 'string' ? adminName : undefined,
      reason,
      metadata: {
        adminSignature,
        ip: auditContext?.ip ?? null,
        beforeData: beforeFinancial,
        afterData: nextFinancial,
      },
    });

    return this.getFinancialSettings();
  }

  private async broadcastStripeConnectToggle(enabled: boolean) {
    const batchSize = 200;
    let skip = 0;
    for (;;) {
      const users = await this.prisma.user.findMany({
        where: { role: { in: ['CUSTOMER', 'VENDOR'] } },
        select: { id: true, role: true },
        skip,
        take: batchSize,
        orderBy: { createdAt: 'asc' },
      });
      if (!users.length) break;

      for (const user of users) {
        await this.notifications.create({
          recipientId: user.id,
          recipientRole: user.role,
          type: 'SYSTEM',
          titleAr: enabled ? 'تم تفعيل Stripe Connect' : 'تم إيقاف Stripe Connect',
          titleEn: enabled ? 'Stripe Connect Enabled' : 'Stripe Connect Disabled',
          messageAr: enabled
            ? 'يمكنك الآن اختيار Stripe Connect كطريقة سحب أسرع من إعدادات المحفظة.'
            : 'تم إيقاف خيار Stripe Connect. السحب متاح عبر التحويل البنكي فقط.',
          messageEn: enabled
            ? 'You can now choose Stripe Connect as a faster payout method in your wallet settings.'
            : 'Stripe Connect has been disabled. Withdrawals are available via bank transfer only.',
          metadata: { type: 'STRIPE_CONNECT_TOGGLED', enabled },
        });
      }

      skip += batchSize;
      if (users.length < batchSize) break;
    }
  }
  async assertCanExportFinancialReports(userId: string, role: string) {
    if (String(role || '').toUpperCase() === 'SUPER_ADMIN') return;
    const perm = await this.prisma.adminPermission.findUnique({ where: { userId } });
    const billing = ((perm?.permissions ?? {}) as any)?.billing;
    const allowed =
      !!perm?.isActive &&
      (billing?.EXPORT_FINANCIALS === true ||
        billing?.EXPORT_REPORTS === true ||
        billing?.actions?.EXPORT_FINANCIALS === true ||
        billing?.actions?.EXPORT_REPORTS === true);
    if (!allowed) {
      throw new ForbiddenException(
        'Access Denied: Missing EXPORT_FINANCIALS/EXPORT_REPORTS for billing',
      );
    }
  }

  async exportFinancialReportFile(
    reportId: string,
    filters: {
      startDate?: string;
      endDate?: string;
      period?: 'monthly' | 'quarterly' | 'yearly';
      lang?: string;
    },
    format: 'csv' | 'xlsx' | 'pdf',
    res: import('express').Response,
  ) {
    if (format === 'pdf') {
      throw new BadRequestException(
        'PDF exports are generated client-side from the Reports tab. Use CSV or XLSX for server download.',
      );
    }

    const lang = normalizeExportLang(filters.lang);
    const report = await this.getFinancialReport(reportId, filters);
    const rows = Array.isArray((report as any).rows) ? (report as any).rows : [];
    const summary = ((report as any).summary || {}) as Record<string, unknown>;
    const filename = sanitizeExportFilename(reportId, format);

    if (format === 'csv') {
      const payload = buildStyledCsvPayload(
        reportId,
        { generatedAt: (report as any).generatedAt, summary, rows },
        filters,
        lang,
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(payload);
      return;
    }

    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'E-Tashleh Admin';
    const meta = buildExportMeta(reportId, report as any, filters, lang);
    const summaryRows = buildSummaryRows(reportId, summary, lang);
    const sampleRow = (rows[0] || {}) as Record<string, unknown>;
    const columns = getDetailColumnOrder(reportId, sampleRow);

    const summarySheet = workbook.addWorksheet(lang === 'ar' ? 'ملخص' : 'Summary');
    summarySheet.mergeCells('A1:C1');
    const titleCell = summarySheet.getCell('A1');
    titleCell.value = meta.title;
    titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GOLD_FILL } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    summarySheet.getRow(1).height = 28;

    summarySheet.getCell('A2').value = meta.platform;
    summarySheet.getCell('A3').value = `${meta.generatedAtLabel}: ${meta.generatedAt}`;
    summarySheet.getCell('A4').value = `${meta.periodLabel}: ${meta.periodText}`;

    summarySheet.getRow(6).values = [
      lang === 'ar' ? 'المؤشر' : 'Metric',
      lang === 'ar' ? 'القيمة' : 'Value',
      lang === 'ar' ? 'العملة' : 'Currency',
    ];
    summarySheet.getRow(6).eachCell((cell) => {
      cell.font = GOLD_HEADER_FONT as any;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GOLD_FILL } };
    });

    summaryRows.forEach((row, idx) => {
      const r = summarySheet.getRow(7 + idx);
      r.values = [row.label, row.value, meta.currency];
    });

    const detailsSheet = workbook.addWorksheet(lang === 'ar' ? 'التفاصيل' : 'Details');
    if (columns.length > 0) {
      detailsSheet.columns = columns.map((key) => ({
        header: resolveColumnLabel(key, lang),
        key,
        width: 22,
      }));
      const headerRow = detailsSheet.getRow(1);
      headerRow.eachCell((cell) => {
        cell.font = GOLD_HEADER_FONT as any;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GOLD_FILL } };
      });
      headerRow.height = 22;
      detailsSheet.views = [{ state: 'frozen', ySplit: 1 }];

      for (const row of rows) {
        const formatted: Record<string, string> = {};
        for (const col of columns) {
          formatted[col] = formatExportCell(col, (row as any)[col], lang);
        }
        detailsSheet.addRow(formatted);
      }
    }

    detailsSheet.getCell(`A${detailsSheet.rowCount + 2}`).value =
      `${meta.rowCountLabel}: ${rows.length}`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  }

  // ─── Shipping company obligations (carrier liability ledger) ─────────────

  async getShippingCompanyObligations(filters?: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
    const skip = (page - 1) * limit;
    const status = String(filters?.status || '').toUpperCase();
    const search = normalizeSearchQuery(filters?.search);

    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (search) {
      const orderIds = await resolveOrderIds(this.prisma, search);
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { caseId: { equals: search } },
        ...(orderIds.length ? [{ orderId: { in: orderIds } }] : []),
      ];
    }

    const prismaAny = this.prisma as any;
    const [rows, total, openAgg, platformWallet] = await Promise.all([
      prismaAny.shippingCompanyObligation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          settlements: {
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: {
              admin: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
      prismaAny.shippingCompanyObligation.count({ where }),
      prismaAny.shippingCompanyObligation.aggregate({
        where: { status: { in: ['OPEN', 'PARTIAL'] } },
        _sum: { amountRemaining: true },
        _count: { id: true },
      }),
      this.prisma.platformWallet.findFirst(),
    ]);

    return {
      data: rows.map((r: any) => ({
        id: r.id,
        caseId: r.caseId,
        caseType: r.caseType,
        orderId: r.orderId,
        orderNumber: r.orderNumber,
        amountOriginal: roundMoney(Number(r.amountOriginal)),
        amountRemaining: roundMoney(Number(r.amountRemaining)),
        amountSettled: roundMoney(Number(r.amountSettled)),
        currency: r.currency,
        status: r.status,
        shippingAmount: roundMoney(Number(r.shippingAmount)),
        stripeFeesAmount: roundMoney(Number(r.stripeFeesAmount)),
        partPriceAmount: roundMoney(Number(r.partPriceAmount || 0)),
        refundAmount: roundMoney(Number(r.refundAmount)),
        notes: r.notes,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        settlements: (r.settlements || []).map((s: any) => ({
          id: s.id,
          amount: roundMoney(Number(s.amount)),
          note: s.note,
          invoiceId: s.invoiceId,
          createdAt: s.createdAt,
          admin: s.admin?.name || s.admin?.email || s.adminId,
        })),
      })),
      pagination: { page, limit, total },
      summary: {
        totalOutstanding: roundMoney(
          Number(
            platformWallet?.shippingCompanyLiabilityBalance ??
              openAgg._sum?.amountRemaining ??
              0,
          ),
        ),
        openCount: Number(openAgg._count?.id || 0),
      },
    };
  }

  async recordShippingCompanySettlement(
    adminId: string,
    body: { obligationId: string; amount: number; note?: string },
  ) {
    const obligationId = String(body?.obligationId || '').trim();
    const amount = roundMoney(Number(body?.amount));
    if (!obligationId) throw new BadRequestException('obligationId is required');
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Settlement amount must be a positive number');
    }

    const prismaAny = this.prisma as any;

    return this.prisma.$transaction(async (tx) => {
      const txAny = tx as any;
      const obligation = await txAny.shippingCompanyObligation.findUnique({
        where: { id: obligationId },
      });
      if (!obligation) throw new NotFoundException('Shipping company obligation not found');
      if (String(obligation.status).toUpperCase() === 'SETTLED') {
        throw new BadRequestException('Obligation is already fully settled');
      }

      const remaining = roundMoney(Number(obligation.amountRemaining));
      if (amount > remaining + 0.009) {
        throw new BadRequestException(
          `Amount exceeds remaining liability (${remaining.toFixed(2)} AED)`,
        );
      }

      const newRemaining = roundMoney(Math.max(0, remaining - amount));
      const newSettled = roundMoney(Number(obligation.amountSettled) + amount);
      const newStatus =
        newRemaining <= 0.009 ? 'SETTLED' : newSettled > 0.009 ? 'PARTIAL' : 'OPEN';

      const updated = await txAny.shippingCompanyObligation.update({
        where: { id: obligationId },
        data: {
          amountRemaining: newRemaining,
          amountSettled: newSettled,
          status: newStatus,
        },
      });

      let pw = await tx.platformWallet.findFirst();
      if (!pw) {
        pw = await tx.platformWallet.create({
          data: {
            feesBalance: 0,
            commissionBalance: 0,
            totalRevenue: 0,
            shippingCompanyLiabilityBalance: 0,
          } as any,
        });
      }
      const updatedPw = await tx.platformWallet.update({
        where: { id: pw.id },
        data: {
          shippingCompanyLiabilityBalance: { decrement: amount },
        } as any,
      });

      // Clamp wallet balance if it went negative due to historical drift
      const balAfter = Math.max(
        0,
        Number((updatedPw as any).shippingCompanyLiabilityBalance || 0),
      );
      if (balAfter !== Number((updatedPw as any).shippingCompanyLiabilityBalance)) {
        await tx.platformWallet.update({
          where: { id: pw.id },
          data: { shippingCompanyLiabilityBalance: balAfter } as any,
        });
      }

      const walletTx = await tx.walletTransaction.create({
        data: {
          userId: adminId,
          role: 'SHIPPING_COMPANY',
          type: 'DEBIT',
          transactionType: 'SHIPPING_COMPANY_SETTLEMENT',
          amount,
          currency: obligation.currency || 'AED',
          description: `Shipping company settlement — case ${String(obligation.caseId).substring(0, 8)}`,
          balanceAfter: balAfter,
          metadata: {
            obligationId,
            caseId: obligation.caseId,
            caseType: obligation.caseType,
            orderId: obligation.orderId,
            note: body.note || null,
          },
        },
      });

      // Part-price portion goes to the platform (it refunded the customer). Allocated first.
      const partPriceTotal = roundMoney(Number(obligation.partPriceAmount || 0));
      const priorSettlements = await txAny.shippingCompanySettlement.findMany({
        where: { obligationId },
        select: { metadata: true },
      });
      const partAlreadyRecovered = roundMoney(
        priorSettlements.reduce(
          (sum: number, s: any) => sum + Number((s.metadata as any)?.partPriceRecovered || 0),
          0,
        ),
      );
      const partPriceRecovered = roundMoney(
        Math.max(0, Math.min(amount, partPriceTotal - partAlreadyRecovered)),
      );
      if (partPriceRecovered > 0.009) {
        await tx.walletTransaction.create({
          data: {
            userId: adminId,
            role: 'PLATFORM',
            type: 'CREDIT',
            transactionType: 'SHIPPING_COMPANY_PART_PRICE_RECOVERY',
            amount: partPriceRecovered,
            currency: obligation.currency || 'AED',
            balanceAfter: balAfter,
            description: `Part price recovered from shipping company — case ${String(obligation.caseId).substring(0, 8)}`,
            metadata: {
              obligationId,
              caseId: obligation.caseId,
              caseType: obligation.caseType,
              orderId: obligation.orderId,
              settlementWalletTxId: walletTx.id,
            },
          },
        });
      }

      // Issue a payment receipt invoice (admin-visible) for the carrier payment
      let invoiceId: string | null = null;
      const payment = await tx.paymentTransaction.findFirst({
        where: {
          orderId: obligation.orderId,
          status: { in: ['SUCCESS', 'REFUNDED', 'PARTIALLY_REFUNDED'] },
        },
        orderBy: { paidAt: 'desc' },
        select: { id: true },
      });
      if (payment?.id) {
        const master = await tx.invoice.findFirst({
          where: { paymentId: payment.id, invoiceType: 'MASTER' },
          select: { id: true, invoiceGroupId: true, currency: true },
        });
        const batchKey = `SCO-SETTLE:${obligationId}:${walletTx.id}`;
        const existingInv = await tx.invoice.findFirst({
          where: { shippingBatchKey: batchKey },
          select: { id: true },
        });
        if (!existingInv) {
          let invoiceNumber = `INV-SCO-${Date.now().toString(36).toUpperCase()}`;
          try {
            const rows = await tx.$queryRaw<{ generate_typed_invoice_number: string }[]>`
              SELECT generate_typed_invoice_number(${'SHIPPING'})
            `;
            if (rows?.[0]?.generate_typed_invoice_number) {
              invoiceNumber = rows[0].generate_typed_invoice_number;
            }
          } catch {
            /* fallback above */
          }
          const inv = await tx.invoice.create({
            data: {
              invoiceNumber,
              orderId: obligation.orderId,
              paymentId: payment.id,
              customerId: adminId,
              subtotal: partPriceRecovered,
              shipping: roundMoney(amount - partPriceRecovered),
              commission: 0,
              total: amount,
              currency: master?.currency || obligation.currency || 'AED',
              status: 'PAID',
              invoiceType: 'SHIPPING',
              invoiceGroupId: master?.invoiceGroupId || master?.id || undefined,
              parentInvoiceId: master?.id || undefined,
              shippingBatchKey: batchKey,
              partNameSnapshot: `Shipping company settlement — ${obligation.orderNumber || obligation.orderId}`,
              lineItems: [
                {
                  kind: 'SHIPPING_COMPANY_SETTLEMENT',
                  amount: roundMoney(amount - partPriceRecovered),
                  payer: 'SHIPPING_COMPANY',
                  obligationId,
                  caseId: obligation.caseId,
                  note: body.note || null,
                },
                ...(partPriceRecovered > 0.009
                  ? [
                      {
                        kind: 'SHIPPING_COMPANY_PART_PRICE_RECOVERY',
                        amount: partPriceRecovered,
                        payer: 'SHIPPING_COMPANY',
                        obligationId,
                        caseId: obligation.caseId,
                      },
                    ]
                  : []),
              ] as unknown as Prisma.InputJsonValue,
            },
          });
          invoiceId = inv.id;
        } else {
          invoiceId = existingInv.id;
        }
      }

      const settlement = await txAny.shippingCompanySettlement.create({
        data: {
          obligationId,
          amount,
          currency: obligation.currency || 'AED',
          adminId,
          note: body.note || null,
          invoiceId,
          walletTransactionId: walletTx.id,
          metadata: {
            previousRemaining: remaining,
            newRemaining,
            newStatus,
            partPriceRecovered,
          },
        },
      });

      // Mark case shipping payment PAID when fully settled
      if (newStatus === 'SETTLED') {
        const caseType = String(obligation.caseType || '').toLowerCase();
        if (caseType === 'return') {
          await tx.returnRequest
            .update({
              where: { id: obligation.caseId },
              data: {
                shippingPaymentStatus: 'PAID',
                shippingPaymentMethod: 'CARRIER_SETTLEMENT',
              } as any,
            })
            .catch(() => null);
        } else if (caseType === 'dispute') {
          await tx.dispute
            .update({
              where: { id: obligation.caseId },
              data: {
                shippingPaymentStatus: 'PAID',
                shippingPaymentMethod: 'CARRIER_SETTLEMENT',
              } as any,
            })
            .catch(() => null);
        }
      }

      await this.auditLogs.logFinancialAction({
        entity: 'FINANCIAL',
        action: 'SHIPPING_COMPANY_SETTLEMENT',
        actorType: ActorType.ADMIN,
        actorId: adminId,
        reason: body.note || 'Carrier settlement recorded',
        metadata: {
          obligationId,
          settlementId: settlement.id,
          amount,
          invoiceId,
          caseId: obligation.caseId,
          orderId: obligation.orderId,
          newStatus,
          newRemaining,
        },
      });

      return {
        success: true,
        obligation: {
          id: updated.id,
          amountRemaining: roundMoney(Number(updated.amountRemaining)),
          amountSettled: roundMoney(Number(updated.amountSettled)),
          status: updated.status,
        },
        settlement: {
          id: settlement.id,
          amount,
          invoiceId,
          walletTransactionId: walletTx.id,
        },
      };
    });
  }

  async getAgentFinanceSummary() {
    const agentWhere: Prisma.StoreWhereInput = { merchantKind: 'PLATFORM_AGENT' };
    const [activeAgents, balances, sales, pendingWithdrawals, completedWithdrawals, agents] =
      await Promise.all([
        this.prisma.store.count({
          where: { ...agentWhere, status: 'ACTIVE' },
        }),
        this.prisma.store.aggregate({
          where: agentWhere,
          _sum: { balance: true, pendingBalance: true, frozenBalance: true },
        }),
        this.prisma.paymentTransaction.aggregate({
          where: {
            status: 'SUCCESS',
            offer: { store: { merchantKind: 'PLATFORM_AGENT' } },
          },
          _sum: { unitPrice: true },
        }),
        this.prisma.withdrawalRequest.aggregate({
          where: {
            status: { in: ['PENDING', 'PROCESSING'] },
            store: { merchantKind: 'PLATFORM_AGENT' },
          },
          _sum: { amount: true },
          _count: { id: true },
        }),
        this.prisma.withdrawalRequest.aggregate({
          where: {
            status: { in: ['TRANSFERRED', 'COMPLETED'] },
            store: { merchantKind: 'PLATFORM_AGENT' },
          },
          _sum: { amount: true },
          _count: { id: true },
        }),
        this.prisma.store.findMany({
          where: agentWhere,
          select: {
            id: true,
            name: true,
            status: true,
            balance: true,
            pendingBalance: true,
            frozenBalance: true,
          },
          orderBy: { name: 'asc' },
          take: 100,
        }),
      ]);

    return {
      activeAgents,
      sales: roundMoney(Number(sales._sum.unitPrice || 0)),
      availableBalance: roundMoney(Number(balances._sum.balance || 0)),
      pendingBalance: roundMoney(Number(balances._sum.pendingBalance || 0)),
      frozenBalance: roundMoney(Number(balances._sum.frozenBalance || 0)),
      pendingWithdrawalsAmount: roundMoney(Number(pendingWithdrawals._sum.amount || 0)),
      pendingWithdrawalsCount: pendingWithdrawals._count.id,
      completedWithdrawalsAmount: roundMoney(Number(completedWithdrawals._sum.amount || 0)),
      completedWithdrawalsCount: completedWithdrawals._count.id,
      agents: agents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        status: agent.status,
        availableBalance: roundMoney(Number(agent.balance || 0)),
        pendingBalance: roundMoney(Number(agent.pendingBalance || 0)),
        frozenBalance: roundMoney(Number(agent.frozenBalance || 0)),
      })),
      accountingNote:
        'Agent balances are merchant liabilities. They are not platform profit or platform commission.',
    };
  }
}
