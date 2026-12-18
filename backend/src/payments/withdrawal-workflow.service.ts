import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ActorType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StripeService } from '../stripe/stripe.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { FinancialConfigService } from '../common/financial-config.service';
import { WITHDRAWAL_ACTIVE_STATUSES, WITHDRAWAL_STATUS } from './withdrawal-workflow.constants';
import { isStripeConnectReadyForTransfer } from './payout-account.util';
import { isPlatformAgent } from '../common/merchant-kind.util';
import {
  allocateLiabilitySettlement,
  assertWithdrawalSettlesLiabilitiesOrThrow,
  formatLiabilitiesBlockMessage,
  loadStorePendingLiabilities,
  markSettledLiabilityLinesPaid,
} from './store-settlement-liabilities.util';
import {
  balancesAfterCompletion,
  holdTopUp,
  releasableHold,
  roundMoney,
  withdrawalHasStripeMovement,
} from './withdrawal-completion.util';

export interface WithdrawalActionContext {
  adminId: string;
  adminName?: string;
  adminEmail?: string;
  adminSignature?: string;
  notes?: string;
  ip?: string | null;
  idempotencyKey?: string;
}

function maskAccount(value: string | null | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  if (raw.length <= 4) return raw;
  return `${raw.slice(0, 4)}…${raw.slice(-4)}`;
}

type WithdrawalWithRelations = Prisma.WithdrawalRequestGetPayload<{
  include: { store: { include: { owner: true } }; user: true };
}>;

@Injectable()
export class WithdrawalWorkflowService {
  private readonly logger = new Logger(WithdrawalWorkflowService.name);
  private readonly completeIdempotency = new Map<string, number>();
  private readonly IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly stripeService: StripeService,
    private readonly auditLogs: AuditLogsService,
    private readonly financialConfig: FinancialConfigService,
  ) {}

  async assertNoActiveWithdrawal(params: { userId?: string; storeId?: string }) {
    const where: Prisma.WithdrawalRequestWhereInput = {
      status: { in: [...WITHDRAWAL_ACTIVE_STATUSES] },
    };
    if (params.userId) where.userId = params.userId;
    if (params.storeId) where.storeId = params.storeId;

    const existing = await this.prisma.withdrawalRequest.findFirst({ where, select: { id: true } });
    if (existing) {
      throw new ConflictException(
        'You already have an active withdrawal request. Cancel it or wait until it is processed.',
      );
    }
  }

  async enforceCreateRateLimit(userId: string) {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const count = await this.prisma.withdrawalRequest.count({
      where: {
        createdAt: { gte: oneHourAgo },
        OR: [{ userId }, { store: { ownerId: userId } }],
      },
    });
    if (count >= 3) {
      throw new BadRequestException('Too many withdrawal requests. Please try again later.');
    }
  }

  async assertStripeConnectEnabled() {
    const config = await this.financialConfig.getConfig();
    if (!config.stripeConnectEnabled) {
      throw new ForbiddenException('Stripe Connect payouts are not enabled on this platform.');
    }
  }

  private validateAdminReason(notes?: string, requireSignature = true, adminSignature?: string) {
    const reason = (notes || '').trim();
    if (reason.length < 10) {
      throw new BadRequestException('Reason is required (minimum 10 characters)');
    }
    if (requireSignature && !adminSignature?.trim()) {
      throw new BadRequestException('Admin signature is required');
    }
    return reason;
  }

  private checkIdempotency(key: string) {
    const now = Date.now();
    for (const [k, exp] of this.completeIdempotency) {
      if (exp < now) this.completeIdempotency.delete(k);
    }
    if (this.completeIdempotency.has(key)) {
      throw new BadRequestException('This action was already submitted. Please wait.');
    }
    this.completeIdempotency.set(key, now + this.IDEMPOTENCY_TTL_MS);
  }

  private async unholdBalance(
    tx: Prisma.TransactionClient,
    request: WithdrawalWithRelations,
    amount: number,
  ) {
    if (request.role === 'CUSTOMER') {
      await tx.$executeRaw`SELECT id FROM users WHERE id = ${request.userId!}::uuid FOR UPDATE`;
      const user = await tx.user.findUnique({
        where: { id: request.userId! },
        select: { customerFrozenBalance: true },
      });
      const release = releasableHold(Number(user?.customerFrozenBalance || 0), amount);
      if (release <= 0) return;
      await tx.user.update({
        where: { id: request.userId! },
        data: {
          customerBalance: { increment: release },
          customerFrozenBalance: { decrement: release },
        },
      });
      return;
    }

    await tx.$executeRaw`SELECT id FROM stores WHERE id = ${request.storeId!}::uuid FOR UPDATE`;
    const store = await tx.store.findUnique({
      where: { id: request.storeId! },
      select: { frozenBalance: true },
    });
    const release = releasableHold(Number(store?.frozenBalance || 0), amount);
    if (release <= 0) return;
    await tx.store.update({
      where: { id: request.storeId! },
      data: {
        balance: { increment: release },
        frozenBalance: { decrement: release },
      },
    });
  }

  /** Moves any missing hold from available into frozen before a payout. Does not burn it. */
  private async ensureHeldForCompletion(
    tx: Prisma.TransactionClient,
    request: WithdrawalWithRelations,
    amount: number,
  ): Promise<void> {
    if (request.role === 'CUSTOMER') {
      await tx.$executeRaw`SELECT id FROM users WHERE id = ${request.userId!}::uuid FOR UPDATE`;
      const user = await tx.user.findUnique({
        where: { id: request.userId! },
        select: { customerBalance: true, customerFrozenBalance: true },
      });
      const available = Number(user?.customerBalance || 0);
      const frozen = Number(user?.customerFrozenBalance || 0);
      const need = holdTopUp(frozen, available, amount);
      if (need < 0) throw new BadRequestException('Held customer balance is insufficient');
      if (need > 0) {
        await tx.user.update({
          where: { id: request.userId! },
          data: {
            customerBalance: { decrement: need },
            customerFrozenBalance: { increment: need },
          },
        });
      }
      return;
    }

    await tx.$executeRaw`SELECT id FROM stores WHERE id = ${request.storeId!}::uuid FOR UPDATE`;
    const store = await tx.store.findUnique({
      where: { id: request.storeId! },
      select: { balance: true, frozenBalance: true },
    });
    const available = Number(store?.balance || 0);
    const frozen = Number(store?.frozenBalance || 0);
    const need = holdTopUp(frozen, available, amount);
    if (need < 0) throw new BadRequestException('Held store balance is insufficient');
    if (need > 0) {
      await tx.store.update({
        where: { id: request.storeId! },
        data: {
          balance: { decrement: need },
          frozenBalance: { increment: need },
        },
      });
    }
  }

  private async burnFrozenBalance(
    tx: Prisma.TransactionClient,
    request: WithdrawalWithRelations,
    amount: number,
  ): Promise<number> {
    if (request.role === 'CUSTOMER') {
      await tx.$executeRaw`SELECT id FROM users WHERE id = ${request.userId!}::uuid FOR UPDATE`;
      const user = await tx.user.findUnique({ where: { id: request.userId! } });
      if (Number(user?.customerFrozenBalance || 0) < amount) {
        throw new BadRequestException('Held customer balance is insufficient');
      }
      await tx.user.update({
        where: { id: request.userId! },
        data: { customerFrozenBalance: { decrement: amount } },
      });
      return Number(user?.customerBalance || 0);
    }

    await tx.$executeRaw`SELECT id FROM stores WHERE id = ${request.storeId!}::uuid FOR UPDATE`;
    const store = await tx.store.findUnique({ where: { id: request.storeId! } });
    if (Number(store?.frozenBalance || 0) < amount) {
      throw new BadRequestException('Held store balance is insufficient');
    }
    await tx.store.update({
      where: { id: request.storeId! },
      data: { frozenBalance: { decrement: amount } },
    });
    return Number(store?.balance || 0);
  }

  async approveWithdrawal(requestId: string, ctx: WithdrawalActionContext) {
    const request = await this.loadRequest(requestId);
    if (request.status !== WITHDRAWAL_STATUS.PENDING && request.status !== 'UNDER_REVIEW') {
      throw new BadRequestException('Only pending requests can be approved');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await this.auditLogs.logAction(
        {
          entity: 'FINANCIAL',
          action: 'WITHDRAWAL_APPROVED',
          actorType: ActorType.ADMIN,
          actorId: ctx.adminId,
          actorName: ctx.adminName,
          metadata: {
            requestId,
            amount: request.amount,
            note: ctx.notes,
            adminEmail: ctx.adminEmail,
            adminSignature: ctx.adminSignature || null,
            ip: ctx.ip ?? null,
          },
        },
        tx,
      );

      return tx.withdrawalRequest.update({
        where: { id: requestId },
        data: {
          status: WITHDRAWAL_STATUS.PROCESSING,
          approvedAt: new Date(),
          processedBy: ctx.adminId,
          adminSignature: ctx.adminSignature || null,
          adminNotes: ctx.notes || null,
        },
      });
    });

    await this.notifyRecipient(request, {
      titleAr: 'تم اعتماد طلب السحب',
      titleEn: 'Withdrawal Approved',
      messageAr: 'تم اعتماد طلب السحب، وجارٍ تنفيذ عملية التحويل البنكي.',
      messageEn: 'Your withdrawal has been approved and bank transfer is in progress.',
      metadataType: 'WITHDRAWAL_APPROVED',
      extra: { status: updated.status },
    });

    return updated;
  }

  async rejectWithdrawal(requestId: string, ctx: WithdrawalActionContext) {
    const reason = this.validateAdminReason(ctx.notes, true, ctx.adminSignature);
    const request = await this.loadRequest(requestId);
    if (request.status !== WITHDRAWAL_STATUS.PENDING && request.status !== 'UNDER_REVIEW') {
      throw new BadRequestException('Only pending requests can be rejected');
    }

    const amount = Number(request.amount);
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.unholdBalance(tx, request, amount);
      await this.auditLogs.logAction(
        {
          entity: 'FINANCIAL',
          action: 'WITHDRAWAL_REJECTION',
          actorType: ActorType.ADMIN,
          actorId: ctx.adminId,
          actorName: ctx.adminName,
          metadata: {
            requestId,
            amount,
            note: reason,
            adminEmail: ctx.adminEmail,
            adminSignature: ctx.adminSignature || null,
            ip: ctx.ip ?? null,
          },
        },
        tx,
      );

      return tx.withdrawalRequest.update({
        where: { id: requestId },
        data: {
          status: WITHDRAWAL_STATUS.REJECTED,
          rejectionReason: reason,
          adminNotes: reason,
          processedBy: ctx.adminId,
          adminSignature: ctx.adminSignature || null,
        },
      });
    });

    await this.notifyRecipient(request, {
      titleAr: 'تم رفض طلب السحب',
      titleEn: 'Withdrawal Request Rejected',
      messageAr: `تم رفض طلب سحب ${amount} درهم. السبب: ${reason}.`,
      messageEn: `Your withdrawal of AED ${amount} has been rejected. Reason: ${reason}.`,
      metadataType: 'WITHDRAWAL_REJECTED',
      extra: { reason, status: updated.status },
    });

    return updated;
  }

  async previewWithdrawal(requestId: string) {
    const request = await this.loadRequest(requestId);
    if (request.status !== WITHDRAWAL_STATUS.PROCESSING) {
      throw new BadRequestException('Only processing requests can be previewed');
    }

    const amount = Number(request.amount);
    let settlementAmount = 0;
    let transferAmount = amount;
    let blockedReason: string | null = null;

    if (request.role === 'VENDOR' && request.storeId) {
      const liabilities = await loadStorePendingLiabilities(this.prisma, request.storeId);
      const allocation = allocateLiabilitySettlement(liabilities.lines, amount);
      settlementAmount = allocation.settlementAmount;
      transferAmount = allocation.transferAmount;
      try {
        assertWithdrawalSettlesLiabilitiesOrThrow(
          liabilities.total,
          allocation,
          liabilities.lines[0]?.amount,
        );
        if (liabilities.total > 0 && allocation.remainingLiability > 0 && transferAmount <= 0) {
          blockedReason = formatLiabilitiesBlockMessage(liabilities.total, 'en');
        }
      } catch (err) {
        blockedReason = err instanceof Error ? err.message : 'Liabilities block this withdrawal';
      }
    }

    const isCustomer = request.role === 'CUSTOMER';
    const available = isCustomer
      ? Number(request.user?.customerBalance || 0)
      : Number(request.store?.balance || 0);
    const frozen = isCustomer
      ? Number(request.user?.customerFrozenBalance || 0)
      : Number(request.store?.frozenBalance || 0);
    const projected = balancesAfterCompletion(available, frozen, amount);
    if (!projected.canFund && !blockedReason) {
      blockedReason = isCustomer
        ? 'Held customer balance is insufficient'
        : 'Held store balance is insufficient';
    }

    const bankSource = isCustomer ? request.user : request.store;
    const payoutMethod = request.payoutMethod === 'STRIPE' ? 'STRIPE' : 'BANK_TRANSFER';

    return {
      requestId: request.id,
      payoutMethod,
      amount,
      transferAmount,
      settlementAmount,
      currency: request.currency || 'AED',
      beneficiaryName: isCustomer
        ? request.user?.name || request.user?.email || ''
        : request.store?.name || '',
      availableBefore: roundMoney(available),
      frozenBefore: roundMoney(frozen),
      availableAfter: projected.availableAfter,
      frozenAfter: projected.frozenAfter,
      canComplete: projected.canFund && !blockedReason,
      blockedReason,
      bank:
        payoutMethod === 'BANK_TRANSFER'
          ? {
              bankName: bankSource?.bankName || null,
              accountHolder: bankSource?.bankAccountHolder || null,
              iban: request.ibanSnapshot || bankSource?.bankIban || null,
              swift: bankSource?.bankSwift || null,
            }
          : null,
      stripeAccountHint:
        payoutMethod === 'STRIPE'
          ? maskAccount(request.stripeAccountSnapshot || bankSource?.stripeAccountId || null)
          : null,
      ledgerOnly:
        payoutMethod === 'STRIPE' &&
        request.role === 'VENDOR' &&
        isPlatformAgent(request.store?.merchantKind),
    };
  }

  async completeWithdrawal(requestId: string, ctx: WithdrawalActionContext) {
    const reason = this.validateAdminReason(ctx.notes, true, ctx.adminSignature);
    const idempotencyKey = ctx.idempotencyKey || `complete_${requestId}_${ctx.adminId}`;
    this.checkIdempotency(idempotencyKey);

    const request = await this.loadRequest(requestId);
    if (request.status !== WITHDRAWAL_STATUS.PROCESSING) {
      throw new BadRequestException('Only processing requests can be completed');
    }

    const amount = Number(request.amount);
    const methodToUse = request.payoutMethod;
    const stripeKey = request.stripeIdempotencyKey || `withdrawal_${requestId}`;

    let settlementAmount = 0;
    let transferAmount = amount;
    let settledLines: Awaited<ReturnType<typeof loadStorePendingLiabilities>>['lines'] = [];

    if (request.role === 'VENDOR' && request.storeId) {
      const liabilities = await loadStorePendingLiabilities(this.prisma, request.storeId);
      const allocation = allocateLiabilitySettlement(liabilities.lines, amount);
      settlementAmount = allocation.settlementAmount;
      transferAmount = allocation.transferAmount;
      settledLines = allocation.settled;

      assertWithdrawalSettlesLiabilitiesOrThrow(
        liabilities.total,
        allocation,
        liabilities.lines[0]?.amount,
      );

      if (liabilities.total > 0 && allocation.remainingLiability > 0 && transferAmount <= 0) {
        throw new BadRequestException(formatLiabilitiesBlockMessage(liabilities.total, 'en'));
      }
    }

    const agentLedgerWithdrawal =
      request.role === 'VENDOR' &&
      methodToUse === 'STRIPE' &&
      isPlatformAgent(request.store?.merchantKind);
    const agentLedgerRef = `agent_wallet_withdrawal_${requestId}`;

    // Idempotent resume: if a prior attempt already created the Stripe transfer, reuse it.
    if (request.stripeTransferId?.startsWith('tr_') && methodToUse === 'STRIPE') {
      this.logger.warn(
        `Withdrawal ${requestId} already has Stripe transfer ${request.stripeTransferId}; completing ledger only`,
      );
    }
    if (agentLedgerWithdrawal && request.stripeTransferId === agentLedgerRef) {
      this.logger.warn(
        `Withdrawal ${requestId} already has ledger reference ${agentLedgerRef}; completing ledger only`,
      );
    }

    if (methodToUse === 'STRIPE' && !agentLedgerWithdrawal) {
      const config = await this.financialConfig.getConfig();
      if (!config.stripeConnectEnabled) {
        throw new ForbiddenException('Stripe Connect is disabled');
      }

      if (request.role === 'VENDOR') {
        const store = request.store;
        if (
          !isStripeConnectReadyForTransfer({
            stripeAccountId: store?.stripeAccountId,
            stripeOnboarded: store?.stripeOnboarded,
            stripeChargesEnabled: store?.stripeChargesEnabled,
            stripePayoutsEnabled: store?.stripePayoutsEnabled,
          })
        ) {
          throw new BadRequestException(
            'Stripe Connect account is not ready for transfers (charges/payouts). Complete verification first.',
          );
        }
      } else {
        const stripeId = request.user?.stripeAccountId;
        if (!stripeId || !request.user?.stripeOnboarded) {
          throw new BadRequestException('Stripe Connect account not linked or not onboarded');
        }
      }
    }

    // Stripe Transfer outside the DB transaction (idempotent); ledger commit follows.
    // Agent Stripe withdrawals never call Transfer: cash stays on the platform Stripe account,
    // and only the agent store wallet is debited.
    let transferId: string | null = request.stripeTransferId?.startsWith('tr_')
      ? request.stripeTransferId
      : agentLedgerWithdrawal && request.stripeTransferId === agentLedgerRef
        ? agentLedgerRef
        : null;
    if (agentLedgerWithdrawal && !transferId) {
      transferId = agentLedgerRef;
      await this.prisma.withdrawalRequest.updateMany({
        where: {
          id: requestId,
          status: WITHDRAWAL_STATUS.PROCESSING,
          OR: [{ stripeTransferId: null }, { stripeTransferId: agentLedgerRef }],
        },
        data: { stripeTransferId: agentLedgerRef, stripeIdempotencyKey: stripeKey },
      });
    }
    const needsStripeCall =
      methodToUse === 'STRIPE' && !agentLedgerWithdrawal && transferAmount > 0 && !transferId;
    if (needsStripeCall) {
      const stripeId =
        request.role === 'CUSTOMER'
          ? request.user?.stripeAccountId
          : request.store?.stripeAccountId;
      if (!stripeId) throw new BadRequestException('Stripe Connect account not linked');

      // Claim completion so concurrent admins cannot start two Stripe transfers.
      const pendingMarker = `pending_${requestId}`;
      const claim = await this.prisma.withdrawalRequest.updateMany({
        where: {
          id: requestId,
          status: WITHDRAWAL_STATUS.PROCESSING,
          stripeTransferId: null,
        },
        data: {
          stripeIdempotencyKey: stripeKey,
          stripeTransferId: pendingMarker,
        },
      });
      if (claim.count === 0) {
        const latest = await this.loadRequest(requestId);
        if (latest.status === WITHDRAWAL_STATUS.COMPLETED) {
          return latest;
        }
        if (latest.stripeTransferId?.startsWith('tr_')) {
          transferId = latest.stripeTransferId;
        } else if (latest.stripeTransferId === pendingMarker) {
          // Another worker claimed; reuse same idempotency key for Stripe.
        } else if (latest.stripeTransferId?.startsWith('pending_')) {
          throw new ConflictException('Withdrawal is already being completed by another process');
        } else {
          throw new ConflictException('Withdrawal is already being completed by another process');
        }
      }

      if (!transferId) {
        try {
          // Refuse before Stripe when the hold cannot be funded.
          await this.prisma.$transaction((tx) =>
            this.ensureHeldForCompletion(tx, request, amount),
          );
          const transfer = await this.stripeService.createTransfer(
            transferAmount.toFixed(2),
            request.currency,
            stripeId,
            `WITHDRAWAL_${request.id}`,
            {
              type: 'withdrawal',
              requestId: request.id,
              withdrawalId: request.id,
              role: request.role,
              storeId: request.storeId || '',
              settlementAmount: settlementAmount.toFixed(2),
              requestedAmount: amount.toFixed(2),
            },
            stripeKey,
          );
          transferId = transfer.id;
          await this.prisma.withdrawalRequest.update({
            where: { id: requestId },
            data: { stripeTransferId: transferId, stripeIdempotencyKey: stripeKey },
          });
        } catch (err) {
          if (transferId) {
            await this.prisma.withdrawalRequest
              .updateMany({
                where: { id: requestId, stripeTransferId: pendingMarker },
                data: { stripeTransferId: transferId, stripeIdempotencyKey: stripeKey },
              })
              .catch(() => undefined);
          } else {
            await this.prisma.withdrawalRequest
              .updateMany({
                where: { id: requestId, stripeTransferId: pendingMarker },
                data: { stripeTransferId: null },
              })
              .catch(() => undefined);
          }
          throw err;
        }
      }
    }

    let completedNow = false;
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT id FROM withdrawal_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
        const locked = await tx.withdrawalRequest.findUnique({
          where: { id: requestId },
          select: { status: true },
        });
        if (locked?.status === WITHDRAWAL_STATUS.COMPLETED) {
          return tx.withdrawalRequest.findUniqueOrThrow({ where: { id: requestId } });
        }
        if (locked?.status !== WITHDRAWAL_STATUS.PROCESSING) {
          throw new BadRequestException('Only processing requests can be completed');
        }

        if (methodToUse !== 'STRIPE') {
          const hasBank =
            request.role === 'CUSTOMER'
              ? Boolean(request.user?.bankIban && request.user?.bankName)
              : Boolean(request.store?.bankIban && request.store?.bankName);
          if (!hasBank) {
            throw new BadRequestException('Bank details are missing. Cannot complete bank transfer.');
          }
        }

        const walletUserId =
          request.role === 'CUSTOMER' ? request.userId! : request.store!.ownerId;
        const alreadyDebited = await tx.walletTransaction.findFirst({
          where: {
            userId: walletUserId,
            transactionType: 'withdrawal',
            metadata: { path: ['requestId'], equals: requestId },
          },
          select: { id: true },
        });

        const walletRole = request.role === 'CUSTOMER' ? 'CUSTOMER' : 'VENDOR';
        let balanceAfter = 0;
        if (!alreadyDebited) {
          // Stripe call already committed the hold. Bank and ledger-only retries hold here.
          if (!needsStripeCall || transferId) {
            await this.ensureHeldForCompletion(tx, request, amount);
          }
          balanceAfter = await this.burnFrozenBalance(tx, request, amount);
        } else if (request.role === 'CUSTOMER') {
          const user = await tx.user.findUnique({
            where: { id: request.userId! },
            select: { customerBalance: true },
          });
          balanceAfter = Number(user?.customerBalance || 0);
        } else {
          const store = await tx.store.findUnique({
            where: { id: request.storeId! },
            select: { balance: true },
          });
          balanceAfter = Number(store?.balance || 0);
        }

        if (!alreadyDebited && settlementAmount > 0 && request.role === 'VENDOR') {
          await markSettledLiabilityLinesPaid(tx, settledLines);
          for (const line of settledLines) {
            await tx.walletTransaction.create({
              data: {
                userId: walletUserId,
                role: 'VENDOR',
                type: 'DEBIT',
                transactionType: line.kind,
                amount: line.amount,
                description: `Settled from withdrawal ${request.id} (${line.source}:${line.sourceId})`,
                balanceAfter,
                metadata: {
                  requestId: request.id,
                  liabilitySource: line.source,
                  liabilitySourceId: line.sourceId,
                  settledFromWithdrawal: true,
                },
              },
            });
          }
        }

        const payoutLedgerAmount = transferAmount;
        if (!alreadyDebited && payoutLedgerAmount > 0) {
          await tx.walletTransaction.create({
            data: {
              userId: walletUserId,
              role: walletRole,
              type: 'DEBIT',
              transactionType: 'withdrawal',
              amount: payoutLedgerAmount,
              description:
                settlementAmount > 0
                  ? `Withdrawal via ${methodToUse} (net ${payoutLedgerAmount.toFixed(2)} after liabilities ${settlementAmount.toFixed(2)}): ${request.id}`
                  : `Withdrawal via ${methodToUse}: ${request.id}`,
              balanceAfter,
              metadata: {
                requestId: request.id,
                payoutMethod: methodToUse,
                stripeTransferId: transferId,
                settlementAmount,
                transferAmount: payoutLedgerAmount,
              },
            },
          });
        }

        await this.auditLogs.logAction(
          {
            entity: 'FINANCIAL',
            action: 'WITHDRAWAL_COMPLETED',
            actorType: ActorType.ADMIN,
            actorId: ctx.adminId,
            actorName: ctx.adminName,
            metadata: {
              requestId,
              amount,
              transferAmount,
              settlementAmount,
              method: methodToUse,
              note: reason,
              adminEmail: ctx.adminEmail,
              adminSignature: ctx.adminSignature || null,
              stripeTransferId: transferId,
              ip: ctx.ip ?? null,
            },
          },
          tx,
        );

        completedNow = true;
        return tx.withdrawalRequest.update({
          where: { id: requestId },
          data: {
            status: WITHDRAWAL_STATUS.COMPLETED,
            completedAt: new Date(),
            transferCompletedAt: new Date(),
            stripeTransferId: transferId,
            stripeIdempotencyKey: stripeKey,
            adminNotes: reason,
            processedBy: ctx.adminId,
            adminSignature: ctx.adminSignature || null,
          },
        });
      });

      if (completedNow) await this.notifyRecipient(request, {
        titleAr: 'تم إتمام السحب',
        titleEn: 'Withdrawal Completed',
        messageAr:
          settlementAmount > 0
            ? `تم تحويل صافي ${transferAmount.toFixed(2)} درهم بعد خصم التزامات ${settlementAmount.toFixed(2)} درهم.`
            : `تم تحويل مبلغ ${amount} درهم بنجاح.`,
        messageEn:
          settlementAmount > 0
            ? `Net AED ${transferAmount.toFixed(2)} transferred after settling AED ${settlementAmount.toFixed(2)} in liabilities.`
            : `Your withdrawal of AED ${amount} has been completed.`,
        metadataType: 'WITHDRAWAL_COMPLETED',
        extra: { transferAmount, settlementAmount, stripeTransferId: transferId, status: updated.status },
      });

      return updated;
    } catch (err) {
      this.completeIdempotency.delete(idempotencyKey);
      if (transferId) {
        this.logger.error(
          `CRITICAL: Stripe transfer ${transferId} succeeded but withdrawal ${requestId} ledger commit failed. Manual reconcile required.`,
        );
        await this.notifications
          .notifyAdmins({
            titleAr: 'فشل قيد سحب بعد تحويل Stripe',
            titleEn: 'Withdrawal ledger failed after Stripe Transfer',
            messageAr: `تم إنشاء التحويل ${transferId} وحُفظ لطلب السحب ${requestId}. فشل تحديث الدفتر. أعد تأكيد التحويل لإكمال القيد فقط بدون تحويل جديد. السبب: ${(err as Error)?.message || 'unknown'}`,
            messageEn: `Transfer ${transferId} was saved for withdrawal ${requestId}. Ledger update failed. Confirm again to finish the ledger only — no second transfer. Reason: ${(err as Error)?.message || 'unknown'}`,
            type: 'PAYMENT',
            link: `/admin/billing/withdrawals`,
            metadata: { requestId, stripeTransferId: transferId },
          })
          .catch(() => undefined);
      }
      throw err;
    }
  }

  async releaseWithdrawalFunds(requestId: string, ctx: WithdrawalActionContext) {
    const reason = this.validateAdminReason(ctx.notes, true, ctx.adminSignature);
    const idempotencyKey = ctx.idempotencyKey || `release_${requestId}_${ctx.adminId}`;
    this.checkIdempotency(idempotencyKey);

    const request = await this.loadRequest(requestId);
    if (request.status !== WITHDRAWAL_STATUS.PROCESSING) {
      throw new BadRequestException('Only processing requests can be released');
    }
    if (withdrawalHasStripeMovement(request.stripeTransferId)) {
      throw new ConflictException(
        'Stripe transfer already started. Finish the ledger from Mark Transfer Complete; do not release the hold.',
      );
    }

    const amount = Number(request.amount);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM withdrawal_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
      const locked = await tx.withdrawalRequest.findUnique({
        where: { id: requestId },
        select: { status: true, stripeTransferId: true },
      });
      if (locked?.status !== WITHDRAWAL_STATUS.PROCESSING) {
        throw new BadRequestException('Only processing requests can be released');
      }
      if (withdrawalHasStripeMovement(locked.stripeTransferId)) {
        throw new ConflictException(
          'Stripe transfer already started. Finish the ledger from Mark Transfer Complete; do not release the hold.',
        );
      }
      await this.unholdBalance(tx, request, amount);
      await this.auditLogs.logAction(
        {
          entity: 'FINANCIAL',
          action: 'WITHDRAWAL_RELEASED',
          actorType: ActorType.ADMIN,
          actorId: ctx.adminId,
          actorName: ctx.adminName,
          metadata: {
            requestId,
            amount,
            note: reason,
            adminEmail: ctx.adminEmail,
            adminSignature: ctx.adminSignature || null,
            ip: ctx.ip ?? null,
          },
        },
        tx,
      );

      return tx.withdrawalRequest.update({
        where: { id: requestId },
        data: {
          status: WITHDRAWAL_STATUS.REJECTED,
          rejectionReason: reason,
          adminNotes: reason,
          processedBy: ctx.adminId,
          adminSignature: ctx.adminSignature || null,
        },
      });
    });

    await this.notifyRecipient(request, {
      titleAr: 'تم إفراج المبلغ المحجوز',
      titleEn: 'Withdrawal Funds Released',
      messageAr: `تم إفراج مبلغ ${amount} درهم وإعادته لمحفظتك. السبب: ${reason}.`,
      messageEn: `AED ${amount} has been released back to your wallet. Reason: ${reason}.`,
      metadataType: 'WITHDRAWAL_RELEASED',
      extra: { reason, status: updated.status },
    });

    return updated;
  }

  async cancelWithdrawalRequest(userId: string, requestId: string, ip?: string | null) {
    const request = await this.loadRequest(requestId);
    if (request.status !== WITHDRAWAL_STATUS.PENDING) {
      throw new BadRequestException('Only pending requests can be cancelled');
    }

    const isOwner =
      request.role === 'CUSTOMER'
        ? request.userId === userId
        : request.store?.ownerId === userId;
    if (!isOwner) throw new ForbiddenException('Not authorized to cancel this request');

    const amount = Number(request.amount);
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.unholdBalance(tx, request, amount);
      await this.auditLogs.logAction(
        {
          entity: 'FINANCIAL',
          action: 'WITHDRAWAL_CANCELLED',
          actorType: request.role === 'CUSTOMER' ? ActorType.CUSTOMER : ActorType.VENDOR,
          actorId: userId,
          metadata: { requestId, amount, ip: ip ?? null },
        },
        tx,
      );

      return tx.withdrawalRequest.update({
        where: { id: requestId },
        data: {
          status: WITHDRAWAL_STATUS.CANCELLED,
          cancelledAt: new Date(),
          cancelledBy: userId,
        },
      });
    });

    this.notifications.emitWithdrawalUpdated({
      requestId: updated.id,
      status: updated.status,
      role: request.role,
      userId: request.userId,
      storeId: request.storeId,
      ownerId: request.store?.ownerId || null,
      action: 'WITHDRAWAL_CANCELLED',
    });

    return updated;
  }

  async handleStripeTransferEvent(
    transfer: { id: string; metadata?: Record<string, string> },
    eventType: string,
  ) {
    const requestId = transfer.metadata?.requestId;
    if (!requestId) return;

    const existing = await this.prisma.withdrawalRequest.findUnique({ where: { id: requestId } });
    if (!existing || existing.status !== WITHDRAWAL_STATUS.PROCESSING) return;

    if (eventType === 'transfer.created' || eventType === 'transfer.paid') {
      const ledger = await this.prisma.walletTransaction.findFirst({
        where: {
          transactionType: 'withdrawal',
          metadata: { path: ['requestId'], equals: requestId },
        },
        select: { id: true },
      });
      if (!ledger) {
        if (!existing.stripeTransferId?.startsWith('tr_')) {
          await this.prisma.withdrawalRequest.updateMany({
            where: {
              id: requestId,
              status: WITHDRAWAL_STATUS.PROCESSING,
              OR: [{ stripeTransferId: null }, { stripeTransferId: { startsWith: 'pending_' } }],
            },
            data: { stripeTransferId: transfer.id },
          });
        }
        this.logger.warn(
          `Stripe ${eventType} ${transfer.id} for withdrawal ${requestId} has no ledger debit; leaving status ${existing.status}`,
        );
        return;
      }
      await this.prisma.withdrawalRequest.updateMany({
        where: { id: requestId, status: WITHDRAWAL_STATUS.PROCESSING },
        data: {
          status: WITHDRAWAL_STATUS.COMPLETED,
          stripeTransferId: transfer.id,
          transferCompletedAt: new Date(),
          completedAt: new Date(),
        },
      });
    } else if (eventType === 'transfer.failed' || eventType === 'transfer.reversed') {
      await this.prisma.withdrawalRequest.update({
        where: { id: requestId },
        data: {
          adminNotes: `Stripe ${eventType}: ${transfer.id}. Admin must release funds manually if needed.`,
        },
      });
    }
  }

  private async loadRequest(requestId: string): Promise<WithdrawalWithRelations> {
    const request = await this.prisma.withdrawalRequest.findUnique({
      where: { id: requestId },
      include: { store: { include: { owner: true } }, user: true },
    });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  private async notifyRecipient(
    request: WithdrawalWithRelations,
    payload: {
      titleAr: string;
      titleEn: string;
      messageAr: string;
      messageEn: string;
      metadataType: string;
      extra?: Record<string, unknown>;
    },
  ) {
    const recipientId = request.role === 'CUSTOMER' ? request.userId : request.store?.ownerId;
    const recipientRole = request.role === 'CUSTOMER' ? 'CUSTOMER' : 'VENDOR';
    if (!recipientId) return;

    await this.notifications.create({
      recipientId,
      recipientRole,
      type: 'payment',
      link: '/dashboard/wallet',
      titleAr: payload.titleAr,
      titleEn: payload.titleEn,
      messageAr: payload.messageAr,
      messageEn: payload.messageEn,
      metadata: {
        type: payload.metadataType,
        requestId: request.id,
        role: request.role,
        userId: request.userId,
        storeId: request.storeId,
        ownerId: request.store?.ownerId || null,
        status: request.status,
        ...payload.extra,
      },
    });

    this.notifications.emitWithdrawalUpdated({
      requestId: request.id,
      status: String(payload.extra?.status || request.status || ''),
      role: request.role,
      userId: request.userId,
      storeId: request.storeId,
      ownerId: request.store?.ownerId || null,
      action: payload.metadataType,
    });
  }
}
