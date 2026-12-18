import { Injectable, BadRequestException, ConflictException, ForbiddenException, NotFoundException, Logger, Inject, forwardRef } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StripeService } from '../stripe/stripe.service';
import { ProcessPaymentDto } from './dto/process-payment.dto';
import { CreateIntentDto } from './dto/create-intent.dto';
import { AdminManualPayoutDto, PayoutMethod } from './dto/admin-payout.dto';
import { Prisma, ActorType, OfferFulfillmentStatus } from '@prisma/client';
import { EscrowService } from './escrow.service';
import { OrderCompletionFinanceService } from './order-completion-finance.service';
import { UnifiedFinancialEventDto, FinancialEventSource, FinancialDirection } from './dto/unified-financial-feed.dto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { OfferFulfillmentService } from '../orders/offer-fulfillment.service';
import {
    isMultiItemOrder,
    paymentConfirmedPrepare,
} from '../orders/order-notification-copy.util';
import {
    computeCompletedOrdersCount,
    computeLedgerNetProfit,
    computeMerchantEscrowBalances,
    computeMerchantGrossSales,
    reconcileStoreWalletFromEscrow,
} from './merchant-wallet-metrics.util';
import {
    buildWithdrawalGovernance,
    countOpenMerchantCases,
} from './merchant-withdrawal-governance.util';
import { buildPayoutBankDetailsResponse, getPayoutReadiness, assertWithdrawalPayoutMethodReady, maskIban, isStripeConnectReadyForTransfer } from './payout-account.util';
import {
    formatLiabilitiesBlockMessage,
    loadStorePendingLiabilities,
    loadMerchantObligationsLedger,
    allocateLiabilitySettlement,
    markSettledLiabilityLinesPaid,
    assertWithdrawalSettlesLiabilitiesOrThrow,
} from './store-settlement-liabilities.util';
import {
    ObligationSelectionError,
    packLineIds,
    parseObligationLineIds,
    selectOpenLines,
    unpackLineIds,
} from './obligation-selection.util';
import {
    buildActiveReferralWindowFilter,
    computeCustomerCompletedOrdersCount,
    computeCustomerTotalPurchases,
    computeLedgerNetRewards,
    computePendingLoyaltyFromOrders,
    computePendingLoyaltyPointsFromOrders,
    computePendingReferralFromOrders,
    computeRefundedAmount,
    computeCustomerAvailableBalance,
    CUSTOMER_PENDING_REWARD_ORDER_STATUSES,
    CUSTOMER_TERMINAL_REWARD_STATUSES,
    OPEN_WARRANTY_EXCHANGE_RETURN_FILTER,
    extractOrderProfitOrderIds,
    extractFullyRewardedOrderIds,
    extractRewardedOfferIds,
    sumPrematureOrderProfit,
    sumPrematureReferralProfit,
    sumPrematureLoyaltyPoints,
    reconcileUserTotalSpent,
    REFERRAL_WINDOW_DAYS,
    splitRewardAggregates,
} from './customer-wallet-metrics.util';
import {
    computeAdminFinancialKpis,
    buildAdminDateRange,
    computeSalesTrend,
    computeTopSpenders,
    computeTopEarners,
} from './admin-financial-metrics.util';
import {
    getWalletTypeLabel,
    getWithdrawalLabel,
    getPaymentStatusLabel,
    getEscrowStatusLabel,
} from './financial-labels.ar';
import { enrichLedgerRow, buildTransactionCopy } from './financial-transaction-copy';
import {
    fetchUnifiedFeedIndex,
    countUnifiedFeed,
    encodeFeedCursor,
} from './financial-feed.util';
import { buildOrderFinancialTimeline } from './order-financial-timeline.util';
import { CardsService } from '../cards/cards.service';
import {
    normalizeSearchQuery,
    normalizePhone,
    resolveUserIds,
    resolveStoreIds,
    resolveOrderIds,
    isUuid,
} from '../common/search/admin-entity-search.util';
import { FinancialConfigService } from '../common/financial-config.service';
import { WithdrawalWorkflowService } from './withdrawal-workflow.service';
import { InvoiceSnapshotService } from '../invoices/invoice-snapshot.service';
import { ReturnsFeeInvoiceService } from '../invoices/returns-fee-invoice.service';
import { roundMoney2 } from './cancel-refund.util';
import * as ExcelJS from 'exceljs';
import { Response } from 'express';

@Injectable()
export class PaymentsService {
    private readonly logger = new Logger(PaymentsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
        private readonly escrowService: EscrowService,
        @Inject(forwardRef(() => StripeService))
        private readonly stripeService: StripeService,
        private readonly auditLogs: AuditLogsService,
        @Inject(forwardRef(() => OfferFulfillmentService))
        private readonly offerFulfillment: OfferFulfillmentService,
        private readonly cardsService: CardsService,
        private readonly financialConfig: FinancialConfigService,
        private readonly withdrawalWorkflow: WithdrawalWorkflowService,
        private readonly invoiceSnapshot: InvoiceSnapshotService,
        private readonly returnsFeeInvoices: ReturnsFeeInvoiceService,
        private readonly completionFinance: OrderCompletionFinanceService,
        private readonly moduleRef: ModuleRef,
    ) { }

    /**
     * ReturnsModule imports PaymentsModule, so ReturnsService is resolved lazily
     * (dynamic import + ModuleRef) to avoid a DI / module-load cycle.
     */
    private async runReturnShippingLogistics(
        caseType: 'return' | 'dispute',
        caseId: string,
        note: string,
    ): Promise<void> {
        try {
            const { ReturnsService } = await import('../returns/returns.service');
            const returns = this.moduleRef.get(ReturnsService, { strict: false });
            await returns.runShippingPaidLogistics(caseType, caseId, note);
        } catch (err: any) {
            this.logger.error(
                `Return logistics failed after shipping payment for ${caseType} ${caseId}: ${err?.message || err}`,
            );
        }
    }

    /**
     * Process a payment for a single offer within an order.
     * This is the core payment logic implementing:
     * 1. Ownership & status validation
     * 2. Commission calculation (25% of unitPrice, min 100 AED)
     * 3. Payment transaction recording
     * 4. Wallet distribution (merchant gets unitPrice+shipping, admin gets commission)
     * 5. Invoice generation
     * 6. Conditional order status transition (only if ALL accepted offers are paid)
     * 7. Notifications
     */
    async processPayment(customerId: string, dto: ProcessPaymentDto) {
        if (process.env.ALLOW_MOCK_PAYMENTS !== 'true') {
            throw new ForbiddenException('Mock payment API is disabled. Use Stripe.');
        }

        const { orderId, offerId, card } = dto;

        // 1. Fetch and validate order
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: {
                offers: {
                    where: { status: 'accepted' },
                    include: { store: true, orderPart: true },
                },
            },
        });

        if (!order) throw new NotFoundException('Order not found');
        if (order.customerId !== customerId) throw new ForbiddenException('Not owner of this order');
        
        const validPaymentStatuses = ['AWAITING_PAYMENT', 'AWAITING_OFFERS', 'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'PARTIALLY_PAID'];
        if (!validPaymentStatuses.includes(order.status)) {
            throw new BadRequestException(`Order is not in a valid payment status (Current: ${order.status})`);
        }

        // 2. Find the specific accepted offer AND validate it belongs to this order
        const offer = order.offers.find(o => o.id === offerId);
        if (!offer) {
            this.logger.warn(`Offer ${offerId} not found on order ${orderId}. Possible stale orderId.`);
            throw new NotFoundException(
                `Offer ${offerId} does not belong to order ${orderId}. Please refresh and try again.`,
            );
        }

        // 3. Fast-path guard: Check if this offer is already paid (soft check before DB constraint)
        const existingPayment = await this.prisma.paymentTransaction.findFirst({
            where: { offerId, status: 'SUCCESS' },
        });
        if (existingPayment) {
            throw new ConflictException('This offer has already been paid');
        }

        // 4. Calculate amounts
        const unitPrice = Number(offer.unitPrice);
        const shippingCost = Number(offer.shippingCost);
        const commission = await this.financialConfig.computeCommissionForPrice(unitPrice);
        const totalAmount = unitPrice + shippingCost + commission;
        const gatewayFee = await this.financialConfig.computeGatewayFeeForTotal(totalAmount);
        const finConfig = await this.financialConfig.getConfig();
        const displayCurrency = finConfig.supportedCurrencies[0] || 'AED';

        // 5. Validate card (basic â€” in production this would be Stripe)
        const cardNumber = card.number.replace(/\s/g, '');
        if (cardNumber.length < 13 || cardNumber.length > 19) {
            throw new BadRequestException('Invalid card number');
        }

        // 6. Determine card brand
        const cardBrand = this.detectCardBrand(cardNumber);
        const cardLast4 = cardNumber.slice(-4);

        // 7. Execute atomic transaction (wrapped in try/catch for unique constraint safety)
        let result;
        try {
            result = await this.prisma.$transaction(async (tx) => {
                // 7a. Generate transaction number
                const txnResult = await tx.$queryRaw<{ generate_transaction_number: string }[]>`SELECT generate_transaction_number()`;
                const transactionNumber = txnResult[0].generate_transaction_number;

                // 7b. Create payment transaction with SUCCESS
                const payment = await tx.paymentTransaction.create({
                    data: {
                        transactionNumber,
                        orderId,
                        offerId,
                        customerId,
                        unitPrice,
                        shippingCost,
                        commission,
                        gatewayFee,
                        totalAmount,
                        currency: displayCurrency,
                        displayCurrency,
                        fxRate: 1,
                        cardLast4,
                        cardBrand,
                        cardHolder: card.holder.toUpperCase(),
                        status: 'SUCCESS',
                        paidAt: new Date(),
                    },
                });

                await tx.offer.update({
                    where: { id: offerId },
                    data: { fulfillmentStatus: OfferFulfillmentStatus.IN_PREPARATION },
                });

                // 7b-i. Note: TotalSpent and LoyaltyPoints are now updated upon Order COMPLETION 
                // in OrdersService/LoyaltyService to ensure return period has passed.


                // 7c. Hold merchant funds in escrow (available balance is credited on release)
                const store = offer.store;

                if (store) {
                    await this.escrowService.holdFunds(
                        payment.id,
                        orderId,
                        store.id,
                        {
                            merchantAmount: unitPrice,
                            shippingAmount: shippingCost,
                            commissionAmount: commission,
                            gatewayFee,
                        },
                        tx,
                    );
                    const pendingAfter = await tx.store.findUnique({
                        where: { id: store.id },
                        select: { pendingBalance: true },
                    });
                    const vendorWalletExists = await tx.walletTransaction.findFirst({
                        where: {
                            paymentId: payment.id,
                            role: 'VENDOR',
                            type: 'CREDIT',
                            transactionType: 'PAYMENT',
                        },
                        select: { id: true },
                    });
                    if (!vendorWalletExists) {
                        await tx.walletTransaction.create({
                            data: {
                                userId: store.ownerId,
                                role: 'VENDOR',
                                paymentId: payment.id,
                                type: 'CREDIT',
                                transactionType: 'PAYMENT',
                                amount: unitPrice,
                                currency: 'AED',
                                description: `Payment for offer #${offer.offerNumber} — Order #${order.orderNumber}`,
                                balanceAfter: Number(pendingAfter?.pendingBalance ?? 0),
                            },
                        });
                    }
                }

                // 7d. Credit admin commission (to a system wallet record)
                await tx.walletTransaction.create({
                    data: {
                        userId: customerId, // placeholder: in production use ADMIN user ID
                        role: 'ADMIN',
                        paymentId: payment.id,
                        type: 'CREDIT',
                        transactionType: 'COMMISSION',
                        amount: commission,
                        currency: 'AED',
                        description: `Commission for offer #${offer.offerNumber} — Order #${order.orderNumber}`,
                        balanceAfter: commission, // placeholder — in production track admin balance
                    },
                });

                // 7d-ii. Gateway fee ledger (Stripe processing expense) — idempotent
                if (gatewayFee > 0) {
                    const gatewayFeeExists = await tx.walletTransaction.findFirst({
                        where: {
                            paymentId: payment.id,
                            role: 'ADMIN',
                            transactionType: 'GATEWAY_FEE',
                        },
                        select: { id: true },
                    });
                    if (!gatewayFeeExists) {
                        const adminUser = await tx.user.findFirst({
                            where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
                            select: { id: true },
                            orderBy: { createdAt: 'asc' },
                        });
                        // holdFunds already incremented feesBalance; read post-hold balance
                        const platformWallet = await tx.platformWallet.findFirst({
                            select: { feesBalance: true },
                        });
                        await tx.walletTransaction.create({
                            data: {
                                userId: adminUser?.id ?? customerId,
                                role: 'ADMIN',
                                paymentId: payment.id,
                                type: 'DEBIT',
                                transactionType: 'GATEWAY_FEE',
                                amount: gatewayFee,
                                currency: 'AED',
                                description: `Payment gateway fee for offer #${offer.offerNumber} — Order #${order.orderNumber}`,
                                balanceAfter: Number(platformWallet?.feesBalance ?? gatewayFee),
                                metadata: {
                                    source: 'PAYMENT_CAPTURE',
                                    orderId,
                                    percentAndFixed: true,
                                },
                            },
                        });
                        await this.auditLogs.logAction(
                            {
                                orderId,
                                action: 'GATEWAY_FEE_RECORDED',
                                entity: 'PaymentTransaction',
                                actorType: ActorType.SYSTEM,
                                actorId: 'PAYMENT_PROCESSOR',
                                metadata: {
                                    paymentId: payment.id,
                                    gatewayFee,
                                    totalAmount,
                                },
                            },
                            tx,
                        );
                    }
                }

                // 7e. Generate invoice bundle (MASTER + PART + COMMISSION + SHIPPING + GATEWAY_FEE)
                const companySnap = await this.resolveCompanySnapshot(tx);
                const partName =
                    (offer as any).orderPart?.name ||
                    (await this.resolveOfferPartName(tx, offerId, order)) ||
                    'Spare Part';
                const bundle = await this.invoiceSnapshot.ensurePaymentInvoiceBundle(tx, {
                    orderId,
                    paymentId: payment.id,
                    customerId,
                    unitPrice,
                    shippingCost,
                    commission,
                    gatewayFee,
                    totalAmount,
                    currency: 'AED',
                    partName,
                    shippingType: (order as any).shippingType || null,
                    cartShipmentId: (offer as any).cartShipmentId || null,
                    offerId,
                    platformLegalNameEn: companySnap.legalNameEn,
                    platformLegalNameAr: companySnap.legalNameAr,
                    actorId: customerId,
                });
                const invoiceNumber = bundle.masterInvoiceNumber;

                // 7f. Check if ALL accepted offers are now paid
                const allAcceptedOfferIds = order.offers.map(o => o.id);
                const paidCount = await tx.paymentTransaction.count({
                    where: {
                        offerId: { in: allAcceptedOfferIds },
                        status: 'SUCCESS',
                    },
                });

                const allPaid = paidCount >= allAcceptedOfferIds.length;
                const orderTransitioned = false;

                // Audit Log (2026 Payment Success)
                await this.auditLogs.logAction({
                    orderId,
                    action: 'PAYMENT_SUCCESS',
                    entity: 'PaymentTransaction',
                    actorType: ActorType.CUSTOMER,
                    actorId: customerId,
                    metadata: {
                        offerId,
                        transactionNumber,
                        amount: totalAmount,
                        commission,
                        gatewayFee,
                        orderTransitioned
                    },
                    newState: 'SUCCESS'
                }, tx);

                return {
                    payment,
                    invoiceNumber,
                    transactionNumber,
                    allPaid,
                    orderTransitioned,
                    remainingOffers: allAcceptedOfferIds.length - paidCount,
                };
            }, { timeout: 20000 });
        } catch (error) {
            // Handle Prisma unique constraint violation (race condition safety net)
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                this.logger.warn(`Duplicate payment attempt for offer ${offerId} caught by DB constraint`);
                throw new ConflictException('This offer has already been paid (duplicate detected)');
            }
            throw error; // Re-throw any other errors
        }

        try {
            const aggStatus = await this.offerFulfillment.recomputeOrderStatus(orderId);
            result.orderTransitioned = aggStatus === 'PREPARATION';
        } catch (recomputeErr: any) {
            this.logger.warn(
                `Fulfillment recompute after mock payment failed: ${recomputeErr?.message}`,
            );
        }

        // 8. Send notifications (outside transaction for performance)
        try {
            // Notify customer with "Premium" encouraging tone
            await this.notifications.create({
                recipientId: customerId,
                recipientRole: 'CUSTOMER',
                type: 'payment',
                titleAr: 'تم الدفع بنجاح! 🎉',
                titleEn: 'Payment Successful! 🎉',
                messageAr: `اختيار رائع! 👌 تم دفع ${totalAmount} درهم بنجاح للعرض #${offer.offerNumber}. نحن الآن بصدد البدء في تجهيز طلبك.`,
                messageEn: `Great choice! 👌 Payment of AED ${totalAmount} successful for offer #${offer.offerNumber}. We are now starting to prepare your order.`,
                link: 'checkout',
                metadata: {
                    orderId,
                    offerId,
                    amount: totalAmount,
                    invoiceNumber: result.invoiceNumber,
                    orderNumber: order.orderNumber,
                    waEvent: 'INVOICE_ISSUED',
                    ctaAr: 'عرض التفاصيل',
                    ctaEn: 'View Details',
                },
            });

            // Notify merchant with professional financial alert
            if (offer.store) {
                await this.notifications.create({
                    recipientId: offer.store.ownerId,
                    recipientRole: 'VENDOR',
                    type: 'payment',
                    titleAr: 'مبيعة جديدة! 💰',
                    titleEn: 'New Sale! 💰',
                    messageAr: `ممتاز! تم دفع الطلب #${order.orderNumber}. المبلغ المضاف لحسابك: ${unitPrice + shippingCost} درهم. يرجى البدء في التجهيز.`,
                    messageEn: `Excellent! Payment received for Order #${order.orderNumber}. Amount credited: AED ${unitPrice + shippingCost}. Please start preparation.`,
                    link: 'active-orders',
                    metadata: {
                        orderId,
                        offerId,
                        amount: unitPrice + shippingCost,
                        invoiceNumber: result.invoiceNumber,
                        orderNumber: order.orderNumber,
                        waEvent: 'INVOICE_ISSUED',
                        ctaAr: 'عرض التفاصيل',
                        ctaEn: 'View Details',
                    },
                });
            }
        } catch (notifError) {
            // Don't fail the payment if notification fails
            console.error('Notification error after payment:', notifError);
        }

        return {
            success: true,
            transactionNumber: result.transactionNumber,
            invoiceNumber: result.invoiceNumber,
            totalAmount,
            allPaid: result.allPaid,
            orderTransitioned: result.orderTransitioned,
            remainingOffers: result.remainingOffers,
        };
    }
    
    /**
     * Phase 1: Create a Stripe PaymentIntent for the frontend to confirm.
     * This registers a PENDING transaction and returns the clientSecret.
     */
    async createPaymentIntent(customerId: string, dto: CreateIntentDto) {
        const { orderId, offerId } = dto;

        // 1. Fetch and validate order
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: {
                offers: {
                    where: { id: offerId, status: 'accepted' },
                    include: { store: true },
                },
            },
        });

        if (!order) throw new NotFoundException('Order not found');
        if (order.customerId !== customerId) throw new ForbiddenException('Not owner of this order');
        const validPaymentStatuses = ['AWAITING_PAYMENT', 'AWAITING_OFFERS', 'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'PARTIALLY_PAID'];
        if (!validPaymentStatuses.includes(order.status)) {
            throw new BadRequestException(`Order is not in a valid payment status (Current: ${order.status})`);
        }

        const offer = order.offers[0];
        if (!offer) {
            throw new NotFoundException(`Accepted offer ${offerId} not found on order ${orderId}`);
        }

        // 2. Check existing payment row (SUCCESS blocks; PENDING may be reused)
        const existingPayment = await this.prisma.paymentTransaction.findUnique({
            where: { offerId },
        });
        if (existingPayment?.status === 'SUCCESS') {
            throw new ConflictException('This offer has already been paid');
        }

        // 3. Calculate amounts (Simplified: Offer Price is ALL-INCLUSIVE)
        const unitPrice = Number(offer.unitPrice);
        const shippingCost = Number(offer.shippingCost);
        const commission = await this.financialConfig.computeCommissionForPrice(unitPrice);
        
        // Total amount charged to customer = unitPrice + shippingCost + commission (Full price from OfferCard)
        const totalAmount = unitPrice + shippingCost + commission;
        const amountCents = Math.round(totalAmount * 100);

        if (!Number.isFinite(totalAmount) || !Number.isFinite(amountCents) || amountCents < 200) {
            throw new BadRequestException(
                `Invalid payment amount (${totalAmount}). Minimum charge is 2.00 AED.`,
            );
        }

        // 4. Handle Stripe Customer (2026 Saved Card Logic)
        const user = await this.prisma.user.findUnique({
            where: { id: customerId },
            select: { email: true, name: true }
        });
        if (!user) {
            throw new NotFoundException('Customer not found');
        }
        if (!user.email) {
            throw new BadRequestException('Customer email is required for payment processing');
        }

        let stripeCustomerId: string;
        let intent: any;
        const intentMetadata = {
            orderId,
            offerId,
            customerId,
            storeId: offer.storeId,
            orderNumber: order.orderNumber,
            offerNumber: offer.offerNumber,
        };

        try {
            stripeCustomerId = await this.stripeService.getOrCreateCustomer(
                customerId,
                user.email,
                user.name,
            );

            // 5. Stripe PaymentIntent — reuse open PENDING intent when possible (avoids duplicate intents on retry)
            intent = await this.resolveOrCreateStripeIntent(
                existingPayment?.stripePaymentId,
                existingPayment?.status,
                Number(existingPayment?.totalAmount ?? 0),
                totalAmount,
                amountCents,
                intentMetadata,
                stripeCustomerId,
            );
        } catch (err: any) {
            const errMsg = String(err?.message || '');
            const staleCustomer =
                this.stripeService.isMissingStripeCustomer(err) ||
                /no such customer/i.test(errMsg);

            if (staleCustomer) {
                this.logger.warn(
                    `Stale Stripe customer for user ${customerId}; clearing and recreating PaymentIntent`,
                );
                try {
                    await this.stripeService.clearStripeCustomerId(customerId);
                    stripeCustomerId = await this.stripeService.getOrCreateCustomer(
                        customerId,
                        user.email,
                        user.name,
                    );
                    // Do not reuse PENDING intents bound to the deleted customer
                    intent = await this.stripeService.createPaymentIntent(
                        totalAmount.toString(),
                        'AED',
                        intentMetadata,
                        stripeCustomerId,
                    );
                } catch (retryErr: any) {
                    const retryMsg = retryErr?.message || 'Stripe payment initialization failed';
                    throw new BadRequestException(
                        /Stripe|card|amount|customer/i.test(retryMsg)
                            ? retryMsg
                            : `Payment provider error: ${retryMsg}`,
                    );
                }
            } else if (
                err instanceof BadRequestException ||
                err instanceof NotFoundException ||
                err instanceof ForbiddenException ||
                err instanceof ConflictException
            ) {
                throw err;
            } else {
                const stripeMsg = errMsg || 'Stripe payment initialization failed';
                throw new BadRequestException(
                    stripeMsg.includes('Stripe') ||
                        stripeMsg.includes('card') ||
                        stripeMsg.includes('amount') ||
                        stripeMsg.includes('customer')
                        ? stripeMsg
                        : `Payment provider error: ${stripeMsg}`,
                );
            }
        }

        // 6. Record PENDING transaction — atomic upsert (race-safe vs concurrent prefetch + pay clicks)
        const isNewPaymentRow = !existingPayment;
        try {
            await this.prisma.$transaction(async (tx) => {
                const txnResult = await tx.$queryRaw<{ generate_transaction_number: string }[]>`SELECT generate_transaction_number()`;
                const transactionNumber = txnResult?.[0]?.generate_transaction_number;
                if (!transactionNumber) {
                    throw new BadRequestException('Failed to generate transaction number');
                }

                await tx.paymentTransaction.upsert({
                    where: { offerId },
                    create: {
                        transactionNumber,
                        orderId,
                        offerId,
                        customerId,
                        unitPrice,
                        shippingCost,
                        commission,
                        totalAmount,
                        currency: 'AED',
                        stripePaymentId: intent.id,
                        status: 'PENDING',
                    },
                    update: {
                        stripePaymentId: intent.id,
                        status: 'PENDING',
                        totalAmount,
                        unitPrice,
                        shippingCost,
                        commission,
                    },
                });

                if (isNewPaymentRow) {
                    await this.auditLogs.logAction({
                        orderId,
                        action: 'PAYMENT_INTENT_CREATED',
                        entity: 'PaymentTransaction',
                        actorType: ActorType.CUSTOMER,
                        actorId: customerId,
                        metadata: {
                            offerId,
                            amount: totalAmount,
                            stripeIntentId: intent.id,
                        },
                    }, tx);
                }
            }, { timeout: 20000 });
        } catch (error) {
            // Safety net: concurrent requests can still race before upsert lands (extremely rare)
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                this.logger.warn(
                    `Payment intent race on offer ${offerId} â€” reconciling with update instead of failing`,
                );
                await this.prisma.paymentTransaction.update({
                    where: { offerId },
                    data: {
                        stripePaymentId: intent.id,
                        status: 'PENDING',
                        totalAmount,
                        unitPrice,
                        shippingCost,
                        commission,
                    },
                });
            } else {
                throw error;
            }
        }

        return {
            clientSecret: intent.client_secret,
            paymentIntentId: intent.id,
            totalAmount,
            currency: 'AED'
        };
    }

    /**
     * Phase 2: Create a Stripe PaymentIntent for RETURN/DISPUTE shipping costs.
     */
    async createShippingPaymentIntent(userId: string, caseId: string, caseType: 'return' | 'dispute') {
        const model = caseType === 'return' ? this.prisma.returnRequest : this.prisma.dispute;
        
        const caseRecord = await (model as any).findUnique({
            where: { id: caseId },
            include: { 
                store: true,
                order: true 
            }
        });

        if (!caseRecord) throw new NotFoundException('Case not found');
        
        // Validation: Is this user the one obligated to pay?
        const isMerchant = caseRecord.shippingPayee === 'MERCHANT';
        const isCustomer = caseRecord.shippingPayee === 'CUSTOMER';
        
        if (isMerchant) {
            const store = await this.prisma.store.findUnique({ where: { ownerId: userId } });
            if (!store || store.id !== caseRecord.storeId) {
                throw new ForbiddenException('You are not the merchant assigned to this shipping payment');
            }
        } else if (isCustomer) {
            if (caseRecord.customerId !== userId) {
                throw new ForbiddenException('You are not the customer assigned to this shipping payment');
            }
        } else {
            throw new BadRequestException('No shipping payee assigned to this case');
        }

        const shippingAmount = Number(caseRecord.shippingRefund || 0);
        if (shippingAmount <= 0) throw new BadRequestException('No shipping cost to pay');
        
        if (caseRecord.shippingPaymentStatus === 'PAID') {
            throw new BadRequestException('Shipping already paid');
        }

        // Create Stripe Intent
        const intent = await this.stripeService.createPaymentIntent(
            shippingAmount.toString(),
            'AED',
            {
                caseId,
                caseType,
                isShippingPayment: 'true',
                orderId: caseRecord.orderId,
                orderNumber: caseRecord.order?.orderNumber
            }
        );

        // Record intent ID in the case record
        await (model as any).update({
            where: { id: caseId },
            data: { shippingStripeId: intent.id }
        });

        return {
            clientSecret: intent.client_secret,
            paymentIntentId: intent.id,
            amount: shippingAmount,
            currency: 'AED'
        };
    }
    async createShippingCheckoutSession(userId: string, caseId: string, caseType: 'return' | 'dispute', frontendUrl?: string) {
        const model = caseType === 'return' ? this.prisma.returnRequest : this.prisma.dispute;
        
        const caseRecord = await (model as any).findUnique({
            where: { id: caseId },
            include: { 
                customer: true,
                order: true 
            }
        });

        if (!caseRecord) throw new NotFoundException('Case not found');
        
        // Validation
        const isMerchant = caseRecord.shippingPayee === 'MERCHANT';
        const isCustomer = caseRecord.shippingPayee === 'CUSTOMER';
        
        if (isMerchant) {
            const store = await this.prisma.store.findUnique({ where: { ownerId: userId } });
            if (!store || store.id !== caseRecord.storeId) {
                throw new ForbiddenException('You are not the merchant assigned to this shipping payment');
            }
        } else if (isCustomer) {
            if (caseRecord.customerId !== userId) {
                throw new ForbiddenException('You are not the customer assigned to this shipping payment');
            }
        }

        const shippingAmount = Number(caseRecord.shippingRefund || 0);
        if (shippingAmount <= 0) throw new BadRequestException('No shipping cost to pay');

        const baseUrl = (frontendUrl || process.env.FRONTEND_URL || 'https://e-tashleh.net').replace(
            /\/$/,
            '',
        );
        const returnPath =
            caseType === 'dispute'
                ? `/dashboard/dispute-details/${caseId}`
                : `/dashboard/resolution`;
        const successUrl = `${baseUrl}${returnPath}?payment=success&caseId=${caseId}&caseType=${caseType}`;
        const cancelUrl = `${baseUrl}${returnPath}?payment=cancel&caseId=${caseId}&caseType=${caseType}`;

        const session = await this.stripeService.createCheckoutSession({
            amount: shippingAmount.toString(),
            currency: 'AED',
            successUrl,
            cancelUrl,
            customerEmail: caseRecord.customer?.email,
            metadata: {
                caseId,
                caseType,
                isShippingPayment: 'true',
                orderId: caseRecord.orderId,
                orderNumber: caseRecord.order?.orderNumber
            }
        });

        // Record session ID in the case record for tracking
        await (model as any).update({
            where: { id: caseId },
            data: { shippingStripeId: session.id }
        });

        return { url: session.url };
    }

    async createAdjudicationFeeCheckoutSession(
        userId: string,
        caseId: string,
        caseType: 'return' | 'dispute',
        frontendUrl?: string,
    ) {
        if (caseType !== 'return' && caseType !== 'dispute') {
            throw new BadRequestException('Invalid case type');
        }
        const model = caseType === 'return' ? this.prisma.returnRequest : this.prisma.dispute;
        const caseRecord = await (model as any).findUnique({
            where: { id: caseId },
            include: { customer: true, order: true, store: true },
        });
        if (!caseRecord) throw new NotFoundException('Case not found');

        if (caseRecord.adjudicationFeePaymentStatus === 'PAID') {
            throw new BadRequestException('Adjudication fee already paid');
        }
        if (caseRecord.adjudicationFeePaymentStatus !== 'PENDING') {
            throw new BadRequestException('No pending adjudication fee for this case');
        }

        const payee = String(caseRecord.adjudicationFeePayee || '').toUpperCase();
        let checkoutEmail: string | undefined = caseRecord.customer?.email;
        if (payee === 'MERCHANT') {
            const store = await this.prisma.store.findUnique({
                where: { ownerId: userId },
                include: { owner: { select: { email: true } } },
            });
            if (!store || store.id !== caseRecord.storeId) {
                throw new ForbiddenException('You are not the merchant assigned to this fee');
            }
            checkoutEmail = store.owner?.email || checkoutEmail;
        } else if (payee === 'CUSTOMER') {
            if (caseRecord.customerId !== userId) {
                throw new ForbiddenException('You are not the customer assigned to this fee');
            }
        } else {
            throw new BadRequestException('No adjudication fee payee assigned');
        }

        const feeAmount = Number(caseRecord.adjudicationFeeAmount || 0);
        if (!(feeAmount > 0) || !Number.isFinite(feeAmount)) {
            throw new BadRequestException('No adjudication fee amount');
        }

        const baseUrl = (frontendUrl || process.env.FRONTEND_URL || 'https://e-tashleh.net').replace(
            /\/$/,
            '',
        );
        const returnPath = `/dashboard/dispute-details/${caseId}`;
        const successUrl = `${baseUrl}${returnPath}?adjFeePayment=success&caseId=${caseId}&caseType=${caseType}`;
        const cancelUrl = `${baseUrl}${returnPath}?adjFeePayment=cancel&caseId=${caseId}&caseType=${caseType}`;

        const session = await this.stripeService.createCheckoutSession({
            amount: feeAmount.toFixed(2),
            currency: 'AED',
            successUrl,
            cancelUrl,
            customerEmail: checkoutEmail,
            metadata: {
                caseId,
                caseType,
                isAdjudicationFeePayment: 'true',
                orderId: String(caseRecord.orderId || ''),
                orderNumber: caseRecord.order?.orderNumber || '',
            },
        });

        await (model as any).update({
            where: { id: caseId },
            data: { adjudicationFeeStripeId: session.id },
        });

        return { url: session.url };
    }

    /**
     * Combined merchant settlement: adjudication fee + return shipping in one Checkout Session.
     * Ledger remains itemized (two wallet transactions / two status fields).
     */
    async createMerchantSettlementCheckoutSession(
        userId: string,
        caseId: string,
        caseType: 'return' | 'dispute',
        frontendUrl?: string,
        returnPath?: string,
    ) {
        if (caseType !== 'return' && caseType !== 'dispute') {
            throw new BadRequestException('Invalid case type');
        }
        const model = caseType === 'return' ? this.prisma.returnRequest : this.prisma.dispute;
        const caseRecord = await (model as any).findUnique({
            where: { id: caseId },
            include: { customer: true, order: true, store: true },
        });
        if (!caseRecord) throw new NotFoundException('Case not found');

        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            include: { owner: { select: { email: true } } },
        });
        if (!store || store.id !== caseRecord.storeId) {
            throw new ForbiddenException('You are not the merchant for this case');
        }

        const adjPending =
            String(caseRecord.adjudicationFeePayee || '').toUpperCase() === 'MERCHANT' &&
            caseRecord.adjudicationFeePaymentStatus === 'PENDING' &&
            Number(caseRecord.adjudicationFeeAmount || 0) > 0;
        const shipPending =
            String(caseRecord.shippingPayee || '').toUpperCase() === 'MERCHANT' &&
            (caseRecord.shippingPaymentStatus === 'PENDING' ||
                caseRecord.shippingPaymentStatus === 'INSUFFICIENT_FUNDS') &&
            Number(caseRecord.shippingRefund || caseRecord.shippingRoundtrip || 0) > 0;

        if (!adjPending || !shipPending) {
            throw new BadRequestException(
                'Combined settlement requires both pending adjudication fee and shipping payment',
            );
        }

        const adjAmount = Number(caseRecord.adjudicationFeeAmount);
        const shipAmount = Number(caseRecord.shippingRefund || caseRecord.shippingRoundtrip || 0);
        const total = adjAmount + shipAmount;

        const baseUrl = (frontendUrl || process.env.FRONTEND_URL || 'https://e-tashleh.net').replace(
            /\/$/,
            '',
        );
        // Prefer caller path (e.g. /dashboard/orders/:orderId) — never open-redirect off /dashboard
        const safeReturn =
            typeof returnPath === 'string' &&
            returnPath.startsWith('/dashboard') &&
            !returnPath.includes('://')
                ? returnPath.split('?')[0]
                : caseRecord.orderId
                  ? `/dashboard/orders/${caseRecord.orderId}`
                  : `/dashboard/dispute-details/${caseId}`;
        const successUrl = `${baseUrl}${safeReturn}?settlementPayment=success&caseId=${caseId}&caseType=${caseType}`;
        const cancelUrl = `${baseUrl}${safeReturn}?settlementPayment=cancel&caseId=${caseId}&caseType=${caseType}`;

        const session = await this.stripeService.createCheckoutSession({
            amount: total.toFixed(2),
            currency: 'AED',
            successUrl,
            cancelUrl,
            customerEmail: store.owner?.email || caseRecord.customer?.email,
            metadata: {
                caseId,
                caseType,
                isMerchantSettlement: 'true',
                includeAdjFee: 'true',
                includeShipping: 'true',
                adjFeeAmount: adjAmount.toFixed(2),
                shippingAmount: shipAmount.toFixed(2),
                orderId: String(caseRecord.orderId || ''),
                orderNumber: caseRecord.order?.orderNumber || '',
            },
            lineItems: [
                {
                    name: `Adjudication Fee - Order #${caseRecord.order?.orderNumber || 'N/A'}`,
                    description: 'رسوم الحكم الإداري / Platform adjudication fees',
                    amount: adjAmount.toFixed(2),
                },
                {
                    name: `Return Shipping - Order #${caseRecord.order?.orderNumber || 'N/A'}`,
                    description: 'لوجستيات شحن المرتجعات / Return shipping logistics',
                    amount: shipAmount.toFixed(2),
                },
            ],
        });

        await (model as any).update({
            where: { id: caseId },
            data: {
                adjudicationFeeStripeId: session.id,
                shippingStripeId: session.id,
            },
        });

        return { url: session.url, total, adjAmount, shipAmount };
    }

    /**
     * Idempotent client fallback after Checkout return — verifies Stripe session paid
     * then reuses webhook fulfill path (safe if webhook already succeeded).
     */
    async confirmMerchantSettlementFromClient(
        userId: string,
        caseId: string,
        caseType: 'return' | 'dispute',
    ) {
        if (caseType !== 'return' && caseType !== 'dispute') {
            throw new BadRequestException('Invalid case type');
        }
        const model = caseType === 'return' ? this.prisma.returnRequest : this.prisma.dispute;
        const caseRecord = await (model as any).findUnique({ where: { id: caseId } });
        if (!caseRecord) throw new NotFoundException('Case not found');

        const store = await this.prisma.store.findUnique({ where: { ownerId: userId } });
        if (!store || store.id !== caseRecord.storeId) {
            throw new ForbiddenException('You are not the merchant for this case');
        }

        const adjPaid = caseRecord.adjudicationFeePaymentStatus === 'PAID';
        const shipPaid =
            caseRecord.shippingPaymentStatus === 'PAID' &&
            Boolean(caseRecord.shippingPaymentMethod);
        if (adjPaid && shipPaid) {
            return { status: 'already_paid', caseId };
        }

        const sessionId =
            caseRecord.adjudicationFeeStripeId || caseRecord.shippingStripeId || null;
        if (!sessionId) {
            throw new BadRequestException('No Stripe settlement session found for this case');
        }

        const stripe = this.stripeService.getStripeClient();
        let paymentIntentId: string | null = null;

        if (String(sessionId).startsWith('cs_')) {
            const session = await stripe.checkout.sessions.retrieve(sessionId);
            if (session.payment_status !== 'paid') {
                throw new BadRequestException(
                    `Checkout session is not paid yet (status=${session.payment_status})`,
                );
            }
            paymentIntentId =
                typeof session.payment_intent === 'string'
                    ? session.payment_intent
                    : session.payment_intent?.id || null;
        } else if (String(sessionId).startsWith('pi_')) {
            paymentIntentId = sessionId;
        }

        if (!paymentIntentId) {
            throw new BadRequestException('Could not resolve PaymentIntent for settlement');
        }

        const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
        if (intent.status !== 'succeeded') {
            throw new BadRequestException(`PaymentIntent status is ${intent.status}`);
        }

        const metadata = {
            ...(intent.metadata || {}),
            isMerchantSettlement: 'true',
            caseId,
            caseType,
            includeAdjFee: 'true',
            includeShipping: 'true',
            adjFeeAmount: String(
                intent.metadata?.adjFeeAmount || caseRecord.adjudicationFeeAmount || 0,
            ),
            shippingAmount: String(
                intent.metadata?.shippingAmount ||
                    caseRecord.shippingRefund ||
                    caseRecord.shippingRoundtrip ||
                    0,
            ),
        };

        await this.fulfillMerchantSettlementPayment({
            id: intent.id,
            amount_received: intent.amount_received,
            metadata,
        });
        return { status: 'fulfilled', caseId, paymentIntentId };
    }

    /**
     * Phase 2: Webhook Fulfillment
     * Finalizes the payment, credits wallets, generates invoices, and holds funds in escrow.
     * Triggered by Stripe Webhook (payment_intent.succeeded)
     */
    async fulfillStripePayment(paymentIntentId: string) {
        // 1. Find the pending transaction
        const payment = await this.prisma.paymentTransaction.findFirst({
            where: { stripePaymentId: paymentIntentId }, // Removed redundant 'status: PENDING' to allow idempotency checks inside the transaction
            include: { 
                order: true, 
                offer: { 
                    include: { store: true, orderPart: true } 
                } 
            }
        });

        if (!payment) {
            // Check if it's a shipping / adjudication fee payment intent (not in paymentTransaction)
            const intent = await this.stripeService.getStripeClient().paymentIntents.retrieve(paymentIntentId);
            if (intent.metadata?.isMerchantSettlement === 'true') {
                return await this.fulfillMerchantSettlementPayment(intent);
            }
            if (intent.metadata?.isMerchantObligationPayment === 'true') {
                return await this.fulfillMerchantObligationPayment(intent);
            }
            if (intent.metadata?.isAdjudicationFeePayment === 'true') {
                return await this.fulfillAdjudicationFeePayment(intent);
            }
            if (intent.metadata?.isShippingPayment === 'true') {
                return await this.fulfillShippingPayment(intent);
            }

            this.logger.warn(`Stripe payment fulfillment failed: Record not found for intent ${paymentIntentId}`);
            return;
        }

        // Never credit wallets / advance fulfillment on cancelled or closed orders.
        // If Stripe already captured funds, ops must refund — do not auto-fulfill.
        const blockedFulfillStatuses = new Set([
            'CANCELLED',
            'REFUNDED',
            'CLOSED',
            'RETURNED',
            'EXPIRED',
            'REJECTED',
        ]);
        const orderStatus = String(payment.order?.status || '').toUpperCase();
        if (blockedFulfillStatuses.has(orderStatus)) {
            this.logger.error(
                `Refusing Stripe fulfillment for ${paymentIntentId}: order ${payment.orderId} is ${orderStatus}. Manual refund review required.`,
            );
            throw new BadRequestException(
                `Cannot fulfill payment — order is ${orderStatus}. Contact support for refund review.`,
            );
        }

        const stripeClient = this.stripeService.getStripeClient();
        const intentSnapshot = await stripeClient.paymentIntents.retrieve(paymentIntentId, {
            expand: ['latest_charge'],
        });
        const expectedMinor = Math.round(Number(payment.totalAmount) * 100);
        if (
            intentSnapshot.status === 'succeeded' &&
            typeof intentSnapshot.amount_received === 'number' &&
            intentSnapshot.amount_received !== expectedMinor
        ) {
            this.logger.error(
                `Stripe amount mismatch for ${paymentIntentId}: expected ${expectedMinor}, received ${intentSnapshot.amount_received}`,
            );
            throw new Error('Stripe payment amount does not match recorded transaction');
        }

        const latestCharge = (intentSnapshot as any).latest_charge;
        const stripeChargeId =
            typeof latestCharge === 'string'
                ? latestCharge
                : latestCharge?.id
                  ? String(latestCharge.id)
                  : null;
        const stripeBalanceTxnId =
            latestCharge && typeof latestCharge !== 'string'
                ? typeof latestCharge.balance_transaction === 'string'
                    ? latestCharge.balance_transaction
                    : latestCharge.balance_transaction?.id
                      ? String(latestCharge.balance_transaction.id)
                      : null
                : null;

        const existingGatewayFee = Number(payment.gatewayFee || 0);
        const gatewayFee =
            existingGatewayFee > 0
                ? existingGatewayFee
                : await this.financialConfig.computeGatewayFeeForTotal(Number(payment.totalAmount));

        // 2. Atomic Database Transaction — claim PENDING → SUCCESS once (webhook + confirm-intent safe)
        const result = await this.prisma.$transaction(async (tx) => {
            const claim = await tx.paymentTransaction.updateMany({
                where: { id: payment.id, status: 'PENDING' },
                data: {
                    status: 'SUCCESS',
                    paidAt: new Date(),
                    gatewayFee,
                    ...(stripeChargeId ? { stripeChargeId } : {}),
                    ...(stripeBalanceTxnId ? { stripeBalanceTxnId } : {}),
                },
            });

            if (claim.count === 0) {
                const existing = await tx.paymentTransaction.findUnique({
                    where: { id: payment.id },
                    select: { status: true, offerId: true },
                });
                if (existing?.status === 'SUCCESS') {
                    this.logger.log(`Payment intent ${paymentIntentId} already fulfilled. Healing offer fulfillment if needed.`);
                    if (existing.offerId) {
                        await tx.offer.updateMany({
                            where: {
                                id: existing.offerId,
                                fulfillmentStatus: OfferFulfillmentStatus.AWAITING_PAYMENT,
                            },
                            data: { fulfillmentStatus: OfferFulfillmentStatus.IN_PREPARATION },
                        });
                    }
                    return null;
                }
                throw new BadRequestException(
                    `Payment cannot be fulfilled (status: ${existing?.status ?? 'unknown'})`,
                );
            }

            const updatedPayment = await tx.paymentTransaction.findUnique({
                where: { id: payment.id },
            });
            if (!updatedPayment) {
                throw new BadRequestException('Payment record missing after fulfillment claim');
            }

            await tx.offer.update({
                where: { id: payment.offerId },
                data: { fulfillmentStatus: OfferFulfillmentStatus.IN_PREPARATION },
            });

            // b. Execute Financial Flow (Wallet & Escrow)
            const unitPrice = Number(payment.unitPrice);
            const shippingCost = Number(payment.shippingCost);
            const commission = Number(payment.commission);
            
            // Merchant Net Share = unitPrice (the basePrice set by merchant)
            // Commission and shipping are ADDED on top and belong to the platform
            const merchantNetShare = unitPrice;

            // Hold funds in Escrow (using the shared tx client for atomicity)
            // Admin share consists of commission + shippingCost
            await this.escrowService.holdFunds(
                payment.id, 
                payment.orderId, 
                payment.offer.storeId, 
                {
                    merchantAmount: merchantNetShare,
                    shippingAmount: shippingCost,
                    commissionAmount: commission,
                    gatewayFee,
                },
                tx
            );

            // Credit Merchant Wallet (Create transaction record for net amount)
            const updatedStore = await tx.store.findUnique({
                where: { id: payment.offer.storeId },
                select: { pendingBalance: true },
            });
            const vendorWalletExists = await tx.walletTransaction.findFirst({
                where: {
                    paymentId: payment.id,
                    role: 'VENDOR',
                    type: 'CREDIT',
                    transactionType: 'PAYMENT',
                },
                select: { id: true },
            });
            if (!vendorWalletExists) {
                await tx.walletTransaction.create({
                    data: {
                        userId: payment.offer.store.ownerId,
                        role: 'VENDOR',
                        paymentId: payment.id,
                        type: 'CREDIT',
                        transactionType: 'PAYMENT',
                        amount: merchantNetShare,
                        currency: 'AED',
                        description: `Payout for offer #${payment.offer.offerNumber}`,
                        balanceAfter: Number(updatedStore?.pendingBalance ?? payment.offer.store.pendingBalance ?? 0),
                    },
                });
            }

            // Admin commission ledger entry (visible in financial feed immediately)
            if (commission > 0) {
                const commissionExists = await tx.walletTransaction.findFirst({
                    where: {
                        paymentId: payment.id,
                        role: 'ADMIN',
                        type: 'CREDIT',
                        transactionType: 'COMMISSION',
                    },
                    select: { id: true },
                });
                if (!commissionExists) {
                    const adminUser = await tx.user.findFirst({
                        where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
                        select: { id: true },
                        orderBy: { createdAt: 'asc' },
                    });
                    const platformWallet = await tx.platformWallet.findFirst({
                        select: { commissionBalance: true },
                    });
                    await tx.walletTransaction.create({
                        data: {
                            userId: adminUser?.id ?? payment.customerId,
                            role: 'ADMIN',
                            paymentId: payment.id,
                            type: 'CREDIT',
                            transactionType: 'COMMISSION',
                            amount: commission,
                            currency: 'AED',
                            description: `Platform commission for offer #${payment.offer.offerNumber} — Order #${payment.order.orderNumber}`,
                            balanceAfter: Number(platformWallet?.commissionBalance ?? commission),
                        },
                    });
                }
            }

            // Gateway fee ledger (Stripe processing) — idempotent
            if (gatewayFee > 0) {
                const gatewayFeeExists = await tx.walletTransaction.findFirst({
                    where: {
                        paymentId: payment.id,
                        role: 'ADMIN',
                        transactionType: 'GATEWAY_FEE',
                    },
                    select: { id: true },
                });
                if (!gatewayFeeExists) {
                    const adminUser = await tx.user.findFirst({
                        where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
                        select: { id: true },
                        orderBy: { createdAt: 'asc' },
                    });
                    const platformWallet = await tx.platformWallet.findFirst({
                        select: { feesBalance: true },
                    });
                    await tx.walletTransaction.create({
                        data: {
                            userId: adminUser?.id ?? payment.customerId,
                            role: 'ADMIN',
                            paymentId: payment.id,
                            type: 'DEBIT',
                            transactionType: 'GATEWAY_FEE',
                            amount: gatewayFee,
                            currency: 'AED',
                            description: `Payment gateway fee for offer #${payment.offer.offerNumber} — Order #${payment.order.orderNumber}`,
                            balanceAfter: Number(platformWallet?.feesBalance ?? gatewayFee),
                            metadata: {
                                source: 'PAYMENT_CAPTURE',
                                orderId: payment.orderId,
                            },
                        },
                    });
                    await this.auditLogs.logAction(
                        {
                            orderId: payment.orderId,
                            action: 'GATEWAY_FEE_RECORDED',
                            entity: 'PaymentTransaction',
                            actorType: ActorType.SYSTEM,
                            actorId: 'PAYMENT_PROCESSOR',
                            metadata: {
                                paymentId: payment.id,
                                gatewayFee,
                                totalAmount: Number(payment.totalAmount),
                            },
                        },
                        tx,
                    );
                }
            }

            // c. Generate Invoice bundle (MASTER + PART + COMMISSION + SHIPPING + GATEWAY_FEE)
            let invoiceNumber: string | undefined;
            const companySnap = await this.resolveCompanySnapshot(tx);
            const partName =
                (payment.offer as any)?.orderPart?.name ||
                (await this.resolveOfferPartName(tx, payment.offerId, payment.order)) ||
                'Spare Part';
            const bundle = await this.invoiceSnapshot.ensurePaymentInvoiceBundle(tx, {
                orderId: payment.orderId,
                paymentId: payment.id,
                customerId: payment.customerId,
                unitPrice,
                shippingCost,
                commission,
                gatewayFee,
                totalAmount: Number(payment.totalAmount),
                currency: 'AED',
                partName,
                shippingType: (payment.order as any)?.shippingType || null,
                cartShipmentId: (payment.offer as any)?.cartShipmentId || null,
                offerId: payment.offerId,
                platformLegalNameEn: companySnap.legalNameEn,
                platformLegalNameAr: companySnap.legalNameAr,
                actorId: payment.customerId,
            });
            invoiceNumber = bundle.masterInvoiceNumber;

            // d. Check if ALL accepted offers are now paid
            const allAcceptedOffers = await tx.offer.findMany({
                where: { orderId: payment.orderId, status: 'accepted' },
                select: { id: true }
            });
            
            const paidCount = await tx.paymentTransaction.count({
                where: { 
                    orderId: payment.orderId, 
                    status: 'SUCCESS' 
                }
            });

            const orderTransitioned = paidCount >= allAcceptedOffers.length;

            return {
                payment: updatedPayment,
                invoiceNumber,
                orderTransitioned,
                storeOwnerId: payment.offer.store.ownerId,
                totalAmount: Number(payment.totalAmount),
                offerNumber: payment.offer.offerNumber,
                orderNumber: payment.order.orderNumber,
                customerId: payment.customerId,
                orderId: payment.orderId,
                unitPrice,
                shippingCost,
                requestType: (payment.order as { requestType?: string | null }).requestType ?? null,
            };
        }, { timeout: 60000 });

        // 3. Post-Transaction Notifications (Outside the DB lock for performance)
        if (result) {
            const { payment, invoiceNumber, orderTransitioned, storeOwnerId, totalAmount, offerNumber, orderNumber, customerId, orderId, unitPrice, shippingCost, requestType } = result as any;

            // Save card for future Quick Pay (non-blocking)
            this.cardsService.syncFromPaymentIntent(customerId, paymentIntentId).catch((err) =>
                this.logger.warn(`Card sync after payment failed: ${err?.message}`),
            );

            await this.offerFulfillment.recomputeOrderStatus(orderId).catch((err) =>
                this.logger.warn(`Fulfillment recompute after payment failed: ${err?.message}`),
            );

            // Always notify merchant when an offer is paid (multi: unlock that part immediately).
            // Full-order transition keeps the stronger "ready for preparation" copy.
            const prepareCopy = paymentConfirmedPrepare({
                isMulti: isMultiItemOrder({ requestType }),
                orderNumber,
            });
            await this.notifications.create({
                recipientId: storeOwnerId,
                recipientRole: 'VENDOR',
                titleAr: orderTransitioned
                    ? 'طلب جديد جاهز للتجهيز! 📦'
                    : 'تم دفع قطعة في طلب مجمع 💵',
                titleEn: orderTransitioned
                    ? 'New Order Ready for Preparation! 📦'
                    : 'A part was paid on a multi-item order 💵',
                messageAr: orderTransitioned
                    ? prepareCopy.messageAr
                    : `تم تأكيد دفع العرض #${offerNumber} في الطلب #${orderNumber}. يمكنك تجهيز هذه القطعة الآن.`,
                messageEn: orderTransitioned
                    ? prepareCopy.messageEn
                    : `Payment confirmed for offer #${offerNumber} on order #${orderNumber}. You can prepare this part now.`,
                type: 'payment',
                link: `/merchant/orders/${orderId}`,
                metadata: {
                    orderId,
                    offerId: payment.offerId,
                    invoiceNumber,
                    orderNumber,
                    offerNumber,
                    amount: totalAmount,
                    waEvent: 'INVOICE_ISSUED',
                    ctaAr: 'عرض التفاصيل',
                    ctaEn: 'View Details',
                },
            }).catch(() => {});

            // Notify Merchant / Admin
            if (orderTransitioned) {
                this.notifications.notifyAdmins({
                    titleAr: 'تم سداد طلب بنجاح 💵',
                    titleEn: 'Order Payment Successful 💵',
                    messageAr: `تم سداد مبلغ ${totalAmount} درهم للطلب #${orderNumber}.`,
                    messageEn: `Payment of AED ${totalAmount} confirmed for Order #${orderNumber}.`,
                    type: 'PAYMENT',
                    link: `/admin/orders/${orderId}`,
                    metadata: {
                        orderId,
                        amount: totalAmount,
                        ctaAr: 'عرض التفاصيل',
                        ctaEn: 'View Details',
                    }
                }).catch(() => {});
            }

            // Final Notification to customer
            await this.notifications.create({
                recipientId: customerId,
                recipientRole: 'CUSTOMER',
                type: 'payment',
                titleAr: 'تم الدفع بنجاح! 🎉',
                titleEn: 'Payment Successful! 🎉',
                messageAr: `تم دفع ${totalAmount} درهم بنجاح للعرض #${offerNumber}. نحن الآن نجهز طلبك.`,
                messageEn: `Payment of AED ${totalAmount} successful for offer #${offerNumber}. Preparation started.`,
                link: 'checkout',
                metadata: {
                    orderId,
                    invoiceNumber,
                    orderNumber,
                    amount: totalAmount,
                    waEvent: 'INVOICE_ISSUED',
                    ctaAr: 'عرض التفاصيل',
                    ctaEn: 'View Details',
                },
            }).catch(() => {});
        }
    }

    /**
     * Handle payment failures from Stripe.
     * Triggered by payment_intent.payment_failed
     */
    async handlePaymentFailure(paymentIntentId: string) {
        const payment = await this.prisma.paymentTransaction.findFirst({
            where: { stripePaymentId: paymentIntentId },
            include: { order: true }
        });

        if (!payment) return;

        // Idempotency check: don't overwrite success or already failed status
        if (payment.status !== 'PENDING') return;

        await this.prisma.paymentTransaction.update({
            where: { id: payment.id },
            data: { status: 'FAILED' }
        });

        // Notify customer about the failure
        await this.notifications.create({
            recipientId: payment.customerId,
            recipientRole: 'CUSTOMER',
            type: 'payment',
            titleAr: 'Ø¹Ø°Ø±Ø§Ù‹ØŒ ÙØ´Ù„Øª Ø¹Ù…Ù„ÙŠØ© Ø§Ù„Ø¯ÙØ¹ âŒ',
            titleEn: 'Payment Failed âŒ',
            messageAr: `Ù„Ù… Ù†ØªÙ…ÙƒÙ† Ù…Ù† Ø¥ØªÙ…Ø§Ù… Ø¹Ù…Ù„ÙŠØ© Ø§Ù„Ø¯ÙØ¹ Ù„Ù„Ø·Ù„Ø¨ #${payment.order.orderNumber}. ÙŠØ±Ø¬Ù‰ Ø§Ù„Ù…Ø­Ø§ÙˆÙ„Ø© Ù…Ø±Ø© Ø£Ø®Ø±Ù‰ Ø£Ùˆ Ø§Ø³ØªØ®Ø¯Ø§Ù… ÙˆØ³ÙŠÙ„Ø© Ø¯ÙØ¹ Ù…Ø®ØªÙ„ÙØ©.`,
            messageEn: `We couldn't process your payment for Order #${payment.order.orderNumber}. Please try again or use a different payment method.`,
            link: `checkout?orderId=${payment.orderId}`,
            metadata: { orderId: payment.orderId, failureReason: 'STRIPE_FAILURE' }
        });
    }

    async handleStripeChargeRefunded(charge: {
        payment_intent?: string | { id?: string } | null;
        amount_refunded?: number;
        amount?: number;
        refunds?: { data?: Array<{ id?: string; amount?: number; status?: string }> };
    }) {
        const piRaw = charge.payment_intent;
        const piId = typeof piRaw === 'string' ? piRaw : piRaw?.id;
        if (!piId || charge.amount_refunded == null || charge.amount == null) return;

        const payment = await this.prisma.paymentTransaction.findFirst({
            where: { stripePaymentId: piId },
        });
        if (!payment) {
            this.logger.warn(`Refund webhook: no payment row for PI ${piId}`);
            return;
        }

        const refundedMajor = charge.amount_refunded / 100;
        const fullRefund = charge.amount_refunded >= charge.amount;
        const priorRefunded = Number(payment.refundedAmount) || 0;
        const deltaMajor = Math.max(0, roundMoney2(refundedMajor - priorRefunded));
        const deltaCents = Math.round(deltaMajor * 100);

        let refundRows = Array.isArray(charge.refunds?.data) ? [...charge.refunds!.data!] : [];
        if (refundRows.length === 0 && deltaMajor > 0) {
            try {
                const listed = await this.stripeService.getStripeClient().refunds.list({
                    payment_intent: piId,
                    limit: 20,
                });
                refundRows = Array.isArray(listed?.data) ? listed.data : [];
            } catch (err) {
                this.logger.warn(
                    `Refund webhook: could not list refunds for PI ${piId}: ${(err as Error)?.message}`,
                );
            }
        }

        const succeeded = refundRows.filter(
            (r) => !r.status || String(r.status).toLowerCase() === 'succeeded',
        );
        const matchedByAmount = succeeded.find((r) => Number(r.amount) === deltaCents);
        const stripeRefundId = String(
            (matchedByAmount || succeeded[succeeded.length - 1] || refundRows[0])?.id || '',
        ).trim();

        await this.prisma.$transaction(async (tx) => {
            await tx.paymentTransaction.update({
                where: { id: payment.id },
                data: {
                    refundedAmount: refundedMajor,
                    refundedAt: fullRefund ? new Date() : payment.refundedAt ?? new Date(),
                    refundReason: payment.refundReason || 'STRIPE_CHARGE_REFUNDED',
                    ...(fullRefund ? { status: 'REFUNDED' } : {}),
                },
            });

            if (fullRefund) {
                await this.invoiceSnapshot.markPaymentInvoicesRefunded(tx, payment.id);
            }

            // Idempotent proof invoice when webhook carries a refund id (applyRefundDbUpdates is primary path)
            if (stripeRefundId && deltaMajor > 0 && payment.customerId) {
                await this.invoiceSnapshot.ensureRefundInvoice(tx, {
                    orderId: payment.orderId,
                    paymentId: payment.id,
                    customerId: payment.customerId,
                    refundAmount: matchedByAmount
                        ? roundMoney2(Number(matchedByAmount.amount) / 100)
                        : deltaMajor,
                    stripeRefundId,
                    reason: payment.refundReason || 'STRIPE_CHARGE_REFUNDED',
                });
            } else if (deltaMajor > 0 && !stripeRefundId) {
                this.logger.warn(
                    `Refund webhook: delta=${deltaMajor} but no stripe refund id for payment=${payment.id}`,
                );
            }
        });
    }

    /**
     * Get the current status of a payment for an offer.
     * Used by the frontend to verify status before/after Stripe redirection.
     * (2026 Resilient Sync)
     */
    async getPaymentStatus(customerId: string, offerId: string) {
        const payment = await this.prisma.paymentTransaction.findUnique({
            where: { offerId },
            include: { order: true }
        });

        // Soft miss: checkout sync probes every accepted offer before any intent exists.
        // Returning NONE avoids noisy 404s and is not an authorization leak (owner checked below).
        if (!payment) {
            const offer = await this.prisma.offer.findUnique({
                where: { id: offerId },
                select: {
                    id: true,
                    orderId: true,
                    order: { select: { customerId: true, status: true } },
                },
            });
            if (!offer) throw new NotFoundException('Offer not found');
            if (offer.order.customerId !== customerId) {
                throw new ForbiddenException('Not owner of this payment');
            }
            return {
                status: 'NONE',
                paidAt: null,
                transactionNumber: null,
                totalAmount: null,
                orderId: offer.orderId,
                orderStatus: offer.order.status,
            };
        }

        if (payment.customerId !== customerId) throw new ForbiddenException('Not owner of this payment');

        return {
            status: payment.status,
            paidAt: payment.paidAt,
            transactionNumber: payment.transactionNumber,
            totalAmount: payment.totalAmount,
            orderId: payment.orderId,
            orderStatus: payment.order.status,
            offerId: payment.offerId,
            fulfillmentStatus: (
                await this.prisma.offer.findUnique({
                    where: { id: offerId },
                    select: { fulfillmentStatus: true },
                })
            )?.fulfillmentStatus ?? null,
        };
    }

    /**
     * Client-side fallback when Stripe succeeds but the webhook is delayed or unavailable.
     * Verifies the PaymentIntent with Stripe and runs fulfillStripePayment if still PENDING.
     */
    async confirmPaymentIntentFromClient(customerId: string, paymentIntentId: string) {
        if (!paymentIntentId?.trim()) {
            throw new BadRequestException('paymentIntentId is required');
        }

        const payment = await this.prisma.paymentTransaction.findFirst({
            where: { stripePaymentId: paymentIntentId },
            select: { id: true, customerId: true, status: true, offerId: true },
        });

        if (!payment) {
            throw new NotFoundException('Payment record not found for this intent');
        }
        if (payment.customerId !== customerId) {
            throw new ForbiddenException('Not owner of this payment');
        }
        if (payment.status === 'SUCCESS') {
            // Heal drift: SUCCESS payment must never leave offer on AWAITING_PAYMENT
            await this.ensurePaidOfferInPreparation(payment.offerId ?? undefined);
            return { status: 'SUCCESS', alreadyFulfilled: true };
        }

        const stripeClient = this.stripeService.getStripeClient();
        const intent = await stripeClient.paymentIntents.retrieve(paymentIntentId);

        if (intent.status === 'succeeded') {
            await this.fulfillStripePayment(paymentIntentId);
            return { status: 'SUCCESS', fulfilled: true };
        }
        if (intent.status === 'processing') {
            return { status: 'PROCESSING' };
        }

        return { status: intent.status };
    }

    /**
     * SUCCESS payment must unlock merchant fulfillment (IN_PREPARATION).
     * Heals drift if webhook/confirm claimed payment without advancing the offer.
     */
    private async ensurePaidOfferInPreparation(offerId?: string | null) {
        if (!offerId) return;
        const updated = await this.prisma.offer.updateMany({
            where: {
                id: offerId,
                fulfillmentStatus: OfferFulfillmentStatus.AWAITING_PAYMENT,
            },
            data: { fulfillmentStatus: OfferFulfillmentStatus.IN_PREPARATION },
        });
        if (updated.count > 0) {
            const offer = await this.prisma.offer.findUnique({
                where: { id: offerId },
                select: { orderId: true },
            });
            if (offer?.orderId) {
                await this.prisma.order.update({
                    where: { id: offer.orderId },
                    data: { updatedAt: new Date() },
                });
                await this.offerFulfillment.recomputeOrderStatus(offer.orderId).catch((err) =>
                    this.logger.warn(
                        `Fulfillment recompute after payment heal failed: ${err?.message}`,
                    ),
                );
            }
        }
    }

    /**
     * Phase 2: Fulfill Shipping Payment (Return/Dispute)
     */
    private async fulfillShippingPayment(intent: any) {
        const { caseId, caseType } = intent.metadata || {};
        if (!caseId || !caseType) {
            this.logger.warn('Shipping fulfillment missing case metadata');
            return;
        }

        const caseBefore =
            caseType === 'return'
                ? await this.prisma.returnRequest.findUnique({ where: { id: caseId } })
                : await this.prisma.dispute.findUnique({ where: { id: caseId } });
        if (!caseBefore) {
            this.logger.warn(`Shipping case record missing for ${caseId}`);
            return;
        }
        if (
            caseBefore.shippingPaymentStatus === 'PAID' &&
            caseBefore.shippingPaymentMethod === 'STRIPE'
        ) {
            this.logger.log(`Shipping payment already fulfilled for ${caseType} ${caseId}; skipping duplicate webhook`);
            return;
        }
        const expectedMinor = Math.round(Number(caseBefore.shippingRefund || 0) * 100);
        if (typeof intent.amount_received === 'number' && intent.amount_received !== expectedMinor) {
            this.logger.error(
                `Shipping PI ${intent.id} amount mismatch: expected ${expectedMinor}, got ${intent.amount_received}`,
            );
            throw new Error('Shipping payment amount mismatch');
        }

        const modelName = caseType === 'return' ? 'returnRequest' : 'dispute';

        this.logger.log(`Fulfilling shipping payment for ${caseType} ${caseId}`);

        // DB-only TX — notifications (WhatsApp) must run AFTER commit to avoid P2028
        const updatedCase = await this.prisma.$transaction(
            async (tx) => {
                const claimed = await (tx as any)[modelName].updateMany({
                    where: {
                        id: caseId,
                        shippingPaymentStatus: { in: ['PENDING', 'INSUFFICIENT_FUNDS'] },
                    },
                    data: {
                        shippingPaymentStatus: 'PAID',
                        shippingPaymentMethod: 'STRIPE',
                        shippingStripeId: intent.id,
                        updatedAt: new Date(),
                    },
                });
                if (claimed.count === 0) {
                    this.logger.log(
                        `Shipping claim lost for ${caseType} ${caseId}; already settled`,
                    );
                    return null;
                }

                const caseRow = await (tx as any)[modelName].findUnique({ where: { id: caseId } });
                if (!caseRow) return null;

                const payeeId =
                    caseRow.shippingPayee === 'MERCHANT'
                        ? (
                              await tx.store.findUnique({
                                  where: { id: caseRow.storeId },
                                  select: { ownerId: true },
                              })
                          )?.ownerId
                        : caseRow.customerId;

                let balanceAfter = 0;
                if (caseRow.shippingPayee === 'MERCHANT') {
                    const storeRow = await tx.store.findUnique({
                        where: { id: caseRow.storeId },
                        select: { balance: true },
                    });
                    balanceAfter = Number(storeRow?.balance ?? 0);
                } else if (payeeId) {
                    const userRow = await tx.user.findUnique({
                        where: { id: payeeId },
                        select: { customerBalance: true },
                    });
                    balanceAfter = Number(userRow?.customerBalance ?? 0);
                }

                if (payeeId) {
                    await tx.walletTransaction.create({
                        data: {
                            userId: payeeId,
                            role: caseRow.shippingPayee === 'MERCHANT' ? 'VENDOR' : 'CUSTOMER',
                            type: 'DEBIT',
                            transactionType: 'SHIPPING_FEE',
                            amount: Number(caseRow.shippingRefund),
                            currency: 'AED',
                            description: `Shipping cost for ${caseType} #${caseRow.orderId} (Paid via Stripe)`,
                            balanceAfter,
                            metadata: {
                                caseId,
                                caseType,
                                paymentMethod: 'STRIPE',
                                stripeIntentId: intent.id,
                            },
                        },
                    });
                }

                return caseRow;
            },
            { timeout: 20000, maxWait: 10000 },
        );

        if (!updatedCase) return;

        await this.runReturnShippingLogistics(
            caseType,
            caseId,
            'بدء الارجاع - تم سداد تكلفة الشحن عبر Stripe',
        );

        const titleAr = 'تم سداد تكلفة الشحن!';
        const titleEn = 'Shipping Paid!';
        const messageAr = `تم استلام دفعة الشحن للطلب #${updatedCase.orderId}. عملية الإرجاع جارية الآن.`;
        const messageEn = `Shipping payment received for Order #${updatedCase.orderId}. Return process is now active.`;

        this.notifications
            .create({
                recipientId: updatedCase.customerId,
                recipientRole: 'CUSTOMER',
                type: 'order',
                titleAr,
                titleEn,
                messageAr,
                messageEn,
                link: `orders/${updatedCase.orderId}`,
                metadata: { caseId, caseType },
            })
            .catch(() => {});

        this.prisma.store
            .findUnique({ where: { id: updatedCase.storeId }, select: { ownerId: true } })
            .then((store) => {
                if (!store?.ownerId) return;
                return this.notifications.create({
                    recipientId: store.ownerId,
                    recipientRole: 'VENDOR',
                    type: 'order',
                    titleAr,
                    titleEn,
                    messageAr,
                    messageEn,
                    link: `marketplace/orders/${updatedCase.orderId}`,
                    metadata: { caseId, caseType },
                });
            })
            .catch(() => {});

        this.notifications
            .notifyAdmins({
                type: 'order',
                titleAr: `سداد شحن: ${caseType === 'return' ? 'طلب إرجاع' : 'نزاع'} #${updatedCase.orderId}`,
                titleEn: `Shipping Paid: ${caseType === 'return' ? 'Return' : 'Dispute'} #${updatedCase.orderId}`,
                messageAr: `قام ${updatedCase.shippingPayee === 'MERCHANT' ? 'التاجر' : 'العميل'} بسداد تكلفة الشحن بقيمة ${updatedCase.shippingRefund} درهم.`,
                messageEn: `${updatedCase.shippingPayee === 'MERCHANT' ? 'Merchant' : 'Customer'} paid AED ${updatedCase.shippingRefund} for shipping.`,
                link: 'resolution',
                metadata: { caseId, caseType },
            })
            .catch(() => {});

        void this.returnsFeeInvoices
            .issueFromCaseRow(updatedCase, { shippingPaid: true })
            .catch((err) =>
                this.logger.warn(
                    `Fee invoices after shipping Stripe fulfill skipped: ${(err as Error)?.message}`,
                ),
            );

        return updatedCase;
    }

    /**
     * Fulfill combined merchant checkout: mark both obligations PAID and write
     * two itemized wallet ledger rows (ADJUDICATION_FEE + SHIPPING_FEE).
     */
    private async fulfillMerchantSettlementPayment(intent: any) {
        const { caseId, caseType } = intent.metadata || {};
        if (!caseId || !caseType) {
            this.logger.warn('Merchant settlement fulfillment missing case metadata');
            return;
        }

        const modelName = caseType === 'return' ? 'returnRequest' : 'dispute';
        const caseBefore = await (this.prisma as any)[modelName].findUnique({ where: { id: caseId } });
        if (!caseBefore) {
            this.logger.warn(`Merchant settlement case missing for ${caseId}`);
            return;
        }

        const adjStillDue =
            caseBefore.adjudicationFeePaymentStatus === 'PENDING' &&
            Number(caseBefore.adjudicationFeeAmount || 0) > 0;
        const shipStillDue =
            (caseBefore.shippingPaymentStatus === 'PENDING' ||
                caseBefore.shippingPaymentStatus === 'INSUFFICIENT_FUNDS') &&
            Number(caseBefore.shippingRefund || caseBefore.shippingRoundtrip || 0) > 0;

        if (!adjStillDue && !shipStillDue) {
            this.logger.log(`Merchant settlement already complete for ${caseType} ${caseId}; skip`);
            return;
        }

        const expectedAdj = adjStillDue ? Number(caseBefore.adjudicationFeeAmount) : 0;
        const expectedShip = shipStillDue
            ? Number(caseBefore.shippingRefund || caseBefore.shippingRoundtrip || 0)
            : 0;
        const expectedMinor = Math.round((expectedAdj + expectedShip) * 100);
        // Allow full checkout total from metadata when one side raced to PAID
        const metaAdj = Number(intent.metadata?.adjFeeAmount || 0);
        const metaShip = Number(intent.metadata?.shippingAmount || 0);
        const checkoutMinor = Math.round((metaAdj + metaShip) * 100);
        if (
            typeof intent.amount_received === 'number' &&
            intent.amount_received !== expectedMinor &&
            intent.amount_received !== checkoutMinor
        ) {
            this.logger.error(
                `Settlement PI ${intent.id} amount mismatch: got ${intent.amount_received}, expected ${expectedMinor} or checkout ${checkoutMinor}`,
            );
            throw new Error('Merchant settlement payment amount mismatch');
        }

        this.logger.log(`Fulfilling merchant settlement for ${caseType} ${caseId}`);

        // DB-only transaction — NEVER await notifications/WhatsApp inside TX (was causing P2028 timeout)
        const settled = await this.prisma.$transaction(
            async (tx) => {
                const store = await tx.store.findUnique({
                    where: { id: caseBefore.storeId },
                    select: { ownerId: true, balance: true },
                });
                const payeeUserId = store?.ownerId || null;
                const balanceAfter = Number(store?.balance ?? 0);
                let adjClaimed = false;
                let shipClaimed = false;

                if (adjStillDue && expectedAdj > 0) {
                    const claimed = await (tx as any)[modelName].updateMany({
                        where: { id: caseId, adjudicationFeePaymentStatus: 'PENDING' },
                        data: {
                            adjudicationFeePaymentStatus: 'PAID',
                            adjudicationFeePaymentMethod: 'STRIPE',
                            adjudicationFeeStripeId: intent.id,
                            updatedAt: new Date(),
                        },
                    });
                    adjClaimed = claimed.count > 0;
                    if (adjClaimed && payeeUserId) {
                        await tx.walletTransaction.create({
                            data: {
                                userId: payeeUserId,
                                role: 'VENDOR',
                                type: 'DEBIT',
                                transactionType: 'ADJUDICATION_FEE',
                                amount: expectedAdj,
                                currency: 'AED',
                                description: `رسوم الحكم الإداري / Adjudication fees for ${caseType} #${caseId.substring(0, 8)} (Stripe settlement)`,
                                balanceAfter,
                                metadata: {
                                    caseId,
                                    caseType,
                                    paymentMethod: 'STRIPE',
                                    stripeIntentId: intent.id,
                                    settlementBundle: true,
                                    lineItem: 'ADJUDICATION_FEE',
                                },
                            },
                        });
                        const platformWallet = await tx.platformWallet.findFirst();
                        if (platformWallet) {
                            await tx.platformWallet.update({
                                where: { id: platformWallet.id },
                                data: {
                                    feesBalance: { increment: expectedAdj },
                                    totalRevenue: { increment: expectedAdj },
                                },
                            });
                        }
                    }
                }

                if (shipStillDue && expectedShip > 0) {
                    const claimedShip = await (tx as any)[modelName].updateMany({
                        where: {
                            id: caseId,
                            shippingPaymentStatus: { in: ['PENDING', 'INSUFFICIENT_FUNDS'] },
                        },
                        data: {
                            shippingPaymentStatus: 'PAID',
                            shippingPaymentMethod: 'STRIPE',
                            shippingStripeId: intent.id,
                            updatedAt: new Date(),
                        },
                    });
                    shipClaimed = claimedShip.count > 0;
                    if (shipClaimed && payeeUserId) {
                        await tx.walletTransaction.create({
                            data: {
                                userId: payeeUserId,
                                role: 'VENDOR',
                                type: 'DEBIT',
                                transactionType: 'SHIPPING_FEE',
                                amount: expectedShip,
                                currency: 'AED',
                                description: `لوجستيات شحن المرتجعات / Return shipping for ${caseType} #${caseBefore.orderId} (Stripe settlement)`,
                                balanceAfter,
                                metadata: {
                                    caseId,
                                    caseType,
                                    paymentMethod: 'STRIPE',
                                    stripeIntentId: intent.id,
                                    settlementBundle: true,
                                    lineItem: 'SHIPPING_FEE',
                                },
                            },
                        });
                    }
                }

                const updated = await (tx as any)[modelName].findUnique({ where: { id: caseId } });
                return { updated, payeeUserId, adjClaimed, shipClaimed };
            },
            { timeout: 20000, maxWait: 10000 },
        );

        if (settled.shipClaimed) {
            await this.runReturnShippingLogistics(
                caseType,
                caseId,
                'بدء الارجاع - سداد مجمع (رسوم حكم + شحن) عبر Stripe',
            );
        }

        // Notifications AFTER commit (WhatsApp-safe, no TX hold)
        const totalPaid =
            (settled.adjClaimed ? expectedAdj : 0) + (settled.shipClaimed ? expectedShip : 0);
        if (settled.payeeUserId && totalPaid > 0) {
            this.notifications
                .create({
                    recipientId: settled.payeeUserId,
                    recipientRole: 'VENDOR',
                    type: 'ORDER',
                    titleAr: 'تم سداد مستحقات الحكم والشحن',
                    titleEn: 'Judgment & shipping settlement paid',
                    messageAr: `تم استلام دفعة مجمّعة ${totalPaid.toFixed(2)} AED (رسوم حكم ${(settled.adjClaimed ? expectedAdj : 0).toFixed(2)} + شحن ${(settled.shipClaimed ? expectedShip : 0).toFixed(2)}).`,
                    messageEn: `Combined settlement of ${totalPaid.toFixed(2)} AED received (fees ${(settled.adjClaimed ? expectedAdj : 0).toFixed(2)} + shipping ${(settled.shipClaimed ? expectedShip : 0).toFixed(2)}).`,
                    link: `dispute-details/${caseId}`,
                    metadata: {
                        caseId,
                        caseType,
                        adjAmount: settled.adjClaimed ? expectedAdj : 0,
                        shippingAmount: settled.shipClaimed ? expectedShip : 0,
                        waEvent: 'ORDER_STATUS',
                    },
                })
                .catch((err) =>
                    this.logger.warn(`Settlement merchant notify failed: ${err?.message || err}`),
                );
        }

        if (totalPaid > 0) {
            this.notifications
                .notifyAdmins({
                    type: 'order',
                    titleAr: `سداد مجمع: رسوم حكم + شحن #${caseBefore.orderId}`,
                    titleEn: `Combined settlement: fees + shipping #${caseBefore.orderId}`,
                    messageAr: `رسوم حكم ${(settled.adjClaimed ? expectedAdj : 0).toFixed(2)} درهم + شحن ${(settled.shipClaimed ? expectedShip : 0).toFixed(2)} درهم عبر Stripe.`,
                    messageEn: `Adjudication ${(settled.adjClaimed ? expectedAdj : 0).toFixed(2)} AED + shipping ${(settled.shipClaimed ? expectedShip : 0).toFixed(2)} AED via Stripe.`,
                    link: 'resolution',
                    metadata: {
                        caseId,
                        caseType,
                        adjAmount: settled.adjClaimed ? expectedAdj : 0,
                        shippingAmount: settled.shipClaimed ? expectedShip : 0,
                    },
                })
                .catch((err) =>
                    this.logger.warn(`Settlement admin notify failed: ${err?.message || err}`),
                );
        }

        if (settled.updated) {
            void this.returnsFeeInvoices
                .issueFromCaseRow(settled.updated, {
                    adjudicationFeePaid: true,
                    shippingPaid: true,
                })
                .catch((err) =>
                    this.logger.warn(
                        `Fee invoices after settlement Stripe fulfill skipped: ${(err as Error)?.message}`,
                    ),
                );
        }

        return settled.updated;
    }

    private async fulfillAdjudicationFeePayment(intent: any) {
        const { caseId, caseType } = intent.metadata || {};
        if (!caseId || !caseType) {
            this.logger.warn('Adjudication fee fulfillment missing case metadata');
            return;
        }

        const caseBefore =
            caseType === 'return'
                ? await this.prisma.returnRequest.findUnique({ where: { id: caseId } })
                : await this.prisma.dispute.findUnique({ where: { id: caseId } });
        if (!caseBefore) {
            this.logger.warn(`Adjudication fee case missing for ${caseId}`);
            return;
        }
        // Idempotent for any prior settlement (wallet or Stripe) — prevents double platform credit
        if (caseBefore.adjudicationFeePaymentStatus === 'PAID') {
            this.logger.log(
                `Adjudication fee already paid for ${caseType} ${caseId}; skipping duplicate webhook`,
            );
            return;
        }
        if (caseBefore.adjudicationFeePaymentStatus !== 'PENDING') {
            this.logger.warn(
                `Adjudication fee not PENDING for ${caseType} ${caseId} (status=${caseBefore.adjudicationFeePaymentStatus}); skip`,
            );
            return;
        }

        const expectedMinor = Math.round(Number(caseBefore.adjudicationFeeAmount || 0) * 100);
        if (expectedMinor <= 0) {
            this.logger.warn(`Adjudication fee amount missing for ${caseId}; skip`);
            return;
        }
        if (typeof intent.amount_received === 'number' && intent.amount_received !== expectedMinor) {
            this.logger.error(
                `Adjudication fee PI ${intent.id} amount mismatch: expected ${expectedMinor}, got ${intent.amount_received}`,
            );
            throw new Error('Adjudication fee payment amount mismatch');
        }

        const modelName = caseType === 'return' ? 'returnRequest' : 'dispute';
        this.logger.log(`Fulfilling adjudication fee payment for ${caseType} ${caseId}`);

        const result = await this.prisma.$transaction(
            async (tx) => {
                const claimed = await (tx as any)[modelName].updateMany({
                    where: { id: caseId, adjudicationFeePaymentStatus: 'PENDING' },
                    data: {
                        adjudicationFeePaymentStatus: 'PAID',
                        adjudicationFeePaymentMethod: 'STRIPE',
                        adjudicationFeeStripeId: intent.id,
                        updatedAt: new Date(),
                    },
                });
                if (claimed.count === 0) {
                    this.logger.log(
                        `Adjudication fee claim lost for ${caseType} ${caseId}; already settled`,
                    );
                    return null;
                }

                const updatedCase = await (tx as any)[modelName].findUnique({ where: { id: caseId } });
                if (!updatedCase) return null;

                const payee = String(updatedCase.adjudicationFeePayee || '').toUpperCase();
                let payeeUserId: string | null = null;
                let balanceAfter = 0;

                if (payee === 'MERCHANT') {
                    const store = await tx.store.findUnique({
                        where: { id: updatedCase.storeId },
                        select: { ownerId: true, balance: true },
                    });
                    payeeUserId = store?.ownerId || null;
                    balanceAfter = Number(store?.balance ?? 0);
                } else if (payee === 'CUSTOMER') {
                    payeeUserId = updatedCase.customerId;
                    const userRow = await tx.user.findUnique({
                        where: { id: payeeUserId },
                        select: { customerBalance: true },
                    });
                    balanceAfter = Number(userRow?.customerBalance ?? 0);
                }

                const amount = Number(updatedCase.adjudicationFeeAmount || 0);

                if (payeeUserId && amount > 0) {
                    await tx.walletTransaction.create({
                        data: {
                            userId: payeeUserId,
                            role: payee === 'MERCHANT' ? 'VENDOR' : 'CUSTOMER',
                            type: 'DEBIT',
                            transactionType: 'ADJUDICATION_FEE',
                            amount,
                            currency: 'AED',
                            description: `Adjudication platform fees for ${caseType} #${caseId.substring(0, 8)} (Stripe)`,
                            balanceAfter,
                            metadata: {
                                caseId,
                                caseType,
                                paymentMethod: 'STRIPE',
                                stripeIntentId: intent.id,
                            },
                        },
                    });
                }

                const platformWallet = await tx.platformWallet.findFirst();
                if (platformWallet && amount > 0) {
                    await tx.platformWallet.update({
                        where: { id: platformWallet.id },
                        data: {
                            feesBalance: { increment: amount },
                            totalRevenue: { increment: amount },
                        },
                    });
                }

                return { updatedCase, payeeUserId, payee, amount };
            },
            { timeout: 20000, maxWait: 10000 },
        );

        if (!result) return;

        if (result.payeeUserId) {
            this.notifications
                .create({
                    recipientId: result.payeeUserId,
                    recipientRole: result.payee === 'MERCHANT' ? 'VENDOR' : 'CUSTOMER',
                    type: 'ORDER',
                    titleAr: 'تم سداد رسوم الحكم',
                    titleEn: 'Adjudication fee paid',
                    messageAr: `تم استلام دفع رسوم الحكم بقيمة ${result.amount.toFixed(2)} AED عبر Stripe.`,
                    messageEn: `Adjudication fee of ${result.amount.toFixed(2)} AED received via Stripe.`,
                    link: `dispute-details/${caseId}`,
                    metadata: { caseId, caseType, waEvent: 'ORDER_STATUS' },
                })
                .catch(() => {});
        }

        this.notifications
            .notifyAdmins({
                type: 'order',
                titleAr: `سداد رسوم حكم: ${caseType === 'return' ? 'إرجاع' : 'نزاع'} #${result.updatedCase.orderId}`,
                titleEn: `Adjudication fee paid: ${caseType === 'return' ? 'Return' : 'Dispute'} #${result.updatedCase.orderId}`,
                messageAr: `تم سداد رسوم الحكم ${result.amount.toFixed(2)} درهم عبر Stripe.`,
                messageEn: `Adjudication fees of AED ${result.amount.toFixed(2)} paid via Stripe.`,
                link: 'resolution',
                metadata: { caseId, caseType },
            })
            .catch(() => {});

        void this.returnsFeeInvoices
            .issueFromCaseRow(result.updatedCase, { adjudicationFeePaid: true })
            .catch((err) =>
                this.logger.warn(
                    `Fee invoices after adjudication Stripe fulfill skipped: ${(err as Error)?.message}`,
                ),
            );

        return result.updatedCase;
    }

    /**
     * Detect card brand from card number prefix
     */
    /**
     * Reuse an in-flight Stripe PaymentIntent when the customer retries or when
     * prefetch + pay fire close together. Prevents orphan intents and duplicate DB rows.
     */
    private async resolveOrCreateStripeIntent(
        existingStripePaymentId: string | null | undefined,
        existingStatus: string | null | undefined,
        existingTotalAmount: number,
        totalAmount: number,
        amountCents: number,
        metadata: Record<string, string>,
        stripeCustomerId: string,
    ): Promise<{ id: string; client_secret: string | null }> {
        const reusableStatuses = new Set([
            'requires_payment_method',
            'requires_confirmation',
            'requires_action',
            'processing',
        ]);

        if (
            existingStripePaymentId &&
            existingStatus === 'PENDING' &&
            existingTotalAmount === totalAmount
        ) {
            try {
                const existingIntent = await this.stripeService.retrievePaymentIntent(existingStripePaymentId);
                if (
                    reusableStatuses.has(existingIntent.status) &&
                    existingIntent.amount === amountCents &&
                    existingIntent.client_secret
                ) {
                    this.logger.debug(`Reusing Stripe PaymentIntent ${existingIntent.id}`);
                    return existingIntent;
                }
            } catch (err) {
                this.logger.warn(
                    `Could not reuse PaymentIntent ${existingStripePaymentId}: ${(err as Error).message}`,
                );
            }
        }

        return this.stripeService.createPaymentIntent(
            totalAmount.toString(),
            'AED',
            metadata,
            stripeCustomerId,
        );
    }

    /**
     * Multi-part safe part label for invoices: never fall back to order.partName
     * (legacy field = first part only) when the offer maps to a different part.
     */
    private async resolveOfferPartName(
        tx: Prisma.TransactionClient | PrismaService,
        offerId: string | null | undefined,
        order?: { partName?: string | null; parts?: { id: string; name: string }[] | null } | null,
    ): Promise<string | null> {
        if (offerId) {
            const offer = await tx.offer.findUnique({
                where: { id: offerId },
                select: {
                    orderPartId: true,
                    orderPart: { select: { name: true } },
                },
            });
            if (offer?.orderPart?.name) return offer.orderPart.name;
            if (offer?.orderPartId && Array.isArray(order?.parts)) {
                const part = order.parts.find((p) => p.id === offer.orderPartId);
                if (part?.name) return part.name;
            }
        }
        // Single-part orders only: order.partName is reliable.
        if (!order?.parts || order.parts.length <= 1) {
            return order?.partName || null;
        }
        return null;
    }

    private async resolveCompanySnapshot(tx?: Prisma.TransactionClient): Promise<{
        legalNameEn: string;
        legalNameAr: string;
    }> {
        const db = tx || this.prisma;
        try {
            const row = await db.platformSettings.findUnique({
                where: { settingKey: 'system_config' },
            });
            const company = ((row?.settingValue as Record<string, unknown>)?.company ||
                {}) as Record<string, unknown>;
            return {
                legalNameEn: String(company.legalNameEn || 'ELLIPP FZ LLC'),
                legalNameAr: String(company.legalNameAr || 'إليب ش.م.ح. - ذ.م.م'),
            };
        } catch {
            return {
                legalNameEn: 'ELLIPP FZ LLC',
                legalNameAr: 'إليب ش.م.ح. - ذ.م.م',
            };
        }
    }

    private detectCardBrand(cardNumber: string): string {
        if (cardNumber.startsWith('4')) return 'Visa';
        if (/^5[1-5]/.test(cardNumber) || /^2[2-7]/.test(cardNumber)) return 'Mastercard';
        if (cardNumber.startsWith('34') || cardNumber.startsWith('37')) return 'Amex';
        if (cardNumber.startsWith('62')) return 'UnionPay';
        return 'Unknown';
    }

    /**
     * Get pending (unpaid) accepted offers and their orders for the billing page
     */
    async getPendingPayments(userId: string) {
        // Find orders where customer owns it, and there's at least one ACCEPTED offer
        // that does NOT have a successful payment transaction
        return this.prisma.order.findMany({
            where: {
                customerId: userId,
                offers: {
                    some: {
                        status: 'accepted',
                        payments: {
                            none: {
                                status: 'SUCCESS'
                            }
                        }
                    }
                }
            },
            include: {
                offers: {
                    where: {
                        status: 'accepted',
                        payments: {
                            none: {
                                status: 'SUCCESS'
                            }
                        }
                    },
                    include: {
                        store: true
                    }
                },
                customer: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        phone: true,
                        countryCode: true,
                        country: true,
                    }
                },
                shippingAddresses: true,
                parts: true,
                store: true
            },
            orderBy: { createdAt: 'desc' }
        });
    }

    /**
     * Get pending payments for a merchant (accepted but unpaid offers from their store)
     */
    async getMerchantPendingPayments(userId: string) {
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId }
        });

        if (!store) return [];

        return this.prisma.order.findMany({
            where: {
                offers: {
                    some: {
                        storeId: store.id,
                        status: 'accepted',
                        payments: {
                            none: {
                                status: 'SUCCESS'
                            }
                        }
                    }
                }
            },
            include: {
                offers: {
                    where: {
                        storeId: store.id,
                        status: 'accepted',
                        payments: {
                            none: {
                                status: 'SUCCESS'
                            }
                        }
                    },
                    include: {
                        store: true
                    }
                },
                customer: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        phone: true,
                        countryCode: true,
                        country: true,
                    }
                },
                shippingAddresses: true,
                parts: true,
                store: true
            },
            orderBy: { createdAt: 'desc' }
        });
    }

    // --- New Wallet APIs ---

    async getCustomerWalletDashboard(userId: string) {
        await this.completionFinance.healCustomerCompletionRewards(userId, 20).catch((err) => {
            this.logger.warn(
                `Customer wallet completion heal skipped: ${err instanceof Error ? err.message : String(err)}`,
            );
        });

        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const referralWindowCutoff = new Date(
            Date.now() - REFERRAL_WINDOW_DAYS * 24 * 60 * 60 * 1000,
        );

        const [
            user,
            ordersCount,
            pendingOwnOrders,
            pendingReferralOrders,
            transactions,
            rewardTxs,
            walletDebitStats,
            purchasesFromPayments,
            completedOrders,
            refundedAmount,
            orderProfitTxs,
        ] = await Promise.all([
            this.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    totalSpent: true,
                    loyaltyPoints: true,
                    loyaltyTier: true,
                    referralCount: true,
                    referralCode: true,
                    customerBalance: true,
                    pointsLastResetAt: true,
                    name: true,
                    withdrawalsFrozen: true,
                    withdrawalFreezeNote: true,
                    orderLimit: true,
                    restrictionAlertMessage: true,
                    stripeOnboarded: true,
                    stripeAccountId: true,
                },
            }),
            this.prisma.order.aggregate({
                where: { customerId: userId },
                _count: { id: true },
            }),
            this.prisma.order.findMany({
                where: {
                    customerId: userId,
                    status: { in: [...CUSTOMER_PENDING_REWARD_ORDER_STATUSES] },
                },
                include: {
                    payments: {
                        where: { status: 'SUCCESS' },
                        include: {
                            offer: { select: { fulfillmentStatus: true } },
                        },
                    },
                },
            }),
            this.prisma.order.findMany({
                where: {
                    status: { in: [...CUSTOMER_PENDING_REWARD_ORDER_STATUSES] },
                    customer: {
                        referredById: userId,
                        ...buildActiveReferralWindowFilter(referralWindowCutoff),
                    },
                },
                include: {
                    payments: {
                        where: { status: 'SUCCESS' },
                        include: {
                            offer: { select: { fulfillmentStatus: true } },
                        },
                    },
                },
            }),
            this.getCustomerTransactions(userId),
            this.prisma.walletTransaction.findMany({
                where: {
                    userId,
                    role: 'CUSTOMER',
                    transactionType: { in: ['ORDER_PROFIT', 'REFERRAL_PROFIT'] },
                },
                select: {
                    amount: true,
                    type: true,
                    transactionType: true,
                    createdAt: true,
                },
            }),
            this.prisma.walletTransaction.aggregate({
                where: {
                    userId,
                    role: 'CUSTOMER',
                    type: 'DEBIT',
                    transactionType: { in: ['SHIPPING_FEE', 'PENALTY', 'WITHDRAWAL'] },
                },
                _sum: { amount: true },
            }),
            computeCustomerTotalPurchases(this.prisma, userId),
            computeCustomerCompletedOrdersCount(this.prisma, userId),
            computeRefundedAmount(this.prisma, userId),
            this.prisma.walletTransaction.findMany({
                where: {
                    userId,
                    role: 'CUSTOMER',
                    transactionType: { in: ['ORDER_PROFIT', 'REFERRAL_PROFIT'] },
                },
                select: { amount: true, type: true, transactionType: true, metadata: true },
            }),
        ]);

        if (!user) throw new NotFoundException('User not found');

        const finConfig = await this.financialConfig.getConfig();
        const tierCashbackRate = this.financialConfig.getCustomerCashbackRate(
            user.loyaltyTier,
            finConfig,
        );
        const rewardSplits = splitRewardAggregates(rewardTxs, startOfMonth);
        const rewardedOrderIds = extractFullyRewardedOrderIds(orderProfitTxs);
        const rewardedOfferIds = extractRewardedOfferIds(orderProfitTxs);
        const allProfitOrderIds = extractOrderProfitOrderIds(orderProfitTxs);
        const pendingLoyaltyRewards = Number(
            (
                computePendingLoyaltyFromOrders(
                    pendingOwnOrders,
                    tierCashbackRate,
                    rewardedOrderIds,
                    rewardedOfferIds,
                )
            ).toFixed(2),
        );
        const pendingReferralRewards = computePendingReferralFromOrders(
            pendingReferralOrders.filter((order) => !rewardedOrderIds.has(order.id)),
        );

        let prematureCashbackHeld = 0;
        let prematureReferralHeld = 0;
        let prematureLoyaltyPointsHeld = 0;
        if (allProfitOrderIds.size > 0) {
            const rewardedOrders = await this.prisma.order.findMany({
                where: { id: { in: [...allProfitOrderIds] } },
                select: { id: true, status: true },
            });
            const terminalSet = new Set<string>(CUSTOMER_TERMINAL_REWARD_STATUSES);
            const nonTerminalRewardedIds = new Set(
                rewardedOrders
                    .filter((o) => !terminalSet.has(o.status))
                    .map((o) => o.id),
            );
            if (nonTerminalRewardedIds.size > 0) {
                const warrantyExchanges = await this.prisma.returnRequest.findMany({
                    where: {
                        orderId: { in: [...nonTerminalRewardedIds] },
                        ...OPEN_WARRANTY_EXCHANGE_RETURN_FILTER,
                    },
                    select: { orderId: true },
                });
                for (const r of warrantyExchanges) nonTerminalRewardedIds.delete(r.orderId);
            }
            prematureCashbackHeld = sumPrematureOrderProfit(
                orderProfitTxs,
                nonTerminalRewardedIds,
            );
            prematureReferralHeld = sumPrematureReferralProfit(
                orderProfitTxs,
                nonTerminalRewardedIds,
            );
            prematureLoyaltyPointsHeld = sumPrematureLoyaltyPoints(
                orderProfitTxs,
                nonTerminalRewardedIds,
            );
        }

        const pendingLoyaltyPoints = computePendingLoyaltyPointsFromOrders(
            pendingOwnOrders,
            rewardedOrderIds,
            rewardedOfferIds,
        ) + prematureLoyaltyPointsHeld;
        const availableLoyaltyPoints = Math.max(
            0,
            Number(user.loyaltyPoints || 0) - prematureLoyaltyPointsHeld,
        );

        const pendingLoyaltyDisplayed = Number(
            (pendingLoyaltyRewards + prematureCashbackHeld).toFixed(2),
        );
        const pendingReferralDisplayed = Number(
            (pendingReferralRewards + prematureReferralHeld).toFixed(2),
        );
        const pendingRewards = pendingLoyaltyDisplayed + pendingReferralDisplayed;

        const rawCustomerBalance = Number(user.customerBalance || 0);
        const availableBalance = computeCustomerAvailableBalance(
            rawCustomerBalance,
            prematureCashbackHeld + prematureReferralHeld,
        );

        const totalOrdersCount = ordersCount._count.id;
        const orderCompletionRate =
            totalOrdersCount > 0 ? (completedOrders / totalOrdersCount) * 100 : 100;

        const totalSpent = await reconcileUserTotalSpent(
            this.prisma,
            userId,
            purchasesFromPayments,
            Number(user.totalSpent || 0),
        );
        const totalPurchases = purchasesFromPayments;

        const lifetimeCredits = rewardSplits.lifetimeLoyalty + rewardSplits.lifetimeReferral;
        const netRewardsEarned = computeLedgerNetRewards(rewardTxs);

        return {
            stats: {
                ...user,
                customerBalance: rawCustomerBalance,
                availableBalance,
                prematureCashbackHeld,
                totalSpent,
                totalPurchases,
                monthlyLoyaltyRewards: rewardSplits.monthlyLoyalty,
                monthlyReferralRewards: rewardSplits.monthlyReferral,
                monthlyRewards:
                    rewardSplits.monthlyLoyalty + rewardSplits.monthlyReferral,
                pendingLoyaltyRewards: pendingLoyaltyDisplayed,
                pendingLoyaltyPoints,
                availableLoyaltyPoints,
                pendingReferralRewards: pendingReferralDisplayed,
                pendingRewards,
                refundedAmount,
                walletDeductions: Number(walletDebitStats._sum.amount || 0),
                totalRewardsEarned: Number(lifetimeCredits.toFixed(2)),
                netRewardsEarned,
                completedOrders,
                totalOrdersCount,
                orderCompletionRate: Math.round(orderCompletionRate),
                acceptanceRate: Math.round(orderCompletionRate),
                tierCashbackRate: tierCashbackRate * 100,
                profitPercentage: tierCashbackRate * 100,
                referralRate: 0.01,
                referralWindowDays: REFERRAL_WINDOW_DAYS,
                loyaltyConfig: {
                    tiers: finConfig.loyaltyTiers,
                    thresholds: finConfig.customerTierThresholds,
                },
            },
            transactions,
            withdrawalLimits: await this.financialConfig.getWithdrawalLimitsForUser(userId),
        };
    }

    async getCustomerWallet(userId: string) {
        const dashboard = await this.getCustomerWalletDashboard(userId);
        return dashboard.stats;
    }

    async getCustomerTransactions(userId: string) {
        const [payments, walletTxs] = await Promise.all([
            // 1. Fetch standard payment transactions
            this.prisma.paymentTransaction.findMany({
                where: { customerId: userId, status: { not: 'FAILED' } },
                include: { 
                    order: {
                        select: {
                            id: true,
                            orderNumber: true,
                            status: true
                        }
                    }
                }
            }),
            // 2. Fetch wallet-specific transactions (Loyalty, Referrals, Refunds, Withdrawals)
            this.prisma.walletTransaction.findMany({
                where: { userId, role: 'CUSTOMER' },
                orderBy: { createdAt: 'desc' },
                include: {
                    payment: {
                        select: {
                            orderId: true,
                            order: {
                                select: {
                                    id: true,
                                    orderNumber: true,
                                    status: true,
                                },
                            },
                        },
                    },
                },
            })
        ]);

        // Resolve order numbers for wallet rows that only store orderId in metadata
        const metaOrderIds = [
            ...new Set(
                walletTxs
                    .filter((w) => !w.payment?.order)
                    .map((w) => {
                        const meta = (w.metadata as Record<string, unknown>) || {};
                        const id = meta.orderId ?? meta.order_id;
                        return id != null ? String(id) : null;
                    })
                    .filter((id): id is string => !!id),
            ),
        ];
        const metaOrders =
            metaOrderIds.length > 0
                ? await this.prisma.order.findMany({
                      where: { id: { in: metaOrderIds } },
                      select: { id: true, orderNumber: true, status: true },
                  })
                : [];
        const orderById = new Map(metaOrders.map((o) => [o.id, o]));

        // 3. Normalize and merge for a unified 2026 ledger
        const unifiedLedger = [
            ...payments.map((p) =>
                enrichLedgerRow({
                    id: p.id,
                    amount: Number(p.totalAmount),
                    type: 'DEBIT',
                    transactionType: 'PAYMENT',
                    status: p.status,
                    createdAt: p.createdAt,
                    description: `Payment for Order #${p.order?.orderNumber || 'N/A'}`,
                    order: p.order,
                    metadata: { offerId: p.offerId, transactionNumber: p.transactionNumber },
                }),
            ),
            ...walletTxs.map((w) => {
                const meta = (w.metadata as Record<string, unknown>) || {};
                const metaOrderId = meta.orderId ?? meta.order_id;
                const linkedOrder =
                    w.payment?.order ||
                    (metaOrderId != null ? orderById.get(String(metaOrderId)) : undefined) ||
                    undefined;
                return enrichLedgerRow({
                    id: w.id,
                    amount: Number(w.amount),
                    type: w.type,
                    transactionType: w.transactionType,
                    status: 'SUCCESS',
                    createdAt: w.createdAt,
                    description: w.description,
                    order: linkedOrder
                        ? {
                              id: (linkedOrder as any).id,
                              orderNumber: linkedOrder.orderNumber,
                              status: (linkedOrder as any).status,
                          }
                        : undefined,
                    metadata: w.metadata,
                    payment: w.payment,
                });
            }),
        ];

        // 4. Sort by date descending (Real-time Audit Trail)
        return unifiedLedger.sort((a, b) => 
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }

    async getMerchantWalletDashboard(userId: string, filters?: { startDate?: string; endDate?: string }) {
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            include: { owner: true }
        });

        if (!store) throw new NotFoundException('Store not found');

        const dateFilter: any = {};
        if (filters?.startDate) dateFilter.gte = new Date(filters.startDate);
        if (filters?.endDate) {
            const end = new Date(filters.endDate);
            end.setHours(23, 59, 59, 999);
            dateFilter.lte = end;
        }
        const hasDateFilter = Object.keys(dateFilter).length > 0;

        await this.syncMerchantEscrowReleases(store.id);
        const refreshedStoreEarly = await this.prisma.store.findUnique({
            where: { id: store.id },
            select: { balance: true, pendingBalance: true, frozenBalance: true },
        });
        if (refreshedStoreEarly) {
            store.balance = refreshedStoreEarly.balance;
            store.pendingBalance = refreshedStoreEarly.pendingBalance;
            store.frozenBalance = refreshedStoreEarly.frozenBalance;
        }

        // 1. Parallel fetch: KPI aggregates (always all-time) + filtered ledger for table
        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        const [
            walletActions,
            allTimeVendorTxs,
            allTimeReferralTxs,
            merchantGrossSales,
            completedOrderCount,
        ] = await Promise.all([
        this.prisma.walletTransaction.findMany({
            where: { 
                userId: store.ownerId,
                role: 'VENDOR',
                ...(hasDateFilter ? { createdAt: dateFilter } : {})
            },
            include: {
                payment: {
                    include: {
                        order: {
                            select: {
                                id: true,
                                orderNumber: true,
                                status: true
                            }
                        }
                    }
                },
                escrow: {
                    include: {
                        order: {
                            select: {
                                id: true,
                                orderNumber: true,
                                status: true
                            }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        }),
        this.prisma.walletTransaction.findMany({
            where: { userId: store.ownerId, role: 'VENDOR' },
            select: {
                amount: true,
                type: true,
                transactionType: true,
                paymentId: true,
                escrowId: true,
                payment: { select: { status: true } },
            },
        }),
        this.prisma.walletTransaction.findMany({
            where: {
                userId: store.ownerId,
                transactionType: 'REFERRAL_PROFIT',
                type: 'CREDIT',
            },
            select: { amount: true },
        }),
        computeMerchantGrossSales(this.prisma, store.id),
        computeCompletedOrdersCount(this.prisma, store.id),
        ]);

        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        // 2. Variables & FSM Definitions
        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        const stats = {
            available: 0, 
            pending: 0,   
            frozen: 0,    
            totalSales: 0, 
            netEarnings: 0, 
            completedOrders: 0, 
            referralCount: store.owner.referralCount,
            loyaltyPoints: store.owner.loyaltyPoints,
            pendingRewards: 0,
            monthlyRewards: 0,
            earnedReferralProfits: 0 
        };

        const tierConfig: Record<string, { rate: number; benefits: { ar: string; en: string }[] }> = {};
        const finConfig = await this.financialConfig.getConfig();
        const storeRules = finConfig.storeLoyaltyTiers;
        const staticBenefits: Record<string, { ar: string; en: string }[]> = {
            BASIC: [{ ar: 'شارة بائع موثوق', en: 'Verified Seller Badge' }],
            SILVER: [
                { ar: 'شارة بائع موثوق', en: 'Verified Seller Badge' },
                { ar: 'أولوية في نتائج البحث', en: 'Search Result Priority' },
            ],
            GOLD: [
                { ar: 'شارة بائع موثوق', en: 'Verified Seller Badge' },
                { ar: 'أولوية في نتائج البحث', en: 'Search Result Priority' },
            ],
            VIP: [
                { ar: 'شارة بائع موثوق', en: 'Verified Seller Badge' },
                { ar: 'أولوية في نتائج البحث', en: 'Search Result Priority' },
                { ar: 'مدير حساب VIP (24/7)', en: '24/7 VIP Account Manager' },
            ],
            ELITE: [
                { ar: 'أعلى مستوى — دعوة فقط', en: 'Invite-only top tier' },
                { ar: 'مدير حساب VIP (24/7)', en: '24/7 VIP Account Manager' },
                { ar: 'أولوية قصوى في الطلبات والظهور', en: 'Maximum order and visibility priority' },
            ],
        };
        for (const tier of ['BASIC', 'SILVER', 'GOLD', 'VIP', 'ELITE']) {
            tierConfig[tier] = {
                rate: storeRules[tier]?.rate ?? 0.02,
                benefits: staticBenefits[tier] ?? staticBenefits.BASIC,
            };
        }
        
        const currentTierData = tierConfig[store.loyaltyTier] || tierConfig.BASIC;
        const userRate = currentTierData.rate;

        const tiers = ['BASIC', 'SILVER', 'GOLD', 'VIP', 'ELITE'];
        const currentIdx = tiers.indexOf(store.loyaltyTier);
        const nextTier = currentIdx < tiers.length - 1 ? tiers[currentIdx + 1] : null;
        const nextTierData = nextTier ? tierConfig[nextTier] : null;

        const ACTIVE_STATUSES = [...CUSTOMER_PENDING_REWARD_ORDER_STATUSES];

        // 3. KPI cards — always all-time (never date-filtered)
        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        const escrowBalances = await computeMerchantEscrowBalances(
            this.prisma,
            store.id,
        );
        const storedPending = Number(store.pendingBalance);
        const storedFrozen = Number(store.frozenBalance);
        if (
            Math.abs(storedPending - escrowBalances.pending) > 0.01 ||
            Math.abs(storedFrozen - escrowBalances.frozen) > 0.01
        ) {
            void reconcileStoreWalletFromEscrow(this.prisma, store.id).catch(
                () => undefined,
            );
        }

        stats.available = Number(store.balance);
        stats.pending = escrowBalances.pending;
        stats.frozen = escrowBalances.frozen;

        stats.totalSales = merchantGrossSales;

        stats.completedOrders = completedOrderCount;

        // Referral profits (all-time) â€” credits personal customerBalance, role CUSTOMER
        stats.earnedReferralProfits = allTimeReferralTxs.reduce(
            (sum, tx) => sum + Number(tx.amount),
            0,
        );

        const ledgerNetProfit = computeLedgerNetProfit(allTimeVendorTxs);
        const totalWalletBalance =
            stats.available + stats.pending + stats.frozen;
        // ØµØ§ÙÙŠ Ø§Ù„Ø£Ø±Ø¨Ø§Ø­ = Ù…Ø¨ÙŠØ¹Ø§Øª/Ø¥Ø­Ø§Ù„Ø§Øª Ù…Ø¹ØªØ±Ù Ø¨Ù‡Ø§ ÙÙŠ Ø§Ù„Ø³Ø¬Ù„Ø› Ø¥Ø¬Ù…Ø§Ù„ÙŠ Ø§Ù„Ø±ØµÙŠØ¯ = Ù…Ø³ØªØ­Ù‚ + Ù…Ø¹Ù„Ù‘Ù‚ + Ù…Ø¬Ù…Ù‘Ø¯
        stats.netEarnings = ledgerNetProfit;

        (stats as any).totalWalletBalance = Number(totalWalletBalance.toFixed(2));
        (stats as any).ledgerNetProfit = ledgerNetProfit;
        (stats as any).merchantShareTotal = merchantGrossSales;

        // Sync store counters from live payment aggregates (including zero after refunds).
        if (
            Math.abs(Number(store.lifetimeEarnings) - merchantGrossSales) > 0.01 ||
            Number(store.completedOrdersCount || 0) !== completedOrderCount
        ) {
            void this.prisma.store
                .update({
                    where: { id: store.id },
                    data: {
                        lifetimeEarnings: merchantGrossSales,
                        completedOrdersCount: completedOrderCount,
                    },
                })
                .catch(() => undefined);
        }

        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        // 4. Monthly Context
        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const monthlyAggr = await this.prisma.walletTransaction.aggregate({
            where: {
                userId: store.ownerId,
                type: 'CREDIT',
                transactionType: 'REFERRAL_PROFIT',
                createdAt: { gte: startOfMonth }
            },
            _sum: { amount: true }
        });
        stats.monthlyRewards = Number(monthlyAggr._sum.amount || 0);

        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        // 6. True Pending Referral Rewards (1% of platform commission + 6-month window)
        //    Active orders from referred users still inside their referral window
        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        const REFERRAL_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;
        const windowCutoff = new Date(Date.now() - REFERRAL_WINDOW_MS);

        const pendingReferrals = await this.prisma.order.findMany({
            where: {
                status: { in: ACTIVE_STATUSES as any },
                customer: {
                    referredById: store.ownerId,
                    ...buildActiveReferralWindowFilter(windowCutoff),
                } as any
            },
            include: { payments: { where: { status: 'SUCCESS' } } }
        });

        stats.pendingRewards = computePendingReferralFromOrders(
            pendingReferrals as Array<{ payments: Array<{ commission?: unknown }> }>,
        );

        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        // 7. Notifications
        // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
        const notifications = await this.prisma.notification.findMany({
            where: { recipientId: userId, recipientRole: 'MERCHANT' },
            orderBy: { createdAt: 'desc' },
            take: 5
        });

        const openCases = await countOpenMerchantCases(this.prisma, store.id);
        let pendingLiabilitiesTotal = 0;
        let obligationsTotalDue = 0;
        try {
            const pendingLiabilities = await loadStorePendingLiabilities(this.prisma, store.id);
            pendingLiabilitiesTotal = pendingLiabilities.total;
            const obligations = await loadMerchantObligationsLedger(this.prisma, store.id);
            obligationsTotalDue = obligations.totalDue;
        } catch (err) {
            this.logger.warn(
                `Merchant wallet liabilities lookup failed for store ${store.id}: ${
                    err instanceof Error ? err.message : String(err)
                }`,
            );
        }
        const netAvailable = Math.max(0, Number(stats.available) - pendingLiabilitiesTotal);
        const financialCfg = await this.financialConfig.getConfig();
        const withdrawalGovernance = buildWithdrawalGovernance(netAvailable, openCases, {
            enabled: financialCfg.disputeWithdrawalHoldEnabled,
            holdPercent: financialCfg.disputeWithdrawalHoldPercent,
        });
        const withdrawalLimits = await this.financialConfig.getWithdrawalLimitsForStore(store.id);

        return {
            stats: {
                ...stats,
                available: Number(stats.available.toFixed(2)),
                pending: Number(stats.pending.toFixed(2)),
                frozen: Number(stats.frozen.toFixed(2)),
                pendingLiabilities: Number(pendingLiabilitiesTotal.toFixed(2)),
                /** UI obligations total (includes posted cancel gateway fees still OPEN). */
                obligationsTotalDue: Number(obligationsTotalDue.toFixed(2)),
                maxWithdrawableNet: Number(netAvailable.toFixed(2)),
                totalSales: Number(stats.totalSales.toFixed(2)),
                netEarnings: Number(stats.netEarnings.toFixed(2)),
                totalWalletBalance: Number((stats as any).totalWalletBalance),
                ledgerNetProfit: Number((stats as any).ledgerNetProfit),
                merchantShareTotal: Number((stats as any).merchantShareTotal),
                loyaltyTier: store.loyaltyTier,
                performanceScore: Number(store.performanceScore),
                rating: Number(store.rating),
                storeName: store.name || 'Merchant',
                storeId: store.id,
                referralCode: await (async () => {
                    if (store.owner.referralCode) return store.owner.referralCode;
                    let code = '';
                    let isUnique = false;
                    while (!isUnique) {
                        code = Math.random().toString(36).substring(2, 8).toUpperCase();
                        const existing = await this.prisma.user.findUnique({ where: { referralCode: code } });
                        if (!existing) isUnique = true;
                    }
                    await this.prisma.user.update({ where: { id: userId }, data: { referralCode: code } });
                    return code;
                })(),
                profitPercentage: 1, // Fixed 1% referral commission (independent of loyalty tier)
                referralWindowDays: 180,
                tierBenefits: currentTierData.benefits,
                nextTierBenefits: nextTierData?.benefits || [],
                stripeOnboarded: store.stripeOnboarded,
                stripeAccountId: store.stripeAccountId,
                withdrawalsFrozen: store.owner.withdrawalsFrozen,
                withdrawalFreezeNote: store.owner.withdrawalFreezeNote,
                orderLimit: store.owner.orderLimit,
                restrictionAlertMessage: store.owner.restrictionAlertMessage,
                referralCustomerBalance: Number(store.owner.customerBalance || 0),
                ...withdrawalGovernance,
            },
            withdrawalLimits,
            notifications,
            transactions: walletActions.map((w) =>
                enrichLedgerRow({
                    ...w,
                    amount: Number(w.amount),
                    order: w.payment?.order || w.escrow?.order || undefined,
                }),
            ),
        };
    }

    async getMerchantWallet(userId: string) {
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            select: {
                id: true,
                balance: true,
                pendingBalance: true,
                frozenBalance: true,
                stripeAccountId: true,
                stripeOnboarded: true,
                payoutSchedule: true,
                lifetimeEarnings: true,
            },
        });

        if (!store) throw new NotFoundException('Store not found');

        const balance = Number(store.balance);
        const escrowBalances = await computeMerchantEscrowBalances(
            this.prisma,
            store.id,
        );
        const pendingBalance = escrowBalances.pending;
        const frozenBalance = escrowBalances.frozen;
        const totalSales = await computeMerchantGrossSales(this.prisma, store.id);
        const vendorTxs = await this.prisma.walletTransaction.findMany({
            where: { userId, role: 'VENDOR' },
            select: {
                amount: true,
                type: true,
                transactionType: true,
                paymentId: true,
                escrowId: true,
                payment: { select: { status: true } },
            },
        });
        const ledgerNetProfit = computeLedgerNetProfit(vendorTxs);

        return {
            ...store,
            balance,
            pendingBalance,
            frozenBalance,
            totalSales,
            netEarnings: ledgerNetProfit,
            totalWalletBalance: balance + pendingBalance + frozenBalance,
            ledgerNetProfit,
        };
    }

    async getMerchantTransactions(userId: string) {
        const store = await this.prisma.store.findUnique({ where: { ownerId: userId }});
        if(!store) throw new NotFoundException('Store not found');

        const rows = await this.prisma.walletTransaction.findMany({
            where: { userId: store.ownerId, role: 'VENDOR' },
            orderBy: { createdAt: 'desc' },
            include: {
                payment: {
                    select: {
                        orderId: true,
                        order: {
                            select: {
                                id: true,
                                orderNumber: true,
                                status: true
                            }
                        }
                    }
                },
                escrow: {
                    include: {
                        order: {
                            select: {
                                id: true,
                                orderNumber: true,
                                status: true,
                            },
                        },
                    },
                },
            }
        });

        return rows.map((w) =>
            enrichLedgerRow({
                ...w,
                amount: Number(w.amount),
                order: w.payment?.order || w.escrow?.order || undefined,
            }),
        );
    }

    async getMerchantObligations(userId: string) {
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            select: { id: true, ownerId: true },
        });
        if (!store || store.ownerId !== userId) {
            throw new NotFoundException('Store not found');
        }
        return loadMerchantObligationsLedger(this.prisma, store.id);
    }

    private parseSelectedObligationIds(raw: unknown): string[] {
        try {
            return parseObligationLineIds(raw);
        } catch (err) {
            if (err instanceof ObligationSelectionError) throw new BadRequestException(err.message);
            throw err;
        }
    }

    private pickOpenObligations<T extends { id: string; status: string; amount: number }>(
        lines: T[],
        ids: string[],
    ): { lines: T[]; amount: number } {
        try {
            return selectOpenLines(lines, ids);
        } catch (err) {
            if (err instanceof ObligationSelectionError) throw new BadRequestException(err.message);
            throw err;
        }
    }

    /**
     * Stripe Checkout for the OPEN obligations the merchant selected.
     * The amount is recomputed on the server from those line ids.
     */
    async createMerchantObligationCheckoutSession(
        userId: string,
        frontendUrl?: string,
        lineIdsRaw?: unknown,
    ) {
        const lineIds = this.parseSelectedObligationIds(lineIdsRaw);
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            include: { owner: { select: { id: true, email: true } } },
        });
        if (!store || store.ownerId !== userId) {
            throw new ForbiddenException('Store not found for this merchant');
        }

        const ledger = await loadMerchantObligationsLedger(this.prisma, store.id);
        const selected = this.pickOpenObligations(ledger.lines, lineIds);
        const openLines = selected.lines;
        const amount = selected.amount;
        const expectedMinor = Math.round(amount * 100);
        if (expectedMinor < 50) {
            throw new BadRequestException('Obligation amount is below Stripe minimum');
        }

        const baseUrl = (frontendUrl || process.env.FRONTEND_URL || 'https://e-tashleh.net').replace(
            /\/$/,
            '',
        );
        // Prevent open redirects — only same-origin frontend return.
        if (frontendUrl) {
            try {
                const allowedOrigin = new URL(
                    (process.env.FRONTEND_URL || 'https://e-tashleh.net').replace(/\/$/, ''),
                ).origin;
                const requested = new URL(frontendUrl.replace(/\/$/, ''));
                if (allowedOrigin !== requested.origin) {
                    throw new BadRequestException('Invalid frontend URL');
                }
            } catch (err) {
                if (err instanceof BadRequestException) throw err;
                throw new BadRequestException('Invalid frontend URL');
            }
        }

        const successUrl = `${baseUrl}/dashboard/wallet?obligationPayment=success&session_id={CHECKOUT_SESSION_ID}`;
        const cancelUrl = `${baseUrl}/dashboard/wallet?obligationPayment=cancel`;

        const session = await this.stripeService.createCheckoutSession({
            amount: amount.toFixed(2),
            currency: 'AED',
            successUrl,
            cancelUrl,
            customerEmail: store.owner?.email || undefined,
            metadata: {
                isMerchantObligationPayment: 'true',
                storeId: store.id,
                merchantUserId: userId,
                obligationAmount: amount.toFixed(2),
                obligationLineCount: String(openLines.length),
                ...packLineIds(lineIds),
            },
            lineItems: [
                {
                    name: 'Store obligations settlement',
                    description: `تسوية التزامات متجر — ${openLines.length} بند(ود)`,
                    amount: amount.toFixed(2),
                },
            ],
        });

        return {
            url: session.url,
            sessionId: session.id,
            amount,
            lineCount: openLines.length,
        };
    }

    async confirmMerchantObligationFromClient(
        userId: string,
        sessionId?: string,
        paymentIntentId?: string,
    ) {
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            select: { id: true, ownerId: true },
        });
        if (!store || store.ownerId !== userId) {
            throw new ForbiddenException('Store not found for this merchant');
        }

        const stripe = this.stripeService.getStripeClient();
        let intentId = paymentIntentId || '';

        if (sessionId) {
            const session = await stripe.checkout.sessions.retrieve(sessionId);
            if (session.metadata?.storeId && session.metadata.storeId !== store.id) {
                throw new ForbiddenException('Checkout session does not belong to this store');
            }
            if (session.metadata?.isMerchantObligationPayment !== 'true') {
                throw new BadRequestException('Not an obligation checkout session');
            }
            if (session.payment_status !== 'paid' && session.status !== 'complete') {
                return { status: 'pending', paid: false };
            }
            const pi = session.payment_intent;
            intentId = typeof pi === 'string' ? pi : pi?.id || '';
        }

        if (!intentId) {
            throw new BadRequestException('paymentIntentId or sessionId required');
        }

        const intent = await stripe.paymentIntents.retrieve(intentId);
        if (intent.metadata?.storeId && intent.metadata.storeId !== store.id) {
            throw new ForbiddenException('Payment does not belong to this store');
        }
        if (intent.metadata?.isMerchantObligationPayment !== 'true') {
            throw new BadRequestException('Not an obligation payment intent');
        }
        if (intent.status !== 'succeeded') {
            return { status: intent.status, paid: false };
        }

        await this.fulfillMerchantObligationPayment(intent);
        const ledger = await loadMerchantObligationsLedger(this.prisma, store.id);
        return {
            status: 'fulfilled',
            paid: true,
            paymentIntentId: intentId,
            obligationsTotalDue: ledger.totalDue,
        };
    }

    /**
     * Idempotent Stripe fulfillment for merchant OPEN obligations.
     * Restores wallet debt for posted cancel fees; marks case fees PAID; issues GATEWAY_FEE invoice.
     */
    async fulfillMerchantObligationPayment(intent: any) {
        const meta = intent?.metadata || {};
        if (meta.isMerchantObligationPayment !== 'true') {
            return;
        }
        const storeId = String(meta.storeId || '');
        const merchantUserId = String(meta.merchantUserId || '');
        const expectedAmount = Number(meta.obligationAmount || 0);
        if (!storeId || !merchantUserId || !(expectedAmount > 0)) {
            this.logger.warn('Obligation fulfillment missing store/amount metadata');
            return;
        }

        const expectedMinor = Math.round(expectedAmount * 100);
        if (typeof intent.amount_received === 'number' && intent.amount_received !== expectedMinor) {
            this.logger.error(
                `Obligation PI ${intent.id} amount mismatch: expected ${expectedMinor}, got ${intent.amount_received}`,
            );
            throw new Error('Obligation payment amount mismatch');
        }

        // Idempotency: already settled this intent
        const findExistingSettle = (db: Prisma.TransactionClient | PrismaService) =>
            db.walletTransaction.findFirst({
                where: {
                    userId: merchantUserId,
                    role: 'VENDOR',
                    transactionType: { in: ['OBLIGATION_SETTLEMENT', 'ADJUDICATION_FEE', 'SHIPPING_FEE'] },
                    metadata: { path: ['stripeIntentId'], equals: intent.id },
                },
                select: { id: true },
            });
        const existingSettle = await findExistingSettle(this.prisma);
        if (existingSettle) {
            this.logger.log(`Obligation PI ${intent.id} already settled; skip`);
            return { skipped: true, reason: 'ALREADY_SETTLED' };
        }

        const store = await this.prisma.store.findUnique({
            where: { id: storeId },
            select: { id: true, ownerId: true, balance: true, name: true },
        });
        if (!store || store.ownerId !== merchantUserId) {
            this.logger.warn(`Obligation fulfill store/owner mismatch store=${storeId}`);
            return;
        }

        const ledger = await loadMerchantObligationsLedger(this.prisma, storeId);
        const pool = ledger.lines.filter((l) => l.status === 'OPEN' && l.amount > 0);
        // null = legacy checkout that paid every open line. [] = unreadable ids, settle nothing.
        let requestedIds: string[] | null;
        try {
            const unpacked = unpackLineIds(meta);
            requestedIds = unpacked.length ? unpacked : null;
        } catch (err) {
            this.logger.error(
                `Obligation PI ${intent.id} line ids unreadable: ${(err as Error)?.message || err}`,
            );
            requestedIds = [];
        }
        const wanted = requestedIds;
        const openLines = wanted
            ? pool.filter((l) => wanted.some((id) => id.toLowerCase() === l.id.toLowerCase()))
            : pool;
        if (!openLines.length) {
            // Lines were settled another way (e.g. from wallet) after checkout opened —
            // the captured cash must not vanish, so it is credited back to the store.
            this.logger.warn(`No OPEN obligations left for store ${storeId}; crediting PI ${intent.id}`);
            await this.prisma.$transaction(async (tx) => {
                await tx.$executeRaw`SELECT id FROM stores WHERE id = ${storeId}::uuid FOR UPDATE`;
                if (await findExistingSettle(tx)) return;
                await this.creditObligationOverpayment(tx, {
                    storeId,
                    merchantUserId,
                    amount: expectedAmount,
                    stripeIntentId: intent.id,
                });
            });
            return { skipped: true, reason: 'NO_OPEN_CREDITED' };
        }

        const openTotal = Number(
            openLines.reduce((s, l) => s + l.amount, 0).toFixed(2),
        );
        // Never settle more than was captured. A smaller live total is a race: the rest is credited back.
        if (openTotal - expectedAmount > 0.02) {
            this.logger.error(
                `Obligation open total ${openTotal} exceeds checkout ${expectedAmount} for PI ${intent.id}`,
            );
            throw new Error('Obligation open total exceeds checkout amount');
        }

        const adminActor = await this.prisma.user.findFirst({
            where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] }, status: 'ACTIVE' },
            orderBy: { createdAt: 'asc' },
            select: { id: true },
        });

        const shippingPaidCases: Array<{ caseType: 'return' | 'dispute'; caseId: string }> = [];
        const result = await this.prisma.$transaction(
            async (tx) => {
                await tx.$executeRaw`SELECT id FROM stores WHERE id = ${storeId}::uuid FOR UPDATE`;
                if (await findExistingSettle(tx)) {
                    return { settledIds: [] as string[], invoiceHints: [], balance: Number(store.balance || 0), duplicate: true };
                }
                const locked = await tx.store.findUnique({ where: { id: storeId }, select: { balance: true } });
                let balance = Number(locked?.balance ?? store.balance ?? 0);
                let settledSum = 0;
                const settledIds: string[] = [];
                const invoiceHints: Array<{
                    orderId: string;
                    paymentId: string;
                    amount: number;
                    offerId?: string | null;
                }> = [];

                for (const line of openLines) {
                    if (line.kind === 'GATEWAY_CANCEL_FEE' && line.source === 'wallet') {
                        const walletTxId = line.sourceId;
                        await tx.$executeRaw`SELECT id FROM wallet_transactions WHERE id = ${walletTxId}::uuid FOR UPDATE`;
                        const row = await tx.walletTransaction.findUnique({
                            where: { id: walletTxId },
                            select: { id: true, userId: true, metadata: true, paymentId: true, amount: true },
                        });
                        if (!row || row.userId !== merchantUserId) continue;
                        const prevMeta =
                            row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
                                ? (row.metadata as Record<string, unknown>)
                                : {};
                        if (String(prevMeta.settlementStatus || '').toUpperCase() === 'SETTLED') {
                            continue;
                        }

                        const feeAmount = Number(line.amount);
                        settledSum += feeAmount;
                        // Legacy rows already debited store.balance; Stripe payment restores it.
                        // Unposted rows never touched the balance, so the cash is platform revenue.
                        const wasPostedToBalance = prevMeta.postedToBalance !== false;
                        if (wasPostedToBalance) {
                            balance = Math.round((balance + feeAmount + Number.EPSILON) * 100) / 100;
                            await tx.store.update({
                                where: { id: storeId },
                                data: { balance: { increment: feeAmount } },
                            });
                        } else {
                            const platformWallet = await tx.platformWallet.findFirst();
                            if (platformWallet) {
                                await tx.platformWallet.update({
                                    where: { id: platformWallet.id },
                                    data: {
                                        feesBalance: { increment: feeAmount },
                                        totalRevenue: { increment: feeAmount },
                                    },
                                });
                            }
                        }

                        await tx.walletTransaction.update({
                            where: { id: walletTxId },
                            data: {
                                metadata: {
                                    ...prevMeta,
                                    settlementStatus: 'SETTLED',
                                    settledVia: 'STRIPE',
                                    settledAt: new Date().toISOString(),
                                    settleStripeIntentId: intent.id,
                                },
                            },
                        });

                        await tx.walletTransaction.create({
                            data: {
                                userId: merchantUserId,
                                role: 'VENDOR',
                                type: wasPostedToBalance ? 'CREDIT' : 'DEBIT',
                                transactionType: 'OBLIGATION_SETTLEMENT',
                                amount: feeAmount,
                                currency: 'AED',
                                balanceAfter: balance,
                                paymentId: row.paymentId || null,
                                description: `تسوية التزام رسوم إلغاء عبر Stripe`,
                                metadata: {
                                    kind: 'OBLIGATION_SETTLEMENT',
                                    settlesWalletTxId: walletTxId,
                                    postedToBalance: wasPostedToBalance,
                                    paymentMethod: 'STRIPE',
                                    stripeIntentId: intent.id,
                                    lineId: line.id,
                                    orderId: line.orderId || null,
                                    offerId: line.offerId || null,
                                    storeId,
                                },
                            } as any,
                        });

                        settledIds.push(line.id);
                        if (line.orderId && row.paymentId) {
                            invoiceHints.push({
                                orderId: line.orderId,
                                paymentId: row.paymentId,
                                amount: feeAmount,
                                offerId: line.offerId,
                            });
                        }
                        continue;
                    }

                    if (
                        (line.kind === 'ADJUDICATION_FEE' || line.kind === 'SHIPPING_FEE') &&
                        (line.source === 'return' || line.source === 'dispute')
                    ) {
                        const modelName =
                            line.source === 'return' ? 'returnRequest' : 'dispute';
                        let claimed = 0;
                        if (line.kind === 'ADJUDICATION_FEE') {
                            const res = await (tx as any)[modelName].updateMany({
                                where: {
                                    id: line.sourceId,
                                    storeId,
                                    adjudicationFeePaymentStatus: 'PENDING',
                                },
                                data: {
                                    adjudicationFeePaymentStatus: 'PAID',
                                    adjudicationFeePaymentMethod: 'STRIPE',
                                    adjudicationFeeStripeId: intent.id,
                                    updatedAt: new Date(),
                                },
                            });
                            claimed = res.count;
                        } else {
                            const res = await (tx as any)[modelName].updateMany({
                                where: {
                                    id: line.sourceId,
                                    storeId,
                                    shippingPaymentStatus: {
                                        in: [
                                            'PENDING',
                                            'INSUFFICIENT_FUNDS',
                                            'WITHHELD_PENDING',
                                        ],
                                    },
                                },
                                data: {
                                    shippingPaymentStatus: 'PAID',
                                    shippingPaymentMethod: 'STRIPE',
                                    shippingStripeId: intent.id,
                                    updatedAt: new Date(),
                                },
                            });
                            claimed = res.count;
                        }
                        if (!claimed) continue;
                        settledSum += Number(line.amount);

                        await tx.walletTransaction.create({
                            data: {
                                userId: merchantUserId,
                                role: 'VENDOR',
                                type: 'DEBIT',
                                transactionType: line.kind,
                                amount: line.amount,
                                currency: 'AED',
                                balanceAfter: balance,
                                description: `Paid ${line.kind} via Stripe (obligation settlement)`,
                                metadata: {
                                    kind: 'OBLIGATION_CASE_FEE_STRIPE',
                                    paymentMethod: 'STRIPE',
                                    stripeIntentId: intent.id,
                                    lineId: line.id,
                                    caseId: line.sourceId,
                                    caseType: line.source,
                                    storeId,
                                    orderId: line.orderId || null,
                                    offerId: line.offerId || null,
                                },
                            } as any,
                        });

                        // Case fees paid by Stripe bring real cash — credit platform fees once
                        const platformWallet = await tx.platformWallet.findFirst();
                        if (platformWallet) {
                            await tx.platformWallet.update({
                                where: { id: platformWallet.id },
                                data: {
                                    feesBalance: { increment: line.amount },
                                    totalRevenue: { increment: line.amount },
                                },
                            });
                        }

                        settledIds.push(line.id);
                        if (line.kind === 'SHIPPING_FEE') {
                            shippingPaidCases.push({ caseType: line.source, caseId: line.sourceId });
                        }
                        if (line.orderId) {
                            const pay = await tx.paymentTransaction.findFirst({
                                where: {
                                    orderId: line.orderId,
                                    status: { in: ['SUCCESS', 'REFUNDED'] },
                                },
                                orderBy: { createdAt: 'desc' },
                                select: { id: true },
                            });
                            if (pay?.id) {
                                invoiceHints.push({
                                    orderId: line.orderId,
                                    paymentId: pay.id,
                                    amount: line.amount,
                                    offerId: line.offerId,
                                });
                            }
                        }
                    }
                }

                if (adminActor?.id && expectedAmount > 0) {
                    await tx.walletTransaction.create({
                        data: {
                            userId: adminActor.id,
                            role: 'ADMIN',
                            type: 'CREDIT',
                            transactionType: 'OBLIGATION_SETTLEMENT',
                            amount: expectedAmount,
                            currency: 'AED',
                            balanceAfter: 0,
                            description: `Merchant obligation Stripe payment — store ${storeId}`,
                            metadata: {
                                kind: 'OBLIGATION_SETTLEMENT',
                                paymentMethod: 'STRIPE',
                                stripeIntentId: intent.id,
                                storeId,
                                merchantUserId,
                                settledLineIds: settledIds,
                            },
                        } as any,
                    });
                }

                const remainder = Math.round((expectedAmount - settledSum + Number.EPSILON) * 100) / 100;
                if (remainder > 0.01) {
                    balance = await this.creditObligationOverpayment(tx, {
                        storeId,
                        merchantUserId,
                        amount: remainder,
                        stripeIntentId: intent.id,
                    });
                }

                return { settledIds, invoiceHints, balance, duplicate: false };
            },
            { timeout: 25000, maxWait: 10000 },
        );
        if (result.duplicate) {
            return { skipped: true, reason: 'ALREADY_SETTLED' };
        }

        for (const c of shippingPaidCases) {
            await this.runReturnShippingLogistics(
                c.caseType,
                c.caseId,
                'بدء الارجاع - تم سداد تكلفة الشحن عبر Stripe (تسوية مستحقات)',
            );
        }

        // Invoices (best-effort, idempotent by shippingBatchKey)
        for (const hint of result.invoiceHints) {
            await this.issueObligationSettlementInvoice({
                orderId: hint.orderId,
                paymentId: hint.paymentId,
                merchantUserId,
                amount: hint.amount,
                stripeIntentId: intent.id,
                offerId: hint.offerId,
            }).catch((err) =>
                this.logger.warn(
                    `Obligation invoice skipped: ${(err as Error)?.message}`,
                ),
            );
        }

        await this.notifications
            .create({
                recipientId: merchantUserId,
                recipientRole: 'VENDOR',
                type: 'payment',
                titleAr: 'تم سداد الالتزامات عبر Stripe',
                titleEn: 'Obligations paid via Stripe',
                messageAr: `تم استلام دفع تسوية التزامات بقيمة ${expectedAmount.toFixed(2)} درهم عبر Stripe.`,
                messageEn: `Obligation settlement of AED ${expectedAmount.toFixed(2)} received via Stripe.`,
                link: 'wallet',
                metadata: {
                    stripeIntentId: intent.id,
                    amount: expectedAmount,
                    obligationPayment: true,
                },
            })
            .catch(() => {});

        await this.notifications
            .notifyAdmins({
                type: 'PAYMENT',
                titleAr: 'سداد التزامات تاجر عبر Stripe',
                titleEn: 'Merchant obligations paid via Stripe',
                messageAr: `المتجر سدد التزامات بقيمة ${expectedAmount.toFixed(2)} درهم عبر Stripe.`,
                messageEn: `Store paid obligations of AED ${expectedAmount.toFixed(2)} via Stripe.`,
                link: '/admin/billing',
                metadata: {
                    storeId,
                    merchantUserId,
                    stripeIntentId: intent.id,
                    amount: expectedAmount,
                },
            })
            .catch(() => {});

        return result;
    }

    /** Caller must hold the store row lock. Returns the new store balance. */
    private async creditObligationOverpayment(
        tx: Prisma.TransactionClient,
        input: { storeId: string; merchantUserId: string; amount: number; stripeIntentId: string },
    ): Promise<number> {
        const updated = await tx.store.update({
            where: { id: input.storeId },
            data: { balance: { increment: input.amount } },
            select: { balance: true },
        });
        const balanceAfter = Number(updated.balance);
        await tx.walletTransaction.create({
            data: {
                userId: input.merchantUserId,
                role: 'VENDOR',
                type: 'CREDIT',
                transactionType: 'OBLIGATION_SETTLEMENT',
                amount: input.amount,
                currency: 'AED',
                balanceAfter,
                description: 'إرجاع مبلغ دفع التزامات عبر Stripe لم يعد مستحقاً إلى رصيد المحفظة',
                metadata: {
                    kind: 'OBLIGATION_OVERPAY_CREDIT',
                    paymentMethod: 'STRIPE',
                    stripeIntentId: input.stripeIntentId,
                    storeId: input.storeId,
                },
            } as any,
        });
        return balanceAfter;
    }

    /**
     * Settle every OPEN obligation from the store's available balance in one locked
     * transaction. Rejects when the live total differs from what the merchant saw or
     * the balance cannot cover it, so nothing is ever partially charged.
     */
    async payMerchantObligationsFromWallet(
        userId: string,
        lineIdsRaw: unknown,
        expectedAmount: number,
    ) {
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            select: { id: true, ownerId: true },
        });
        if (!store || store.ownerId !== userId) {
            throw new ForbiddenException('Store not found for this merchant');
        }
        const lineIds = this.parseSelectedObligationIds(lineIdsRaw);
        const expected = Math.round((Number(expectedAmount) + Number.EPSILON) * 100) / 100;
        if (!Number.isFinite(expected) || expected <= 0) {
            throw new BadRequestException('Invalid amount');
        }

        const shippingPaidCases: Array<{ caseType: 'return' | 'dispute'; caseId: string }> = [];
        const result = await this.prisma.$transaction(
            async (tx) => {
                await tx.$executeRaw`SELECT id FROM stores WHERE id = ${store.id}::uuid FOR UPDATE`;
                const locked = await tx.store.findUnique({
                    where: { id: store.id },
                    select: { balance: true },
                });
                let balance = Number(locked?.balance || 0);

                const ledger = await loadMerchantObligationsLedger(tx, store.id);
                const selected = this.pickOpenObligations(ledger.lines, lineIds);
                const openLines = selected.lines;
                if (Math.abs(selected.amount - expected) > 0.01) {
                    throw new BadRequestException(
                        'تغيّر المبلغ المستحق، حدّث الصفحة وحاول مرة أخرى / Amount due changed, refresh and retry',
                    );
                }
                if (balance < selected.amount - 0.001) {
                    throw new BadRequestException(
                        'الرصيد المتاح لا يكفي لسداد الالتزامات / Available balance does not cover the obligations',
                    );
                }

                const platformWallet = await tx.platformWallet.findFirst();
                const creditPlatform = async (amount: number) => {
                    if (!platformWallet || !(amount > 0)) return;
                    await tx.platformWallet.update({
                        where: { id: platformWallet.id },
                        data: {
                            feesBalance: { increment: amount },
                            totalRevenue: { increment: amount },
                        },
                    });
                };
                const debitStore = async (amount: number) => {
                    const u = await tx.store.update({
                        where: { id: store.id },
                        data: { balance: { decrement: amount } },
                        select: { balance: true },
                    });
                    balance = Number(u.balance);
                };

                const settledAt = new Date().toISOString();
                let charged = 0;
                const settledIds: string[] = [];

                for (const line of openLines) {
                    if (line.kind === 'GATEWAY_CANCEL_FEE' && line.source === 'wallet') {
                        // Legacy posted fees already reduced store.balance, so they settle without a new debit.
                        await tx.$executeRaw`SELECT id FROM wallet_transactions WHERE id = ${line.sourceId}::uuid FOR UPDATE`;
                        const row = await tx.walletTransaction.findUnique({
                            where: { id: line.sourceId },
                            select: { id: true, userId: true, metadata: true, paymentId: true },
                        });
                        if (!row || row.userId !== userId) {
                            throw new BadRequestException(
                                'أحد البنود لم يعد متاحًا، حدّث الصفحة / An obligation is no longer available',
                            );
                        }
                        const prevMeta =
                            row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
                                ? (row.metadata as Record<string, unknown>)
                                : {};
                        if (String(prevMeta.settlementStatus || '').toUpperCase() === 'SETTLED') {
                            throw new BadRequestException(
                                'أحد البنود تم سداده، حدّث الصفحة / An obligation was just settled',
                            );
                        }
                        const posted = prevMeta.postedToBalance !== false;
                        const fee = Number(line.amount);
                        if (!posted) {
                            await debitStore(fee);
                            await creditPlatform(fee);
                            charged += fee;
                        }
                        await tx.walletTransaction.update({
                            where: { id: row.id },
                            data: {
                                metadata: {
                                    ...prevMeta,
                                    settlementStatus: 'SETTLED',
                                    settledVia: 'WALLET',
                                    settledAt,
                                },
                            },
                        });
                        if (!posted) {
                            await tx.walletTransaction.create({
                                data: {
                                    userId,
                                    role: 'VENDOR',
                                    type: 'DEBIT',
                                    transactionType: 'OBLIGATION_SETTLEMENT',
                                    amount: fee,
                                    currency: 'AED',
                                    balanceAfter: balance,
                                    paymentId: row.paymentId || null,
                                    description: 'تسوية التزام رسوم إلغاء من رصيد المحفظة',
                                    metadata: {
                                        kind: 'OBLIGATION_SETTLEMENT',
                                        settlesWalletTxId: row.id,
                                        postedToBalance: false,
                                        paymentMethod: 'WALLET',
                                        lineId: line.id,
                                        orderId: line.orderId || null,
                                        offerId: line.offerId || null,
                                        storeId: store.id,
                                    },
                                } as any,
                            });
                        }
                        settledIds.push(line.id);
                        continue;
                    }

                    if (
                        (line.kind === 'ADJUDICATION_FEE' || line.kind === 'SHIPPING_FEE') &&
                        (line.source === 'return' || line.source === 'dispute')
                    ) {
                        const model = (tx as any)[line.source === 'return' ? 'returnRequest' : 'dispute'];
                        const res =
                            line.kind === 'ADJUDICATION_FEE'
                                ? await model.updateMany({
                                      where: {
                                          id: line.sourceId,
                                          storeId: store.id,
                                          adjudicationFeePaymentStatus: 'PENDING',
                                      },
                                      data: {
                                          adjudicationFeePaymentStatus: 'PAID',
                                          adjudicationFeePaymentMethod: 'WALLET',
                                          updatedAt: new Date(),
                                      },
                                  })
                                : await model.updateMany({
                                      where: {
                                          id: line.sourceId,
                                          storeId: store.id,
                                          shippingPaymentStatus: {
                                              in: ['PENDING', 'INSUFFICIENT_FUNDS', 'WITHHELD_PENDING'],
                                          },
                                      },
                                      data: {
                                          shippingPaymentStatus: 'PAID',
                                          shippingPaymentMethod: 'WALLET',
                                          updatedAt: new Date(),
                                      },
                                  });
                        if (!res.count) {
                            throw new BadRequestException(
                                'أحد البنود تم سداده، حدّث الصفحة / An obligation was just settled',
                            );
                        }
                        const fee = Number(line.amount);
                        await debitStore(fee);
                        await creditPlatform(fee);
                        charged += fee;
                        await tx.walletTransaction.create({
                            data: {
                                userId,
                                role: 'VENDOR',
                                type: 'DEBIT',
                                transactionType: line.kind,
                                amount: fee,
                                currency: 'AED',
                                balanceAfter: balance,
                                description: `Paid ${line.kind} from wallet balance (obligation settlement)`,
                                metadata: {
                                    kind: 'OBLIGATION_CASE_FEE_WALLET',
                                    paymentMethod: 'WALLET',
                                    lineId: line.id,
                                    caseId: line.sourceId,
                                    caseType: line.source,
                                    storeId: store.id,
                                    orderId: line.orderId || null,
                                    offerId: line.offerId || null,
                                },
                            } as any,
                        });
                        settledIds.push(line.id);
                        if (line.kind === 'SHIPPING_FEE') {
                            shippingPaidCases.push({ caseType: line.source, caseId: line.sourceId });
                        }
                    }
                }

                if (balance < -0.001) {
                    throw new BadRequestException(
                        'الرصيد المتاح لا يكفي لسداد الالتزامات / Available balance does not cover the obligations',
                    );
                }

                return {
                    settledIds,
                    charged: Math.round((charged + Number.EPSILON) * 100) / 100,
                    balance,
                };
            },
            { timeout: 25000, maxWait: 10000 },
        );

        for (const c of shippingPaidCases) {
            await this.runReturnShippingLogistics(
                c.caseType,
                c.caseId,
                'بدء الارجاع - تم سداد تكلفة الشحن من رصيد المحفظة (تسوية مستحقات)',
            ).catch((err) =>
                this.logger.warn(`Return logistics after wallet obligation pay failed: ${err?.message || err}`),
            );
        }

        await this.notifications
            .create({
                recipientId: userId,
                recipientRole: 'VENDOR',
                type: 'payment',
                titleAr: 'تم سداد الالتزامات من رصيد المحفظة',
                titleEn: 'Obligations paid from wallet balance',
                messageAr: `تم خصم ${result.charged.toFixed(2)} درهم من رصيد محفظتك وتسوية الالتزامات المستحقة.`,
                messageEn: `AED ${result.charged.toFixed(2)} was deducted from your wallet balance to settle open obligations.`,
                link: 'wallet',
                metadata: { amount: result.charged, obligationPayment: true, method: 'WALLET' },
            })
            .catch(() => {});
        await this.notifications
            .notifyAdmins({
                type: 'PAYMENT',
                titleAr: 'سداد التزامات تاجر من رصيد المحفظة',
                titleEn: 'Merchant obligations paid from wallet',
                messageAr: `المتجر سدد التزامات بقيمة ${result.charged.toFixed(2)} درهم من رصيد محفظته.`,
                messageEn: `Store paid obligations of AED ${result.charged.toFixed(2)} from its wallet balance.`,
                link: '/admin/billing',
                metadata: { storeId: store.id, merchantUserId: userId, amount: result.charged, method: 'WALLET' },
            })
            .catch(() => {});

        const after = await loadMerchantObligationsLedger(this.prisma, store.id);
        return {
            paid: true,
            charged: result.charged,
            settledCount: result.settledIds.length,
            balanceAfter: Number(result.balance.toFixed(2)),
            obligationsTotalDue: after.totalDue,
        };
    }

    private async issueObligationSettlementInvoice(input: {
        orderId: string;
        paymentId: string;
        merchantUserId: string;
        amount: number;
        stripeIntentId: string;
        offerId?: string | null;
    }) {
        const batchKey = `OBLIGATION_STRIPE:${input.stripeIntentId}:${input.paymentId}`;
        const existing = await this.prisma.invoice.findFirst({
            where: { shippingBatchKey: batchKey },
            select: { id: true },
        });
        if (existing) return existing;

        const order = await this.prisma.order.findUnique({
            where: { id: input.orderId },
            select: { id: true, orderNumber: true, customerId: true },
        });
        if (!order) return null;

        let invoiceNumber: string;
        try {
            const rows = await this.prisma.$queryRaw<{ generate_typed_invoice_number: string }[]>`
                SELECT generate_typed_invoice_number(${'GATEWAY_FEE'})
            `;
            invoiceNumber = rows?.[0]?.generate_typed_invoice_number;
        } catch {
            invoiceNumber = undefined as any;
        }
        if (!invoiceNumber) {
            const fallback = await this.prisma.$queryRaw<{ generate_invoice_number: string }[]>`
                SELECT generate_invoice_number()
            `;
            invoiceNumber = String(fallback[0].generate_invoice_number).replace(/^INV-/, 'INV-G-');
        }

        return this.prisma.invoice.create({
            data: {
                invoiceNumber,
                orderId: input.orderId,
                paymentId: input.paymentId,
                // Viewer/payer for this tax doc is the merchant who settled the obligation.
                customerId: input.merchantUserId,
                subtotal: input.amount,
                shipping: 0,
                commission: 0,
                total: input.amount,
                currency: 'AED',
                status: 'PAID',
                invoiceType: 'GATEWAY_FEE',
                shippingBatchKey: batchKey,
                partNameSnapshot: 'Obligation settlement (Stripe)',
                lineItems: [
                    {
                        kind: 'OBLIGATION_SETTLEMENT',
                        amount: input.amount,
                        stripeIntentId: input.stripeIntentId,
                        offerId: input.offerId || null,
                        orderNumber: order.orderNumber,
                    },
                ] as any,
            },
        });
    }

    async releaseEscrowManually(
        adminId: string,
        body: { orderId?: string; paymentId?: string; offerId?: string },
    ) {
        let paymentId = body.paymentId;
        let orderId = body.orderId;

        if (body.offerId && !paymentId) {
            const base = await this.escrowService.resolveOfferPaymentBase(body.offerId);
            paymentId = base.paymentId ?? undefined;
            orderId = base.orderId ?? orderId;
        }

        if (!paymentId && orderId) {
            const heldCount = await this.prisma.escrowTransaction.count({
                where: {
                    orderId,
                    status: { in: ['HELD', 'FROZEN', 'RELEASING'] },
                },
            });
            if (heldCount > 1) {
                throw new BadRequestException(
                    'Multi-payment order: specify paymentId or offerId to release a specific escrow row.',
                );
            }
        }

        if (paymentId && !orderId) {
            const escrow = await this.prisma.escrowTransaction.findFirst({
                where: { paymentId },
            });
            orderId = escrow?.orderId;
        }

        if (!orderId) {
            throw new BadRequestException('Could not resolve order for escrow release.');
        }

        await this.escrowService.releaseFunds(orderId, 'ADMIN_RELEASE', adminId, paymentId);
        return { success: true, message: 'Funds released successfully.' };
    }

    // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
    // 7. Withdrawal & Stripe Connect Logic
    // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

    async getStripeOnboardingLink(userId: string) {
        await this.withdrawalWorkflow.assertStripeConnectEnabled();
        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            include: { owner: true }
        });

        if (!store) throw new NotFoundException('Store not found');

        let stripeAccountId = store.stripeAccountId;
        if (!stripeAccountId) {
            try {
                const account = await this.stripeService.createConnectedAccount(store.id, store.owner.email);
                stripeAccountId = account.id;
            } catch (err: any) {
                this.logger.error(`Stripe Connect account creation failed: ${err.message}`);
                // Handle the specific "not signed up for Connect" error
                if (err.message?.includes('signed up for Connect') || err.type === 'StripeInvalidRequestError') {
                    throw new BadRequestException(
                        'Stripe Connect is not enabled on this platform. Please use Bank Transfer for withdrawals, or contact the admin to enable Stripe Connect.'
                    );
                }
                throw new BadRequestException(`Failed to create Stripe account: ${err.message}`);
            }
        }

        const frontendUrl = (
            process.env.FRONTEND_URL || 'https://e-tashleh.net'
        ).replace(/\/$/, '');
        const returnUrl = `${frontendUrl}/dashboard/wallet?stripe_status=return`;
        const refreshUrl = `${frontendUrl}/dashboard/wallet?stripe_status=refresh`;

        return this.stripeService.createOnboardingLink(stripeAccountId, returnUrl, refreshUrl);
    }

    async getCustomerStripeOnboardingLink(userId: string) {
        await this.withdrawalWorkflow.assertStripeConnectEnabled();
        const user = await this.prisma.user.findUnique({
            where: { id: userId }
        });

        if (!user) throw new NotFoundException('User not found');

        let stripeAccountId = user.stripeAccountId;
        if (!stripeAccountId) {
            try {
                // For customers, we use their email and a generic 'customer' identifier
                const account = await this.stripeService.createConnectedAccount(`cust_${user.id}`, user.email, true);
                stripeAccountId = account.id;
                await this.prisma.user.update({
                    where: { id: userId },
                    data: { stripeAccountId }
                });
            } catch (err: any) {
                this.logger.error(`Customer Stripe Connect account creation failed: ${err.message}`);
                if (err.message?.includes('signed up for Connect')) {
                    throw new BadRequestException('Stripe Connect is not enabled on this platform.');
                }
                throw new BadRequestException(`Failed to create Stripe account: ${err.message}`);
            }
        }

        const frontendUrl = (
            process.env.FRONTEND_URL || 'https://e-tashleh.net'
        ).replace(/\/$/, '');
        const returnUrl = `${frontendUrl}/dashboard/wallet?stripe_status=return`;
        const refreshUrl = `${frontendUrl}/dashboard/wallet?stripe_status=refresh`;

        return this.stripeService.createOnboardingLink(stripeAccountId, returnUrl, refreshUrl);
    }

    // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
    // 7b. Bank Details Management
    // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

    async saveBankDetails(userId: string, details: { bankName: string; accountHolder: string; iban: string; swift?: string }) {
        const store = await this.prisma.store.findUnique({ where: { ownerId: userId } });
        if (!store) throw new NotFoundException('Store not found');

        // Basic IBAN validation (length and prefix)
        const iban = details.iban.replace(/\s/g, '').toUpperCase();
        if (iban.length < 15 || iban.length > 34) {
            throw new BadRequestException('Invalid IBAN format');
        }

        await (this.prisma.store.update as any)({
            where: { id: store.id },
            data: {
                bankName: details.bankName,
                bankAccountHolder: details.accountHolder,
                bankIban: iban,
                bankSwift: details.swift || null,
                bankDetailsVerified: false // Admin must verify
            }
        });

        return {
            success: true,
            message: 'Bank details saved successfully. Pending admin verification.',
            bankDetails: buildPayoutBankDetailsResponse({
                bankName: details.bankName,
                bankAccountHolder: details.accountHolder,
                bankIban: iban,
                bankSwift: details.swift || null,
                bankDetailsVerified: false,
                stripeOnboarded: store.stripeOnboarded,
                stripeAccountId: store.stripeAccountId,
            }),
        };
    }

    async saveCustomerBankDetails(userId: string, details: { bankName: string; accountHolder: string; iban: string; swift?: string }) {
        const iban = details.iban.replace(/\s/g, '').toUpperCase();
        if (iban.length < 15 || iban.length > 34) {
            throw new BadRequestException('Invalid IBAN format');
        }

        await this.prisma.user.update({
            where: { id: userId },
            data: {
                bankName: details.bankName,
                bankAccountHolder: details.accountHolder,
                bankIban: iban,
                bankSwift: details.swift || null,
                bankDetailsVerified: false
            }
        });

        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { stripeOnboarded: true, stripeAccountId: true },
        });

        return {
            success: true,
            message: 'Bank details saved successfully. Pending admin verification.',
            bankDetails: buildPayoutBankDetailsResponse({
                bankName: details.bankName,
                bankAccountHolder: details.accountHolder,
                bankIban: iban,
                bankSwift: details.swift || null,
                bankDetailsVerified: false,
                stripeOnboarded: user?.stripeOnboarded,
                stripeAccountId: user?.stripeAccountId,
            }),
        };
    }

    async getCustomerBankDetails(userId: string) {
        const user = await this.prisma.user.findUnique({ 
            where: { id: userId },
            select: {
                bankName: true,
                bankAccountHolder: true,
                bankIban: true,
                bankSwift: true,
                bankDetailsVerified: true,
                stripeOnboarded: true,
                stripeAccountId: true
            }
        });
        if (!user) throw new NotFoundException('User not found');

        return buildPayoutBankDetailsResponse({
            bankName: user.bankName,
            bankAccountHolder: user.bankAccountHolder,
            bankIban: user.bankIban,
            bankSwift: user.bankSwift,
            bankDetailsVerified: user.bankDetailsVerified,
            stripeOnboarded: user.stripeOnboarded,
            stripeAccountId: user.stripeAccountId,
        });
    }

    async getBankDetails(userId: string) {
        const store = await this.prisma.store.findUnique({ where: { ownerId: userId } });
        if (!store) throw new NotFoundException('Store not found');

        const s = store as any;
        return {
            ...buildPayoutBankDetailsResponse({
                bankName: s.bankName,
                bankAccountHolder: s.bankAccountHolder,
                bankIban: s.bankIban,
                bankSwift: s.bankSwift,
                bankDetailsVerified: s.bankDetailsVerified,
                stripeOnboarded: store.stripeOnboarded,
                stripeAccountId: store.stripeAccountId,
            }),
            stripeLedgerWithdrawal: store.merchantKind === 'PLATFORM_AGENT',
        };
    }

    async adminVerifyBankDetails(adminId: string, targetId: string, role: 'CUSTOMER' | 'VENDOR') {
        if (role === 'CUSTOMER') {
            await this.prisma.user.update({
                where: { id: targetId },
                data: { bankDetailsVerified: true }
            });
        } else {
            await this.prisma.store.update({
                where: { id: targetId },
                data: { bankDetailsVerified: true }
            });
        }

        // Audit log
        // Audit log (2026 Financial Integrity)
        await this.auditLogs.logAction({
            entity: 'FINANCIAL',
            action: 'BANK_DETAILS_VERIFIED',
            actorType: ActorType.ADMIN,
            actorId: adminId,
            metadata: { targetId, role }
        });

        return { success: true, message: 'Bank details verified successfully' };
    }

    async requestWithdrawal(userId: string, amount: number, payoutMethod: string = 'BANK_TRANSFER', ip?: string | null) {
        await this.withdrawalWorkflow.enforceCreateRateLimit(userId);

        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            include: { owner: true }
        });

        if (!store) throw new NotFoundException('Store not found');

        // --- 2026 Governance Enforcement: Withdrawal Freeze ---
        if (store.owner.withdrawalsFrozen) {
            throw new ForbiddenException(store.owner.restrictionAlertMessage || 'Your withdrawals have been frozen by administration.');
        }
        if (store.owner.withdrawalsFrozenUntil && new Date(store.owner.withdrawalsFrozenUntil) > new Date()) {
            throw new ForbiddenException(`Your withdrawals are temporarily frozen until ${new Date(store.owner.withdrawalsFrozenUntil).toLocaleString()}`);
        }
        // ------------------------------------------------------

        const agentLedgerStripe =
            store.merchantKind === 'PLATFORM_AGENT' && payoutMethod === 'STRIPE';

        if (payoutMethod === 'STRIPE' && !agentLedgerStripe) {
            await this.withdrawalWorkflow.assertStripeConnectEnabled();
        }

        // Validate payout method prerequisites
        const payoutReadiness = getPayoutReadiness({
            bankIban: store.bankIban,
            stripeOnboarded: store.stripeOnboarded,
            stripeAccountId: store.stripeAccountId,
            stripeChargesEnabled: store.stripeChargesEnabled,
            stripePayoutsEnabled: store.stripePayoutsEnabled,
            stripeLedgerWithdrawal: store.merchantKind === 'PLATFORM_AGENT',
        });
        assertWithdrawalPayoutMethodReady(payoutMethod, payoutReadiness);

        await this.withdrawalWorkflow.assertNoActiveWithdrawal({ storeId: store.id });

        const limits = await this.financialConfig.getWithdrawalLimitsForStore(store.id);
        if (amount < limits.min) throw new BadRequestException(`Minimum withdrawal is ${limits.min} AED`);
        if (amount > limits.max) throw new BadRequestException(`Maximum withdrawal is ${limits.max} AED`);

        const pendingLiabilities = await loadStorePendingLiabilities(this.prisma, store.id);
        const netAvailable = Math.max(0, Number(store.balance) - pendingLiabilities.total);

        // Check balance (gross) and net after pending adjudication/shipping liabilities
        if (Number(store.balance) < amount) {
            throw new BadRequestException('Insufficient balance');
        }
        if (amount > netAvailable) {
            throw new BadRequestException(formatLiabilitiesBlockMessage(pendingLiabilities.total, 'en'));
        }
        if (pendingLiabilities.total > 0) {
            const probe = allocateLiabilitySettlement(pendingLiabilities.lines, amount);
            assertWithdrawalSettlesLiabilitiesOrThrow(
                pendingLiabilities.total,
                probe,
                pendingLiabilities.lines[0]?.amount,
            );
        }

        const finConfig = await this.financialConfig.getConfig();
        if (finConfig.payoutDelayDaysMerchant > 0) {
            const recentCredit = await this.prisma.walletTransaction.findFirst({
                where: { userId: store.ownerId, role: 'VENDOR', type: 'CREDIT' },
                orderBy: { createdAt: 'desc' },
            });
            if (recentCredit) {
                const eligibleAt = new Date(
                    recentCredit.createdAt.getTime() +
                        finConfig.payoutDelayDaysMerchant * 24 * 60 * 60 * 1000,
                );
                if (eligibleAt > new Date()) {
                    throw new BadRequestException(
                        `Withdrawals are available ${finConfig.payoutDelayDaysMerchant} day(s) after funds are credited`,
                    );
                }
            }
        }

        const holdPolicy = {
            enabled: finConfig.disputeWithdrawalHoldEnabled,
            holdPercent: finConfig.disputeWithdrawalHoldPercent,
        };
        const openCases = await countOpenMerchantCases(this.prisma, store.id);
        const governance = buildWithdrawalGovernance(netAvailable, openCases, holdPolicy);
        if (amount > governance.maxWithdrawableAmount) {
            throw new BadRequestException(
                governance.withdrawalRestrictionMessageEn ||
                    'Withdrawal amount exceeds the maximum allowed for your account',
            );
        }

        const createdMerchantWithdrawal = await this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM stores WHERE id = ${store.id}::uuid FOR UPDATE`;

            // Re-validate AFTER acquiring the row lock to close the TOCTOU window:
            // two concurrent requests can both pass the pre-lock checks above.
            const locked = await tx.store.findUnique({
                where: { id: store.id },
                select: { balance: true },
            });
            if (!locked || Number(locked.balance) < amount) {
                throw new BadRequestException('Insufficient balance');
            }
            const lockedLiabilities = await loadStorePendingLiabilities(tx, store.id);
            const lockedNet = Math.max(0, Number(locked.balance) - lockedLiabilities.total);
            if (amount > lockedNet) {
                throw new BadRequestException(
                    formatLiabilitiesBlockMessage(lockedLiabilities.total, 'en'),
                );
            }
            if (holdPolicy.enabled) {
                const lockedCases = await countOpenMerchantCases(tx as any, store.id);
                const lockedGovernance = buildWithdrawalGovernance(lockedNet, lockedCases, holdPolicy);
                if (amount > lockedGovernance.maxWithdrawableAmount) {
                    throw new BadRequestException(
                        lockedGovernance.withdrawalRestrictionMessageEn ||
                            'Withdrawal amount exceeds the maximum allowed for your account',
                    );
                }
            }
            const activeWithdrawal = await tx.withdrawalRequest.findFirst({
                where: { storeId: store.id, status: { in: ['PENDING', 'PROCESSING'] } },
                select: { id: true },
            });
            if (activeWithdrawal) {
                throw new ConflictException('You already have an active withdrawal request');
            }

            await tx.store.update({
                where: { id: store.id },
                data: {
                    balance: { decrement: amount },
                    frozenBalance: { increment: amount },
                },
            });

            const request = await tx.withdrawalRequest.create({
                data: {
                    storeId: store.id,
                    amount,
                    payoutMethod,
                    status: 'PENDING',
                    role: 'VENDOR',
                    balanceHeldAtRequest: amount,
                    ibanSnapshot: store.bankIban || null,
                    stripeAccountSnapshot: store.stripeAccountId || null,
                },
            });

            await this.auditLogs.logAction({
                entity: 'FINANCIAL',
                action: 'WITHDRAWAL_REQUEST_CREATED',
                actorType: ActorType.VENDOR,
                actorId: userId,
                metadata: { requestId: request.id, amount, payoutMethod, role: 'VENDOR', ip: ip ?? null },
            }, tx);

            const admins = await tx.user.findMany({
                where: { role: { in: ['ADMIN', 'SUPER_ADMIN', 'SUPPORT'] } }
            });

            const methodLabel = payoutMethod === 'STRIPE' ? 'Stripe' : 'Bank Transfer';
            for (const admin of admins) {
                await this.notifications.create({
                    recipientId: admin.id,
                    recipientRole: 'ADMIN',
                    titleAr: 'طلب سحب رصيد مبيعات تاجر',
                    titleEn: 'New Merchant Sales Balance Withdrawal Request',
                    messageAr: `قام التاجر ${store.name} بطلب سحب ${amount} AED عبر ${payoutMethod === 'STRIPE' ? 'Stripe' : 'تحويل بنكي'}`,
                    messageEn: `Merchant ${store.name} requested a ${methodLabel} withdrawal of ${amount} AED`,
                    type: 'SYSTEM',
                    link: '/dashboard/billing',
                    metadata: {
                        type: 'WITHDRAWAL_REQUEST',
                        requestId: request.id,
                        payoutMethod,
                        role: 'VENDOR',
                        storeId: store.id,
                        ownerId: store.ownerId,
                        status: request.status,
                    },
                });
            }

            return request;
        });

        this.notifications.emitWithdrawalUpdated({
            requestId: createdMerchantWithdrawal.id,
            status: createdMerchantWithdrawal.status,
            role: 'VENDOR',
            storeId: store.id,
            ownerId: store.ownerId,
            action: 'WITHDRAWAL_REQUEST',
        });

        return createdMerchantWithdrawal;
    }

    async requestCustomerWithdrawal(userId: string, amount: number, payoutMethod: string = 'BANK_TRANSFER', ip?: string | null) {
        await this.withdrawalWorkflow.enforceCreateRateLimit(userId);

        const user = await this.prisma.user.findUnique({
            where: { id: userId }
        });

        if (!user) throw new NotFoundException('User not found');

        // --- 2026 Governance Enforcement: Withdrawal Freeze ---
        if (user.withdrawalsFrozen) {
            throw new ForbiddenException(user.restrictionAlertMessage || 'Your withdrawals have been frozen by administration.');
        }
        if (user.withdrawalsFrozenUntil && new Date(user.withdrawalsFrozenUntil) > new Date()) {
            throw new ForbiddenException(`Your withdrawals are temporarily frozen until ${new Date(user.withdrawalsFrozenUntil).toLocaleString()}`);
        }
        // ------------------------------------------------------

        if (payoutMethod === 'STRIPE') {
            await this.withdrawalWorkflow.assertStripeConnectEnabled();
        }

        const payoutReadiness = getPayoutReadiness({
            bankIban: user.bankIban,
            stripeOnboarded: user.stripeOnboarded,
        });
        assertWithdrawalPayoutMethodReady(payoutMethod, payoutReadiness);

        await this.withdrawalWorkflow.assertNoActiveWithdrawal({ userId: user.id });

        const limits = await this.financialConfig.getWithdrawalLimitsForUser(user.id);
        if (amount < limits.min) throw new BadRequestException(`Minimum withdrawal is ${limits.min} AED`);
        if (amount > limits.max) throw new BadRequestException(`Maximum withdrawal is ${limits.max} AED`);

        if (Number(user.customerBalance) < amount) {
            throw new BadRequestException('Insufficient balance in your rewards wallet');
        }
        const walletStats = await this.getCustomerWallet(userId);
        if (Number(walletStats.availableBalance || 0) < amount) {
            throw new BadRequestException(
                'Insufficient available rewards — pending/held cashback cannot be withdrawn',
            );
        }

        const finConfig = await this.financialConfig.getConfig();
        if (finConfig.payoutDelayDaysCustomer > 0) {
            const recentCredit = await this.prisma.walletTransaction.findFirst({
                where: { userId: user.id, role: 'CUSTOMER', type: 'CREDIT' },
                orderBy: { createdAt: 'desc' },
            });
            if (recentCredit) {
                const eligibleAt = new Date(
                    recentCredit.createdAt.getTime() +
                        finConfig.payoutDelayDaysCustomer * 24 * 60 * 60 * 1000,
                );
                if (eligibleAt > new Date()) {
                    throw new BadRequestException(
                        `Withdrawals are available ${finConfig.payoutDelayDaysCustomer} day(s) after rewards are credited`,
                    );
                }
            }
        }

        const createdCustomerWithdrawal = await this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;

            // Re-validate AFTER acquiring the row lock to close the TOCTOU window.
            const locked = await tx.user.findUnique({
                where: { id: user.id },
                select: { customerBalance: true },
            });
            if (!locked || Number(locked.customerBalance) < amount) {
                throw new BadRequestException('Insufficient balance in your rewards wallet');
            }
            const activeWithdrawal = await tx.withdrawalRequest.findFirst({
                where: { userId: user.id, status: { in: ['PENDING', 'PROCESSING'] } },
                select: { id: true },
            });
            if (activeWithdrawal) {
                throw new ConflictException('You already have an active withdrawal request');
            }

            await tx.user.update({
                where: { id: user.id },
                data: {
                    customerBalance: { decrement: amount },
                    customerFrozenBalance: { increment: amount },
                },
            });

            const request = await tx.withdrawalRequest.create({
                data: {
                    userId: user.id,
                    amount,
                    payoutMethod,
                    role: 'CUSTOMER',
                    status: 'PENDING',
                    balanceHeldAtRequest: amount,
                    ibanSnapshot: user.bankIban || null,
                    stripeAccountSnapshot: user.stripeAccountId || null,
                },
            });

            await this.auditLogs.logAction({
                entity: 'FINANCIAL',
                action: 'WITHDRAWAL_REQUEST_CREATED',
                actorType: ActorType.CUSTOMER,
                actorId: userId,
                metadata: { requestId: request.id, amount, payoutMethod, role: 'CUSTOMER', ip: ip ?? null },
            }, tx);

            const admins = await tx.user.findMany({
                where: { role: { in: ['ADMIN', 'SUPER_ADMIN', 'SUPPORT'] } }
            });

            const methodLabel = payoutMethod === 'STRIPE' ? 'Stripe' : 'Bank Transfer';
            for (const admin of admins) {
                await this.notifications.create({
                    recipientId: admin.id,
                    recipientRole: 'ADMIN',
                    titleAr: 'طلب سحب عميل جديد',
                    titleEn: 'New Customer Withdrawal Request',
                    messageAr: `قام العميل ${user.name || user.email} بطلب سحب ${amount} AED عبر ${methodLabel}`,
                    messageEn: `Customer ${user.name || user.email} requested a ${methodLabel} withdrawal of ${amount} AED`,
                    type: 'SYSTEM',
                    link: '/dashboard/billing',
                    metadata: {
                        type: 'WITHDRAWAL_REQUEST',
                        requestId: request.id,
                        role: 'CUSTOMER',
                        payoutMethod,
                        userId: user.id,
                        status: request.status,
                    },
                });
            }

            return request;
        });

        this.notifications.emitWithdrawalUpdated({
            requestId: createdCustomerWithdrawal.id,
            status: createdCustomerWithdrawal.status,
            role: 'CUSTOMER',
            userId: user.id,
            action: 'WITHDRAWAL_REQUEST',
        });

        return createdCustomerWithdrawal;
    }

    async getWithdrawalRequests(userId: string, role: string, filters?: any) {
        if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
            return this.getAdminWithdrawals(filters);
        }

        // Scoped staff (SUPPORT/ACCOUNTANT) must hold the granular billing.view permission
        // to see the platform-wide withdrawal list — role alone is not sufficient.
        if (role === 'SUPPORT' || role === 'ACCOUNTANT') {
            const perm = await this.prisma.adminPermission.findUnique({ where: { userId } });
            const permissions = (perm?.permissions ?? {}) as Record<string, any>;
            const canViewBilling = !!perm?.isActive && permissions?.billing?.view === true;
            if (!canViewBilling) {
                throw new ForbiddenException('Access Denied: Missing view permission for billing');
            }
            return this.getAdminWithdrawals(filters);
        }

        const store = await this.prisma.store.findUnique({ where: { ownerId: userId } });
        
        return this.prisma.withdrawalRequest.findMany({
            where: { 
                OR: [
                    { storeId: store?.id || undefined },
                    { userId: userId }
                ]
            },
            orderBy: { createdAt: 'desc' }
        });
    }

    async getAdminWithdrawals(filters?: any) {
        const range = buildAdminDateRange(filters);
        const dateFilter =
            range.startDate || range.endDate
                ? {
                      ...(range.startDate ? { gte: range.startDate } : {}),
                      ...(range.endDate ? { lte: range.endDate } : {}),
                  }
                : undefined;

        const where: Prisma.WithdrawalRequestWhereInput = {
            ...(dateFilter ? { createdAt: dateFilter } : {}),
        };

        const status = filters?.status || 'PENDING';
        if (status !== 'ALL') {
            where.status = status;
        }
        if (filters?.role && filters.role !== 'ALL') {
            where.role = filters.role;
        }
        if (filters?.search) {
            const q = normalizeSearchQuery(filters.search);
            const [userIds, storeIds, orderIds] = await Promise.all([
                resolveUserIds(this.prisma, q),
                resolveStoreIds(this.prisma, q),
                resolveOrderIds(this.prisma, q),
            ]);

            const or: Prisma.WithdrawalRequestWhereInput[] = [
                { user: { name: { contains: q, mode: 'insensitive' } } },
                { user: { email: { contains: q, mode: 'insensitive' } } },
                { user: { phone: { contains: q, mode: 'insensitive' } } },
                { store: { name: { contains: q, mode: 'insensitive' } } },
                { store: { storeCode: { contains: q, mode: 'insensitive' } } },
            ];

            const phoneNorm = normalizePhone(q);
            if (phoneNorm && phoneNorm !== q) {
                or.push({ user: { phone: { contains: phoneNorm, mode: 'insensitive' } } });
            }

            if (isUuid(q)) {
                or.push({ id: q });
                or.push({ userId: q });
                or.push({ storeId: q });
            }
            if (userIds.length) or.push({ userId: { in: userIds } });
            if (storeIds.length) or.push({ storeId: { in: storeIds } });

            if (orderIds.length) {
                const orders = await this.prisma.order.findMany({
                    where: { id: { in: orderIds } },
                    select: { customerId: true, storeId: true },
                });
                const customerIds = [...new Set(orders.map((o) => o.customerId))];
                const orderStoreIds = [
                    ...new Set(orders.map((o) => o.storeId).filter(Boolean)),
                ] as string[];
                if (customerIds.length) or.push({ userId: { in: customerIds } });
                if (orderStoreIds.length) or.push({ storeId: { in: orderStoreIds } });
            }

            where.OR = or;
        }

        const requests = await this.prisma.withdrawalRequest.findMany({
            where,
            include: {
                store: {
                    select: {
                        name: true,
                        id: true,
                        balance: true,
                        merchantKind: true,
                        bankName: true,
                        bankIban: true,
                        bankAccountHolder: true,
                        bankSwift: true,
                        bankDetailsVerified: true,
                    },
                },
                user: {
                    select: {
                        name: true,
                        email: true,
                        id: true,
                        customerBalance: true,
                        bankName: true,
                        bankIban: true,
                        bankAccountHolder: true,
                        bankSwift: true,
                        bankDetailsVerified: true,
                    },
                },
                processor: { select: { id: true, name: true, email: true } },
            },
            orderBy: { createdAt: 'desc' },
        });

        const requestIds = requests.map((r) => r.id);
        const linkedWalletTxs =
            requestIds.length > 0
                ? await this.prisma.walletTransaction.findMany({
                      where: {
                          transactionType: { in: ['WITHDRAWAL', 'withdrawal', 'MANUAL_PAYOUT'] },
                          OR: requestIds.map((requestId) => ({
                              metadata: {
                                  path: ['requestId'],
                                  equals: requestId,
                              },
                          })),
                      },
                      select: {
                          id: true,
                          amount: true,
                          balanceAfter: true,
                          metadata: true,
                          createdAt: true,
                      },
                  })
                : [];

        return requests.map((req) => {
            const linked = linkedWalletTxs.find((tx) => {
                const meta = tx.metadata as Record<string, unknown> | null;
                return meta?.requestId === req.id;
            });
            const balanceCurrent =
                req.role === 'VENDOR'
                    ? Number(req.store?.balance || 0)
                    : Number(req.user?.customerBalance || 0);
            const balanceAtRequest = linked
                ? Number(linked.balanceAfter) + Number(linked.amount)
                : null;

            return {
                ...req,
                amount: Number(req.amount),
                balanceCurrent,
                balanceAtRequest,
                linkedWalletTxId: linked?.id || null,
                adminNotes: req.adminNotes || null,
                rejectionReason: req.rejectionReason || null,
                stripeTransferId: req.stripeTransferId || null,
                processedAt: req.status !== 'PENDING' ? (req.completedAt || req.approvedAt || req.updatedAt) : null,
                // Admin billing must see full bank payout details to execute BANK_TRANSFER.
                // Do not mask IBAN / SWIFT for staff — customer/vendor UIs still use masked views.
                store: req.store
                    ? {
                          ...req.store,
                          bankIban: req.store.bankIban || null,
                          maskedBankIban: maskIban(req.store.bankIban),
                      }
                    : null,
                user: req.user
                    ? {
                          ...req.user,
                          bankIban: req.user.bankIban || null,
                          maskedBankIban: maskIban(req.user.bankIban),
                      }
                    : null,
            };
        });
    }

    async approveWithdrawal(adminId: string, requestId: string, ctx: { notes?: string; adminSignature?: string; adminName?: string; adminEmail?: string; ip?: string | null }) {
        return this.withdrawalWorkflow.approveWithdrawal(requestId, { adminId, ...ctx });
    }

    async rejectWithdrawal(adminId: string, requestId: string, ctx: { notes?: string; adminSignature?: string; adminName?: string; adminEmail?: string; ip?: string | null }) {
        return this.withdrawalWorkflow.rejectWithdrawal(requestId, { adminId, ...ctx });
    }

    async completeWithdrawal(adminId: string, requestId: string, ctx: { notes?: string; adminSignature?: string; adminName?: string; adminEmail?: string; ip?: string | null; idempotencyKey?: string }) {
        return this.withdrawalWorkflow.completeWithdrawal(requestId, { adminId, ...ctx });
    }

    async previewWithdrawal(requestId: string) {
        return this.withdrawalWorkflow.previewWithdrawal(requestId);
    }

    async releaseWithdrawalFunds(adminId: string, requestId: string, ctx: { notes?: string; adminSignature?: string; adminName?: string; adminEmail?: string; ip?: string | null; idempotencyKey?: string }) {
        return this.withdrawalWorkflow.releaseWithdrawalFunds(requestId, { adminId, ...ctx });
    }

    async cancelWithdrawalRequest(userId: string, requestId: string, ip?: string | null) {
        return this.withdrawalWorkflow.cancelWithdrawalRequest(userId, requestId, ip);
    }

    private async assertCanAccessWithdrawal(userId: string, role: string, request: {
        id: string;
        userId: string | null;
        storeId: string | null;
    }) {
        const isAdminRole = ['ADMIN', 'SUPER_ADMIN', 'SUPPORT', 'ACCOUNTANT'].includes(role);
        if (isAdminRole) {
            if (role === 'ADMIN' || role === 'SUPER_ADMIN') return;
            const perm = await this.prisma.adminPermission.findUnique({ where: { userId } });
            const permissions = (perm?.permissions ?? {}) as Record<string, any>;
            const canViewBilling = !!perm?.isActive && permissions?.billing?.view === true;
            if (!canViewBilling) {
                throw new ForbiddenException('Access Denied: Missing view permission for billing');
            }
            return;
        }

        if (request.userId === userId) return;

        const store = await this.prisma.store.findUnique({
            where: { ownerId: userId },
            select: { id: true },
        });
        if (store && request.storeId === store.id) return;

        throw new ForbiddenException('Unauthorized access to this withdrawal');
    }

    async getWithdrawalReceipt(userId: string, role: string, requestId: string) {
        const request = await this.prisma.withdrawalRequest.findUnique({
            where: { id: requestId },
            include: {
                user: { select: { id: true, name: true, email: true, phone: true } },
                store: { select: { id: true, name: true, storeCode: true } },
                processor: { select: { id: true, name: true, email: true } },
            },
        });
        if (!request) throw new NotFoundException('Withdrawal request not found');
        await this.assertCanAccessWithdrawal(userId, role, request);

        const isAdminRole = ['ADMIN', 'SUPER_ADMIN', 'SUPPORT', 'ACCOUNTANT'].includes(role);
        const ibanForReceipt = request.ibanSnapshot
            ? isAdminRole
                ? request.ibanSnapshot
                : maskIban(request.ibanSnapshot)
            : null;

        return {
            receiptNumber: `WD-${request.id.slice(0, 8).toUpperCase()}`,
            id: request.id,
            amount: Number(request.amount),
            currency: request.currency,
            status: request.status,
            payoutMethod: request.payoutMethod,
            role: request.role,
            createdAt: request.createdAt,
            approvedAt: request.approvedAt,
            completedAt: request.completedAt,
            cancelledAt: request.cancelledAt,
            transferCompletedAt: request.transferCompletedAt,
            rejectionReason: request.rejectionReason,
            adminNotes: request.adminNotes,
            ibanSnapshot: ibanForReceipt,
            stripeTransferId: request.stripeTransferId,
            accountName:
                request.role === 'CUSTOMER'
                    ? request.user?.name || request.user?.email || null
                    : request.store?.name || null,
            accountCode:
                request.role === 'CUSTOMER'
                    ? request.user?.email || null
                    : request.store?.storeCode || null,
            processedBy: request.processor
                ? { name: request.processor.name, email: request.processor.email }
                : null,
        };
    }

    async exportWithdrawals(
        userId: string,
        role: string,
        filters: any,
        format: 'xlsx' | 'csv',
        res: Response,
    ) {
        const isAdminRole = ['ADMIN', 'SUPER_ADMIN', 'SUPPORT', 'ACCOUNTANT'].includes(role);
        let rows: any[];

        if (isAdminRole) {
            rows = await this.getAdminWithdrawals({
                ...filters,
                status: filters?.status || 'ALL',
            });
        } else {
            rows = await this.getWithdrawalRequests(userId, role, filters);
        }

        const flat = rows.map((r) => ({
            id: r.id,
            createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : '',
            amount: Number(r.amount),
            currency: r.currency || 'AED',
            status: r.status,
            payoutMethod: r.payoutMethod,
            completedAt: r.completedAt ? new Date(r.completedAt).toISOString() : '',
            failureReason: r.rejectionReason || '',
            role: r.role,
            userName: r.user?.name || r.user?.email || '',
            storeName: r.store?.name || r.store?.storeCode || '',
        }));

        const filename = `withdrawals_${new Date().toISOString().slice(0, 10)}.${format}`;

        if (format === 'csv') {
            const headers = Object.keys(flat[0] || {
                id: '',
                createdAt: '',
                amount: '',
                currency: '',
                status: '',
                payoutMethod: '',
                completedAt: '',
                failureReason: '',
                role: '',
                userName: '',
                storeName: '',
            });
            const escape = (v: unknown) => {
                const s = String(v ?? '');
                if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
                return s;
            };
            const lines = [
                headers.join(','),
                ...flat.map((row) => headers.map((h) => escape((row as any)[h])).join(',')),
            ];
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
            res.send('\uFEFF' + lines.join('\n'));
            return;
        }

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Withdrawals');
        sheet.columns = [
            { header: 'ID', key: 'id', width: 38 },
            { header: 'Created At', key: 'createdAt', width: 24 },
            { header: 'Amount', key: 'amount', width: 12 },
            { header: 'Currency', key: 'currency', width: 10 },
            { header: 'Status', key: 'status', width: 14 },
            { header: 'Payout Method', key: 'payoutMethod', width: 16 },
            { header: 'Completed At', key: 'completedAt', width: 24 },
            { header: 'Failure Reason', key: 'failureReason', width: 28 },
            { header: 'Role', key: 'role', width: 12 },
            { header: 'User', key: 'userName', width: 24 },
            { header: 'Store', key: 'storeName', width: 24 },
        ];
        sheet.addRows(flat);
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        );
        res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
        await workbook.xlsx.write(res);
        res.end();
    }

    async getUserWithdrawalLimits(userId: string, role: 'CUSTOMER' | 'VENDOR') {
        if (role === 'VENDOR') {
            const store = await this.prisma.store.findUnique({ where: { ownerId: userId }, select: { id: true } });
            if (!store) throw new NotFoundException('Store not found');
            return this.financialConfig.getWithdrawalLimitsForStore(store.id);
        }
        return this.financialConfig.getWithdrawalLimitsForUser(userId);
    }

    async processWithdrawalRequest(
        adminId: string, 
        requestId: string, 
        action: 'APPROVE' | 'REJECT', 
        notes?: string,
        adminSignature?: string,
        adminName?: string,
        adminEmail?: string,
        overrideMethod?: string,
        ip?: string | null,
    ) {
        const ctx = { notes, adminSignature, adminName, adminEmail, ip };
        if (action === 'REJECT') {
            return this.rejectWithdrawal(adminId, requestId, ctx);
        }
        return this.approveWithdrawal(adminId, requestId, ctx);
    }

    async handleStripeTransferEvent(transfer: { id: string; metadata?: Record<string, string> }, eventType: string) {
        return this.withdrawalWorkflow.handleStripeTransferEvent(transfer, eventType);
    }

    async getWithdrawalStripeStatus(requestId: string) {
        const request = await this.prisma.withdrawalRequest.findUnique({ where: { id: requestId } });
        if (!request) throw new NotFoundException('Request not found');
        if (!request.stripeTransferId) {
            return { requestId, status: request.status, stripeVerified: false, message: 'No Stripe transfer ID' };
        }
        try {
            const transfer = await this.stripeService.retrieveTransfer(request.stripeTransferId);
            return {
                requestId,
                status: request.status,
                stripeTransferId: request.stripeTransferId,
                stripeVerified: true,
                stripeStatus: transfer.reversed ? 'reversed' : 'completed',
                amount: transfer.amount / 100,
                currency: transfer.currency,
            };
        } catch (err: any) {
            return { requestId, status: request.status, stripeVerified: false, error: err.message };
        }
    }

    async getWithdrawalLimits() {
        const [settings, finConfig] = await Promise.all([
            this.prisma.platformSettings.findUnique({
                where: { settingKey: 'withdrawal_limits' },
            }),
            this.financialConfig.getConfig(),
        ]);

        const stored = (settings?.settingValue as Record<string, unknown>) ?? {};
        const customerMin = Number(stored.customerMin ?? stored.min ?? finConfig.minWithdrawalCustomer);
        const merchantMin = Number(stored.merchantMin ?? finConfig.minWithdrawalMerchant);
        const max = Number(stored.max ?? 10000);

        return {
            ...stored,
            min: customerMin,
            max,
            customerMin,
            merchantMin,
            stripeConnectEnabled: finConfig.stripeConnectEnabled,
        };
    }

    /**
     * Auto-release eligible escrow + repair missing rows, then reconcile store.balance.
     */
    private async syncMerchantEscrowReleases(storeId: string): Promise<void> {
        await this.completionFinance.syncEligibleEscrowReleases({ storeId, limit: 50 });

        const store = await this.prisma.store.findUnique({
            where: { id: storeId },
            select: { ownerId: true },
        });
        if (!store) return;

        const [releasedSum, payoutDebits] = await Promise.all([
            this.prisma.escrowTransaction.aggregate({
                where: { status: 'RELEASED', payment: { offer: { storeId } } },
                _sum: { merchantAmount: true },
            }),
            this.prisma.walletTransaction.findMany({
                where: {
                    userId: store.ownerId,
                    role: 'VENDOR',
                    type: 'DEBIT',
                    transactionType: { in: ['withdrawal', 'WITHDRAWAL', 'MANUAL_PAYOUT'] },
                },
                select: { amount: true, metadata: true },
            }),
        ]);

        const released = Number(releasedSum._sum.merchantAmount || 0);
        const withdrawn = payoutDebits.reduce((sum, row) => {
            const meta = row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
                ? row.metadata as Record<string, unknown>
                : {};
            if (meta.reversed === true || meta.duplicateReversed === true) return sum;
            return sum + Number(row.amount || 0);
        }, 0);
        const expectedBalance = Math.max(0, Number((released - withdrawn).toFixed(2)));
        const currentStore = await this.prisma.store.findUnique({
            where: { id: storeId },
            select: { balance: true },
        });
        const currentBalance = Number(currentStore?.balance || 0);

        if (released > 0 && Math.abs(expectedBalance - currentBalance) > 0.01) {
            await this.prisma.store.update({
                where: { id: storeId },
                data: { balance: expectedBalance },
            });
        }
    }

    async updateWithdrawalLimits(adminId: string, limits: { min: number, max: number }) {
        const result = await this.prisma.platformSettings.upsert({
            where: { settingKey: 'withdrawal_limits' },
            update: { settingValue: limits },
            create: { settingKey: 'withdrawal_limits', settingValue: limits }
        });

        // Audit Log (2026 Policy Change)
        await this.auditLogs.logAction({
            entity: 'FINANCIAL',
            action: 'UPDATE_WITHDRAWAL_LIMITS',
            actorType: ActorType.ADMIN,
            actorId: adminId,
            metadata: { newLimits: limits }
        });

        return result;
    }

    // --- Admin Financial Hub ---

    async getAdminFinancials(filters?: any) {
        const range = buildAdminDateRange(filters);
        const hasDateFilter = !!(range.startDate || range.endDate);
        const dateFilter = range.startDate || range.endDate
            ? {
                ...(range.startDate ? { gte: range.startDate } : {}),
                ...(range.endDate ? { lte: range.endDate } : {}),
            }
            : undefined;

        const transactionsWhere: Prisma.WalletTransactionWhereInput = {
            ...(dateFilter ? { createdAt: dateFilter } : {}),
        };

        if (filters?.type && filters.type !== 'ALL') {
            transactionsWhere.type = filters.type;
        }
        if (filters?.role && filters.role !== 'ALL') {
            transactionsWhere.role = filters.role;
        }
        if (filters?.search) {
            const search = filters.search;
            transactionsWhere.OR = [
                { description: { contains: search, mode: 'insensitive' } },
                { user: { name: { contains: search, mode: 'insensitive' } } },
                { transactionType: { contains: search, mode: 'insensitive' } },
            ];
        }

        const [kpis, salesTrend, topSpenders, topEarners, transactions] = await Promise.all([
            computeAdminFinancialKpis(this.prisma, range),
            computeSalesTrend(this.prisma, range),
            computeTopSpenders(this.prisma, range),
            computeTopEarners(this.prisma, range),
            this.prisma.walletTransaction.findMany({
                where: transactionsWhere,
                include: { user: { select: { name: true, role: true } } },
                orderBy: { createdAt: 'desc' },
                take: filters?.limit ? Number(filters.limit) : 100,
                skip:
                    filters?.page && filters?.limit
                        ? (Number(filters.page) - 1) * Number(filters.limit)
                        : 0,
            }),
        ]);

        return {
            kpis,
            salesTrend,
            topSpenders,
            topEarners,
            transactions: transactions.map((t) => ({
                id: t.id,
                userId: t.userId,
                userName: t.user?.name || 'Unknown',
                userRole: t.user?.role || t.role,
                amount: Number(t.amount),
                type: t.type,
                transactionType: t.transactionType,
                status: 'COMPLETED',
                date: t.createdAt,
            })),
            meta: { hasDateFilter },
        };
    }

    async exportFinancialTransactions(filters?: any) {
        const data = await this.getAdminFinancials(filters);
        return data.transactions;
    }

    async exportUnifiedFinancialFeed(filters?: any) {
        const result = await this.getUnifiedFinancialFeed({
            ...filters,
            limit: filters?.limit ? Number(filters.limit) : 100000,
            cursor: undefined,
        });
        return result.data;
    }

    async sendManualPayout(adminId: string, dto: AdminManualPayoutDto) {
        const { userId, amount, note, adminName, adminEmail, adminSignature, method } = dto;

        const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { store: true } });
        if (!user) throw new NotFoundException('User not found');

        const activeWithdrawal = await this.prisma.withdrawalRequest.findFirst({
            where: {
                status: { in: ['PENDING', 'PROCESSING'] },
                OR: [
                    { userId },
                    ...(user.store?.id ? [{ storeId: user.store.id }] : []),
                ],
            },
            select: { id: true },
        });
        if (activeWithdrawal) {
            throw new ConflictException(
                'An active withdrawal request exists for this account. Complete or release that request instead of a separate manual payout.',
            );
        }

        let balance = 0;
        let role = user.role;
        let stripeId = null;

        if (role === 'CUSTOMER') {
            balance = Number(user.customerBalance || 0);
            stripeId = user.stripeAccountId;
        } else if (user.store) {
            balance = Number(user.store.balance || 0);
            stripeId = user.store.stripeAccountId;
            role = 'VENDOR' as any;
        }

        if (balance < amount) {
            throw new BadRequestException('Insufficient balance for manual payout');
        }

        let settlementAmount = 0;
        let transferAmount = amount;
        let settledLines: Awaited<ReturnType<typeof loadStorePendingLiabilities>>['lines'] = [];

        if (role === 'VENDOR' && user.store) {
            const liabilities = await loadStorePendingLiabilities(this.prisma, user.store.id);
            const allocation = allocateLiabilitySettlement(liabilities.lines, amount);
            settlementAmount = allocation.settlementAmount;
            transferAmount = allocation.transferAmount;
            settledLines = allocation.settled;
            assertWithdrawalSettlesLiabilitiesOrThrow(
                liabilities.total,
                allocation,
                liabilities.lines[0]?.amount,
            );
            if (amount > Math.max(0, balance - liabilities.total)) {
                throw new BadRequestException(formatLiabilitiesBlockMessage(liabilities.total, 'en'));
            }
        }

        const agentLedgerPayout =
            role === 'VENDOR' &&
            method === PayoutMethod.STRIPE_CONNECT &&
            user.store?.merchantKind === 'PLATFORM_AGENT';

        if (method === PayoutMethod.STRIPE_CONNECT && !agentLedgerPayout) {
            if (role === 'VENDOR' && user.store) {
                if (
                    !isStripeConnectReadyForTransfer({
                        stripeAccountId: user.store.stripeAccountId,
                        stripeOnboarded: user.store.stripeOnboarded,
                        stripeChargesEnabled: user.store.stripeChargesEnabled,
                        stripePayoutsEnabled: user.store.stripePayoutsEnabled,
                    })
                ) {
                    throw new BadRequestException(
                        'Store Stripe Connect is not ready for transfers (charges/payouts required)',
                    );
                }
            } else if (!stripeId || !user.stripeOnboarded) {
                throw new BadRequestException('User does not have a ready Stripe Connect account');
            }
        }

        // Phase A (committed tx): lock, revalidate and debit the ledger. No network calls here,
        // so the DB transaction stays short and never blocks on Stripe.
        const walletTx = await this.prisma.$transaction(async (tx) => {
            let balanceAfter = 0;

            if (role === 'CUSTOMER') {
                await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
                const locked = await tx.user.findUnique({ where: { id: userId }, select: { customerBalance: true } });
                const current = Number(locked?.customerBalance || 0);
                if (current < amount) {
                    throw new BadRequestException('Insufficient balance for manual payout');
                }
                await tx.user.update({
                    where: { id: userId },
                    data: { customerBalance: { decrement: amount } }
                });
                balanceAfter = current - amount;
            } else {
                await tx.$executeRaw`SELECT id FROM stores WHERE id = ${user.store!.id}::uuid FOR UPDATE`;
                const locked = await tx.store.findUnique({ where: { id: user.store!.id }, select: { balance: true } });
                const current = Number(locked?.balance || 0);
                if (current < amount) {
                    throw new BadRequestException('Insufficient balance for manual payout');
                }
                await tx.store.update({
                    where: { id: user.store!.id },
                    data: { balance: { decrement: amount } }
                });
                balanceAfter = current - amount;

                if (settlementAmount > 0) {
                    await markSettledLiabilityLinesPaid(tx, settledLines);
                    for (const line of settledLines) {
                        await tx.walletTransaction.create({
                            data: {
                                userId,
                                role: 'VENDOR',
                                type: 'DEBIT',
                                transactionType: line.kind,
                                amount: line.amount,
                                description: `Settled from manual payout (${line.source}:${line.sourceId})`,
                                balanceAfter,
                                metadata: {
                                    liabilitySource: line.source,
                                    liabilitySourceId: line.sourceId,
                                    settledFromManualPayout: true,
                                },
                            },
                        });
                    }
                }
            }

            const created = await tx.walletTransaction.create({
                data: {
                    userId,
                    role: role,
                    type: 'DEBIT',
                    transactionType: 'MANUAL_PAYOUT',
                    amount: method === PayoutMethod.STRIPE_CONNECT ? transferAmount : amount,
                    description:
                        settlementAmount > 0
                            ? `Admin Payout net ${transferAmount.toFixed(2)} after liabilities ${settlementAmount.toFixed(2)}: ${note || 'No notes'}`
                            : `Admin Payout: ${note || 'No notes'}`,
                    balanceAfter,
                    metadata: {
                        settlementAmount,
                        transferAmount: method === PayoutMethod.STRIPE_CONNECT ? transferAmount : amount,
                    },
                }
            });

            await this.auditLogs.logAction({
                entity: 'FINANCIAL',
                action: 'MANUAL_PAYOUT',
                actorType: ActorType.ADMIN,
                actorId: adminId,
                actorName: adminName,
                metadata: { amount, transferAmount, settlementAmount, method, note, adminEmail, adminSignature }
            }, tx);

            return created;
        });

        // Phase B (after commit): run the Stripe transfer OUTSIDE the DB transaction, keyed by the
        // persisted walletTx id so retries never double-transfer. Compensate on failure.
        let transferId: string | null = null;
        if (agentLedgerPayout && transferAmount > 0) {
            transferId = `agent_wallet_withdrawal_${walletTx.id}`;
            await this.prisma.walletTransaction.update({
                where: { id: walletTx.id },
                data: { metadata: { stripeTransferId: transferId, settlementAmount, transferAmount, ledgerOnly: true } },
            });
        } else if (method === PayoutMethod.STRIPE_CONNECT && transferAmount > 0) {
            try {
                const transfer = await this.stripeService.createTransfer(
                    transferAmount.toFixed(2),
                    'AED',
                    stripeId!,
                    `MANUAL_PAYOUT_${walletTx.id}`,
                    {
                        type: 'manual_payout',
                        adminId,
                        note: note || '',
                        storeId: user.store?.id || '',
                        settlementAmount: settlementAmount.toFixed(2),
                    },
                    `manual_payout_${walletTx.id}`,
                );
                transferId = transfer.id;
                await this.prisma.walletTransaction.update({
                    where: { id: walletTx.id },
                    data: { metadata: { stripeTransferId: transferId, settlementAmount, transferAmount } },
                });
            } catch (err: any) {
                this.logger.error(`Stripe Transfer failed for manual payout: ${err.message}`);
                await this.prisma.$transaction(async (tx) => {
                    if (role === 'CUSTOMER') {
                        await tx.user.update({ where: { id: userId }, data: { customerBalance: { increment: amount } } });
                    } else {
                        await tx.store.update({ where: { id: user.store!.id }, data: { balance: { increment: amount } } });
                    }
                    await tx.walletTransaction.update({
                        where: { id: walletTx.id },
                        data: { description: `Admin Payout REVERSED (Stripe failed): ${note || 'No notes'}` },
                    });
                });
                throw new BadRequestException(`Stripe Transfer failed: ${err.message}`);
            }
        }

            this.notifications.create({
                recipientId: userId,
                titleAr: 'تم إرسال دفعة مالية',
                titleEn: 'Payout Processed',
                messageAr: `تم إرسال دفعة بمبلغ ${transferAmount} درهم إلى حسابك.`,
                messageEn: `A payout of ${transferAmount} AED has been processed to your account.`,
                type: 'financial',
                link: '/dashboard/wallet'
            });

        return {
            success: true,
            message: 'Manual payout executed successfully',
            walletTransactionId: walletTx.id,
            stripeTransferId: transferId,
            transferAmount,
            settlementAmount,
        };
    }

    /**
     * Phase 1: Unified Financial Feed (2026 Standard)
     * Aggregates events from Payments, Wallet, Escrow, and Withdrawals.
     */
    async getUnifiedFinancialFeed(filters: any) {
        if (!filters?.cursor) {
            await this.completionFinance.syncEligibleEscrowReleases({ limit: 50 }).catch((err) => {
                this.logger.warn(
                    `Admin feed escrow heal skipped: ${err instanceof Error ? err.message : String(err)}`,
                );
            });
        }

        const limit = Math.min(Math.max(Number(filters?.limit) || 50, 1), 100);

        const [{ rows, hasMore }, total] = await Promise.all([
            fetchUnifiedFeedIndex(this.prisma, filters),
            countUnifiedFeed(this.prisma, filters),
        ]);

        if (rows.length === 0) {
            return { data: [], total, hasMore: false, nextCursor: undefined };
        }

        const paymentIds = rows.filter((r) => r.source === 'PAYMENT').map((r) => r.id);
        const walletIds = rows.filter((r) => r.source === 'WALLET').map((r) => r.id);
        const escrowIds = rows.filter((r) => r.source === 'ESCROW').map((r) => r.id);
        const withdrawalIds = rows.filter((r) => r.source === 'WITHDRAWAL').map((r) => r.id);
        const reconciliationIds = rows.filter((r) => r.source === 'RECONCILIATION').map((r) => r.id);

        const [payments, walletTx, escrows, withdrawals, reconciliations] = await Promise.all([
            paymentIds.length
                ? this.prisma.paymentTransaction.findMany({
                      where: { id: { in: paymentIds } },
                      include: {
                          customer: { select: { id: true, name: true, avatar: true } },
                          order: { select: { id: true, orderNumber: true } },
                          offer: {
                              include: {
                                  store: {
                                      select: { id: true, name: true, logo: true, storeCode: true, merchantKind: true },
                                  },
                              },
                          },
                      },
                  })
                : [],
            walletIds.length
                ? this.prisma.walletTransaction.findMany({
                      where: { id: { in: walletIds } },
                      include: {
                          user: {
                              select: {
                                  id: true,
                                  name: true,
                                  avatar: true,
                                  store: {
                                      select: { id: true, name: true, logo: true, storeCode: true, merchantKind: true },
                                  },
                              },
                          },
                          payment: {
                              select: { id: true, order: { select: { orderNumber: true, id: true } } },
                          },
                          escrow: {
                              select: { id: true, order: { select: { orderNumber: true, id: true } } },
                          },
                      },
                  })
                : [],
            escrowIds.length
                ? this.prisma.escrowTransaction.findMany({
                      where: { id: { in: escrowIds } },
                      include: {
                          order: {
                              select: {
                                  id: true,
                                  orderNumber: true,
                                  customer: { select: { id: true, name: true, avatar: true } },
                                  store: {
                                      select: { id: true, name: true, logo: true, storeCode: true, merchantKind: true },
                                  },
                              },
                          },
                      },
                  })
                : [],
            withdrawalIds.length
                ? this.prisma.withdrawalRequest.findMany({
                      where: { id: { in: withdrawalIds } },
                      include: {
                          user: { select: { id: true, name: true, avatar: true } },
                          store: { select: { id: true, name: true, logo: true, storeCode: true, merchantKind: true } },
                          processor: { select: { id: true, name: true } },
                      },
                  })
                : [],
            reconciliationIds.length
                ? this.prisma.financialAdjustment.findMany({
                      where: { id: { in: reconciliationIds } },
                  })
                : [],
        ]);

        const paymentMap = new Map(payments.map((p) => [p.id, p] as const));
        const walletMap = new Map(walletTx.map((w) => [w.id, w] as const));
        const escrowMap = new Map(escrows.map((e) => [e.id, e] as const));
        const withdrawalMap = new Map(withdrawals.map((w) => [w.id, w] as const));
        const reconciliationMap = new Map(reconciliations.map((row) => [row.id, row] as const));

        const data: UnifiedFinancialEventDto[] = rows
            .map((row) => {
                if (row.source === 'PAYMENT') {
                    const p = paymentMap.get(row.id);
                    return p ? this.mapPaymentToUnified(p) : null;
                }
                if (row.source === 'WALLET') {
                    const w = walletMap.get(row.id);
                    return w ? this.mapWalletToUnified(w) : null;
                }
                if (row.source === 'ESCROW') {
                    const e = escrowMap.get(row.id);
                    return e ? this.mapEscrowToUnified(e) : null;
                }
                if (row.source === 'RECONCILIATION') {
                    const entry = reconciliationMap.get(row.id);
                    return entry ? this.mapReconciliationToUnified(entry) : null;
                }
                const wd = withdrawalMap.get(row.id);
                return wd ? this.mapWithdrawalToUnified(wd) : null;
            })
            .filter(Boolean) as UnifiedFinancialEventDto[];

        const lastRow = rows[rows.length - 1];
        const nextCursor = hasMore && lastRow ? encodeFeedCursor(lastRow) : undefined;

        return { data, total, hasMore, nextCursor };
    }

    /**
     * Order Financial Timeline — optimized parallel queries (2026)
     */
    async getOrderFinancialTimeline(orderId: string) {
        return buildOrderFinancialTimeline(this.prisma, orderId);
    }


    private resolveWalletFinancialImpact(txType: string, type: string): UnifiedFinancialEventDto['financialImpact'] {
        const upper = txType.toUpperCase();
        if (upper === 'COMMISSION' || upper === 'commission') return 'PLATFORM_REVENUE';
        if (upper === 'ORDER_PROFIT' || upper === 'REFERRAL_PROFIT') return 'PLATFORM_EXPENSE';
        if (upper === 'GATEWAY_FEE') return 'PLATFORM_EXPENSE';
        if (type === 'CREDIT') return 'USER_LIABILITY';
        return 'NEUTRAL';
    }

    private mapPaymentToUnified(p: any): UnifiedFinancialEventDto {
        const amount = Number(p.totalAmount);
        const orderNumber = p.order?.orderNumber;
        const copyAr = buildTransactionCopy(
            {
                transactionType: 'PAYMENT',
                orderNumber,
                description: orderNumber ? `Payment for Order #${orderNumber}` : undefined,
                metadata: { offerId: p.offerId },
            },
            'ar',
        );
        const copyEn = buildTransactionCopy(
            {
                transactionType: 'PAYMENT',
                orderNumber,
                description: orderNumber ? `Payment for Order #${orderNumber}` : undefined,
                metadata: { offerId: p.offerId },
            },
            'en',
        );
        const shippingCost = Number(p.shippingCost);
        return {
            id: p.id,
            source: FinancialEventSource.PAYMENT,
            orderId: p.orderId,
            orderNumber,
            reference: orderNumber || p.id,
            debit: amount,
            credit: undefined,
            executorName: undefined,
            customerId: p.customerId,
            customerName: p.customer?.name,
            customerAvatar: p.customer?.avatar,
            storeId: p.offer?.store?.id,
            storeName: p.offer?.store?.name,
            merchantKind: p.offer?.store?.merchantKind,
            storeLogo: p.offer?.store?.logo,
            storeCode: p.offer?.store?.storeCode,
            amount,
            currency: p.currency,
            direction: FinancialDirection.DEBIT,
            unitPrice: Number(p.unitPrice),
            shippingCost,
            commission: Number(p.commission),
            gatewayFee: Number(p.gatewayFee),
            refundedAmount: Number(p.refundedAmount),
            paymentId: p.id,
            transactionNumber: p.transactionNumber,
            financialImpact: 'NEUTRAL',
            eventType: `PAYMENT_${p.status}`,
            eventTypeEn: getPaymentStatusLabel(p.status, 'en'),
            eventTypeAr: getPaymentStatusLabel(p.status, 'ar'),
            status: p.status,
            description:
                shippingCost > 0
                    ? `${copyEn.detail} | Shipping: ${shippingCost} AED`
                    : copyEn.detail,
            createdAt: p.createdAt,
            updatedAt: p.paidAt || p.createdAt,
            metadata: {
                transactionNumber: p.transactionNumber,
                method: p.cardBrand,
                displayDescriptionAr:
                    shippingCost > 0
                        ? `${copyAr.detail} | الشحن: ${shippingCost} درهم`
                        : copyAr.detail,
                displayDescriptionEn:
                    shippingCost > 0
                        ? `${copyEn.detail} | Shipping: ${shippingCost} AED`
                        : copyEn.detail,
                shippingCost,
            },
        };
    }

    private mapWalletToUnified(w: any): UnifiedFinancialEventDto {
        const isCredit = w.type === 'CREDIT';
        const txType = String(w.transactionType || '').toUpperCase();
        const amount = Number(w.amount);
        const meta = (w.metadata as Record<string, unknown>) || {};
        const copyAr = buildTransactionCopy(
            {
                transactionType: w.transactionType,
                description: w.description,
                metadata: meta,
                payment: w.payment,
                order: w.payment?.order || w.escrow?.order,
            },
            'ar',
        );
        const copyEn = buildTransactionCopy(
            {
                transactionType: w.transactionType,
                description: w.description,
                metadata: meta,
                payment: w.payment,
                order: w.payment?.order || w.escrow?.order,
            },
            'en',
        );
        const linkedOrder = w.payment?.order || w.escrow?.order;
        return {
            id: w.id,
            source: FinancialEventSource.WALLET,
            orderId: linkedOrder?.id || (meta.orderId as string) || (meta.order_id as string) || undefined,
            orderNumber: linkedOrder?.orderNumber || copyEn.orderNumber,
            reference: (meta.requestId as string) || w.payment?.order?.orderNumber || w.id,
            debit: isCredit ? undefined : amount,
            credit: isCredit ? amount : undefined,
            executorName: (meta.adminName as string) || undefined,
            customerId: w.role === 'CUSTOMER' ? w.userId : undefined,
            customerName: w.role === 'CUSTOMER' ? w.user?.name : undefined,
            customerAvatar: w.role === 'CUSTOMER' ? w.user?.avatar : undefined,
            storeId: w.role === 'VENDOR' ? w.user?.store?.id : undefined,
            storeName: w.role === 'VENDOR' ? w.user?.store?.name : undefined,
            merchantKind: w.role === 'VENDOR' ? w.user?.store?.merchantKind : undefined,
            storeLogo: w.role === 'VENDOR' ? w.user?.store?.logo : undefined,
            storeCode: w.role === 'VENDOR' ? w.user?.store?.storeCode : undefined,
            amount,
            currency: w.currency,
            direction: isCredit ? FinancialDirection.CREDIT : FinancialDirection.DEBIT,
            balanceAfter: Number(w.balanceAfter),
            userRole: w.role,
            walletTxId: w.id,
            paymentId: w.paymentId || undefined,
            financialImpact: this.resolveWalletFinancialImpact(txType, w.type),
            eventType: txType,
            eventTypeEn: getWalletTypeLabel(w.transactionType, 'en'),
            eventTypeAr: getWalletTypeLabel(w.transactionType, 'ar'),
            status: 'COMPLETED',
            description: w.description || copyEn.detail,
            createdAt: w.createdAt,
            updatedAt: w.createdAt,
            metadata: {
                ...meta,
                displayDescriptionAr: copyAr.detail,
                displayDescriptionEn: copyEn.detail,
            },
        };
    }

    private mapReconciliationToUnified(row: {
        id: string;
        adjustmentNumber: string;
        type: string;
        amount: unknown;
        currency: string;
        reason: string;
        metadata: unknown;
        createdAt: Date;
    }): UnifiedFinancialEventDto {
        const meta = row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
            ? row.metadata as Record<string, unknown>
            : {};
        const isCredit = row.type === 'CREDIT';
        const amount = Number(row.amount);
        const signer = typeof meta.signerName === 'string' ? meta.signerName : '';
        const notes = typeof meta.notes === 'string' ? meta.notes : '';
        const detailAr = notes ? `${row.reason} — ${notes}` : row.reason;
        const detailEn = detailAr;
        return {
            id: row.id,
            source: FinancialEventSource.RECONCILIATION,
            reference: row.adjustmentNumber,
            transactionNumber: row.adjustmentNumber,
            debit: isCredit ? undefined : amount,
            credit: isCredit ? amount : undefined,
            executorName: signer || undefined,
            amount,
            currency: row.currency || 'AED',
            direction: isCredit ? FinancialDirection.CREDIT : FinancialDirection.DEBIT,
            adminNotes: notes || undefined,
            financialImpact: isCredit ? 'PLATFORM_REVENUE' : 'PLATFORM_EXPENSE',
            eventType: 'PLATFORM_RECONCILIATION',
            eventTypeAr: 'تسوية ربح المنصة',
            eventTypeEn: 'Platform profit reconciliation',
            status: 'COMPLETED',
            description: row.reason,
            createdAt: row.createdAt,
            updatedAt: row.createdAt,
            metadata: {
                affectsPlatformProfit: true,
                signerName: signer,
                notes,
                displayDescriptionAr: detailAr,
                displayDescriptionEn: detailEn,
            },
        };
    }

    private mapEscrowToUnified(e: any): UnifiedFinancialEventDto {
        const amount = Number(e.merchantAmount);
        return {
            id: e.id,
            source: FinancialEventSource.ESCROW,
            orderId: e.orderId,
            orderNumber: e.order?.orderNumber,
            reference: e.order?.orderNumber || e.orderId,
            debit: e.status === 'RELEASED' ? amount : undefined,
            credit: e.status === 'HELD' || e.status === 'FROZEN' ? amount : undefined,
            executorName: undefined,
            customerId: e.order?.customer?.id,
            customerName: e.order?.customer?.name,
            storeId: e.order?.store?.id,
            storeName: e.order?.store?.name,
            merchantKind: e.order?.store?.merchantKind,
            storeCode: e.order?.store?.storeCode,
            amount: Number(e.merchantAmount),
            merchantAmount: Number(e.merchantAmount),
            escrowStatus: e.status,
            currency: 'AED',
            direction:
                e.status === 'RELEASED'
                    ? FinancialDirection.RELEASE
                    : e.status === 'FROZEN'
                      ? FinancialDirection.FREEZE
                      : FinancialDirection.HOLD,
            financialImpact: 'NEUTRAL',
            eventType: `ESCROW_${e.status}`,
            eventTypeEn: getEscrowStatusLabel(e.status, 'en'),
            eventTypeAr: getEscrowStatusLabel(e.status, 'ar'),
            status: e.status,
            createdAt: e.createdAt,
            updatedAt: e.releasedAt || e.createdAt,
        };
    }

    private mapWithdrawalToUnified(wd: any): UnifiedFinancialEventDto {
        const amount = Number(wd.amount);
        return {
            id: wd.id,
            source: FinancialEventSource.WITHDRAWAL,
            reference: wd.id,
            debit: amount,
            credit: undefined,
            executorName: wd.processor?.name || undefined,
            customerId: wd.role === 'CUSTOMER' ? wd.userId : undefined,
            customerName: wd.role === 'CUSTOMER' ? wd.user?.name : undefined,
            customerAvatar: wd.role === 'CUSTOMER' ? wd.user?.avatar : undefined,
            storeId: wd.role === 'VENDOR' ? wd.storeId : undefined,
            storeName: wd.role === 'VENDOR' ? wd.store?.name : undefined,
            merchantKind: wd.role === 'VENDOR' ? wd.store?.merchantKind : undefined,
            storeLogo: wd.role === 'VENDOR' ? wd.store?.logo : undefined,
            storeCode: wd.role === 'VENDOR' ? wd.store?.storeCode : undefined,
            amount,
            currency: wd.currency,
            direction: FinancialDirection.DEBIT,
            payoutMethod: wd.payoutMethod,
            adminNotes: wd.adminNotes || undefined,
            stripeTransferId: wd.stripeTransferId || undefined,
            processedAt: wd.transferCompletedAt || (wd.status !== 'PENDING' ? wd.updatedAt : undefined),
            userRole: wd.role,
            financialImpact: 'USER_LIABILITY',
            eventType: `WITHDRAWAL_${wd.status}`,
            eventTypeEn: getWithdrawalLabel(wd.status, 'en'),
            eventTypeAr: getWithdrawalLabel(wd.status, 'ar'),
            status: wd.status,
            createdAt: wd.createdAt,
            updatedAt: wd.updatedAt,
            metadata: { method: wd.payoutMethod, role: wd.role },
        };
    }
}
