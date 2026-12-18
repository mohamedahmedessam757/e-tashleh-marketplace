
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus, StoreStatus, UserRole } from '@prisma/client';
import {
    buildAdminDateRange,
    buildPreviousAdminDateRange,
    computeAdminFinancialKpis,
    computeSalesTrend,
    computeTopEarners,
} from '../payments/admin-financial-metrics.util';

function toNumber(value: unknown): number {
    if (value == null) return 0;
    return Number(value);
}

function percentChange(current: number, previous: number): number {
    if (!(previous > 0)) return 0;
    return Number((((current - previous) / previous) * 100).toFixed(1));
}

@Injectable()
export class DashboardService {
    private readonly logger = new Logger(DashboardService.name);

    constructor(private prisma: PrismaService) { }

    async getStats(startDateStr?: string, endDateStr?: string) {
        const now = new Date();
        const defaultStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const range = buildAdminDateRange({
            startDate: startDateStr || defaultStart.toISOString().split('T')[0],
            endDate: endDateStr || now.toISOString().split('T')[0],
        });
        const prevRange = buildPreviousAdminDateRange(range);

        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);
        const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

        const orderDateFilter =
            range.startDate && range.endDate
                ? { createdAt: { gte: range.startDate, lte: range.endDate } }
                : {};

        const [
            totalOrders,
            activeCustomers,
            activeStores,
            openDisputes,
            kpis,
            prevKpis,
            salesTrendPoints,
            topEarners,
            statusDist,
            lateResponseCount,
            latePrepCount,
            expiringLicensesCount,
            expiredLicensesCount,
            stalledVerificationCount,
            pendingContractChangesCount,
            pendingMerchantReviewCount,
            shippingClassMismatchCount,
            prevOrders,
            customersBefore,
            storesBefore,
            casesInRange,
            casesInPrev,
            lastOrders,
        ] = await Promise.all([
            this.prisma.order.count({ where: orderDateFilter }),
            this.prisma.user.count({ where: { role: UserRole.CUSTOMER } }),
            this.prisma.store.count({ where: { status: StoreStatus.ACTIVE } }),
            (async () => {
                // Smart-alert + KPI: only cases that still need an admin verdict.
                // After issueVerdict sets verdictIssuedAt (and often APPROVED/REFUNDED),
                // the alert must disappear even if logistics/fees are still settling.
                const awaitingAdminWhere = {
                    verdictIssuedAt: null,
                    status: {
                        in: [
                            'AWAITING_ADMIN',
                            'UNDER_REVIEW',
                            'ESCALATED',
                            'MERCHANT_REJECTED',
                        ],
                    },
                };
                const [openReturns, openDisputes] = await Promise.all([
                    this.prisma.returnRequest.count({ where: awaitingAdminWhere }),
                    this.prisma.dispute.count({ where: awaitingAdminWhere }),
                ]);
                return openReturns + openDisputes;
            })(),
            computeAdminFinancialKpis(this.prisma, range),
            computeAdminFinancialKpis(this.prisma, prevRange),
            computeSalesTrend(this.prisma, range),
            computeTopEarners(this.prisma, range, 5),
            this.prisma.order.groupBy({
                by: ['status'],
                where: orderDateFilter,
                _count: { id: true },
            }),
            this.prisma.order.count({
                where: {
                    status: {
                        in: [
                            OrderStatus.AWAITING_OFFERS,
                            OrderStatus.COLLECTING_OFFERS,
                            OrderStatus.AWAITING_SELECTION,
                        ],
                    },
                    createdAt: { lt: oneDayAgo },
                },
            }),
            this.prisma.order.count({
                where: {
                    status: {
                        in: [
                            OrderStatus.PREPARATION,
                            OrderStatus.DELAYED_PREPARATION,
                        ],
                    },
                    updatedAt: { lt: twoDaysAgo },
                },
            }),
            this.prisma.store.count({
                where: {
                    OR: [
                        { licenseExpiry: { lte: thirtyDaysFromNow, gte: now } },
                        {
                            documents: {
                                some: {
                                    status: 'approved',
                                    expiresAt: { lte: thirtyDaysFromNow, gte: now },
                                },
                            },
                        },
                    ],
                },
            }),
            this.prisma.store.count({
                where: {
                    OR: [
                        { status: StoreStatus.LICENSE_EXPIRED },
                        { licenseExpiry: { lt: now } },
                        {
                            documents: {
                                some: {
                                    status: 'approved',
                                    expiresAt: { lt: now },
                                },
                            },
                        },
                    ],
                },
            }),
            this.prisma.order.count({
                where: {
                    status: OrderStatus.VERIFICATION,
                    updatedAt: { lt: oneDayAgo },
                },
            }),
            this.prisma.contractChangeRequest.count({
                where: { status: 'PENDING_REVIEW' },
            }),
            this.prisma.store.count({
                where: {
                    OR: [
                        { status: StoreStatus.PENDING_REVIEW },
                        {
                            status: StoreStatus.PENDING_DOCUMENTS,
                            documents: {
                                none: {
                                    fileUrl: { not: '' },
                                },
                            },
                        },
                    ],
                },
            }),
            // Offers held (hidden from customer) until an admin shipping-class decision
            this.prisma.offer.count({
                where: {
                    shippingReviewStatus: 'PENDING',
                    isWithdrawn: false,
                    status: 'pending',
                    order: { status: 'COLLECTING_OFFERS' },
                },
            }),
            this.prisma.order.count({
                where: prevRange.startDate && prevRange.endDate
                    ? { createdAt: { gte: prevRange.startDate, lte: prevRange.endDate } }
                    : { id: 'none' },
            }),
            this.prisma.user.count({
                where: {
                    role: UserRole.CUSTOMER,
                    ...(range.startDate ? { createdAt: { lt: range.startDate } } : {}),
                },
            }),
            this.prisma.store.count({
                where: {
                    status: StoreStatus.ACTIVE,
                    ...(range.startDate ? { createdAt: { lt: range.startDate } } : {}),
                },
            }),
            (async () => {
                const createdAt = range.startDate && range.endDate
                    ? { gte: range.startDate, lte: range.endDate }
                    : undefined;
                const where = createdAt ? { createdAt } : {};
                const [returns, disputes] = await Promise.all([
                    this.prisma.returnRequest.count({ where }),
                    this.prisma.dispute.count({ where }),
                ]);
                return returns + disputes;
            })(),
            (async () => {
                if (!prevRange.startDate || !prevRange.endDate) return 0;
                const createdAt = { gte: prevRange.startDate, lte: prevRange.endDate };
                const [returns, disputes] = await Promise.all([
                    this.prisma.returnRequest.count({ where: { createdAt } }),
                    this.prisma.dispute.count({ where: { createdAt } }),
                ]);
                return returns + disputes;
            })(),
            this.prisma.order.findMany({
                take: 5,
                orderBy: { createdAt: 'desc' },
                include: {
                    customer: { select: { id: true, name: true, avatar: true } },
                    acceptedOffer: {
                        select: {
                            unitPrice: true,
                            shippingCost: true,
                            store: {
                                select: {
                                    id: true,
                                    name: true,
                                    logo: true,
                                    rating: true,
                                    merchantKind: true,
                                },
                            },
                        },
                    },
                    offers: {
                        include: { store: { select: { name: true, merchantKind: true } } },
                    },
                    _count: { select: { offers: true } },
                },
            }),
        ]);

        const totalSales = kpis.grossSales;
        const totalCommission = kpis.netCommission;
        const prevSales = prevKpis.grossSales;
        const salesTrendPercent =
            prevSales > 0
                ? ((totalSales - prevSales) / prevSales) * 100
                : 0;

        const salesTrend = salesTrendPoints.map((point) => ({
            date: point.date,
            value: point.grossSales,
        }));

        const topStores = topEarners.map((store) => ({
            storeId: store.id,
            name: store.name,
            logo: store.logo,
            merchantKind: store.merchantKind,
            rating: Number(store.rating || 0),
            revenue: store.totalEarned,
            ordersCount: store.ordersCount,
        }));

        const alerts = [
            lateResponseCount > 0
                ? {
                      type: 'warning',
                      code: 'LATE_RESPONSE',
                      count: lateResponseCount,
                      priority: 'high',
                  }
                : null,
            latePrepCount > 0
                ? {
                      type: 'error',
                      code: 'LATE_PREP',
                      count: latePrepCount,
                      priority: 'high',
                  }
                : null,
            stalledVerificationCount > 0
                ? {
                      type: 'error',
                      code: 'STALLED_VERIFICATION',
                      count: stalledVerificationCount,
                      priority: 'medium',
                  }
                : null,
            expiringLicensesCount > 0
                ? {
                      type: 'error',
                      code: 'LICENSE_EXPIRING',
                      count: expiringLicensesCount,
                      priority: 'high',
                  }
                : null,
            expiredLicensesCount > 0
                ? {
                      type: 'error',
                      code: 'LICENSE_EXPIRED',
                      count: expiredLicensesCount,
                      priority: 'critical',
                  }
                : null,
            openDisputes > 0
                ? {
                      type: 'error',
                      code: 'DISPUTES_OPEN',
                      count: openDisputes,
                      priority: 'high',
                  }
                : null,
            pendingContractChangesCount > 0
                ? {
                      type: 'warning',
                      code: 'CONTRACT_CHANGES_PENDING',
                      count: pendingContractChangesCount,
                      priority: 'medium',
                  }
                : null,
            shippingClassMismatchCount > 0
                ? {
                      type: 'error',
                      code: 'SHIPPING_CLASS_MISMATCH',
                      count: shippingClassMismatchCount,
                      priority: 'critical',
                  }
                : null,
            pendingMerchantReviewCount > 0
                ? {
                      type: 'warning',
                      code: 'PENDING_MERCHANT_REVIEW',
                      count: pendingMerchantReviewCount,
                      priority: 'high',
                  }
                : null,
        ].filter(Boolean);

        return {
            totalSales,
            totalCommission,
            grossCommission: kpis.grossCommission,
            salesTrendPercent: Number(salesTrendPercent.toFixed(1)),
            commissionTrendPercent: percentChange(kpis.netCommission, prevKpis.netCommission),
            ordersTrendPercent: percentChange(totalOrders, prevOrders),
            customersTrendPercent: percentChange(activeCustomers, customersBefore),
            storesTrendPercent: percentChange(activeStores, storesBefore),
            disputesTrendPercent: percentChange(casesInRange, casesInPrev),
            totalOrders,
            activeCustomers,
            activeStores,
            openDisputes,
            salesTrend,
            topStores,
            recentOrders: lastOrders.map((order) => ({
                id: order.id,
                orderNumber: order.orderNumber,
                status: order.status,
                createdAt: order.createdAt,
                totalAmount: order.totalAmount != null ? toNumber(order.totalAmount) : null,
                customer: order.customer,
                acceptedOffer: order.acceptedOffer
                    ? {
                        unitPrice: toNumber(order.acceptedOffer.unitPrice),
                        shippingCost: toNumber(order.acceptedOffer.shippingCost),
                        store: order.acceptedOffer.store,
                    }
                    : null,
                offers: order.offers.map((offer) => ({
                    id: offer.id,
                    status: offer.status,
                    unitPrice: toNumber(offer.unitPrice),
                    shippingCost: toNumber(offer.shippingCost),
                    store: offer.store,
                })),
                _count: order._count,
            })),
            statusDistribution: statusDist.map((s) => ({
                status: s.status,
                count: s._count.id,
            })),
            alerts,
        };
    }
}
