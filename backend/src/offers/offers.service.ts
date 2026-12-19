import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfferDto } from './dto/create-offer.dto';
import { StoresService } from '../stores/stores.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { ActorType, OrderStatus, ViolationTargetType } from '@prisma/client';
import { getVoluntaryWithdrawEnd, computeCanEditUntil } from './offer-governance.util';
import {
    blockedPartIdsAfterWithdrawals,
    denyReasonForCancel,
    denyReasonForCreate,
    denyReasonForEdit,
} from './offer-action-policy.util';
import { OfferBiddingRestrictionService } from './offer-bidding-restriction.service';
import { LogisticsConfigService } from '../common/logistics-config.service';
import { offerShippingInputsChanged } from './offer-shipping-update.util';
import { ViolationsService } from '../violations/violations.service';
import { canSubmitOffers, denyReasonForOfferGate } from '../stores/store-activation.policy';
import {
    SHIPPING_REVIEW,
    SHIPPING_REVIEW_EXPIRED_WITHDRAWAL,
    CUSTOMER_VISIBLE_SHIPPING_REVIEW,
    computeShippingReviewStatus,
} from './shipping-review.util';
import { ShippingReviewService } from './shipping-review.service';

@Injectable()
export class OffersService {
    private readonly logger = new Logger(OffersService.name);

    constructor(
        private prisma: PrismaService,
        private storesService: StoresService,
        private notificationsService: NotificationsService,
        private auditLogs: AuditLogsService,
        private biddingRestriction: OfferBiddingRestrictionService,
        private logisticsConfig: LogisticsConfigService,
        private violationsService: ViolationsService,
        private shippingReview: ShippingReviewService,
    ) { }

    async create(userId: string, createOfferDto: CreateOfferDto) {
        // 1. Get Vendor's Store
        const store = await this.storesService.findMyStore(userId);
        if (!store) {
            throw new NotFoundException('You need a Store to submit offers.');
        }

        // Activation / Stripe readiness gate (server-side source of truth)
        if (!canSubmitOffers(store)) {
            throw new ForbiddenException(denyReasonForOfferGate(store));
        }

        // --- 2026 Governance Enforcement: Offer Limit + bidding restriction ---
        const storeCheck = await this.biddingRestriction.ensureMonthBucket(store.id);
        this.biddingRestriction.assertNotRestricted(storeCheck);

        const dailyCheck = await this.prisma.store.findUnique({
            where: { id: store.id },
            select: { offerLimit: true, dailyOfferCount: true }
        });

        if (dailyCheck && dailyCheck.offerLimit !== -1 && dailyCheck.dailyOfferCount >= dailyCheck.offerLimit) {
            throw new ForbiddenException(`You have reached your daily limit of ${dailyCheck.offerLimit} offers. Please try again tomorrow.`);
        }
        // ------------------------------------------------

        // 1.5 GUARD: Extreme Validation Check
        const orderInfo = await this.prisma.order.findUnique({
            where: { id: createOfferDto.orderId },
            select: {
                id: true,
                status: true,
                createdAt: true,
                customerId: true,
                orderNumber: true,
                offersStopAt: true,
                revealOffersAt: true,
                destinationCountry: true,
            },
        });

        if (!orderInfo) {
            throw new NotFoundException('Order not found');
        }

        if (orderInfo.status !== OrderStatus.COLLECTING_OFFERS && orderInfo.status !== OrderStatus.AWAITING_OFFERS) {
            throw new BadRequestException(`Bidding is closed. Order status is ${orderInfo.status}.`);
        }
        
        const now = new Date();
        const createDeny = denyReasonForCreate({
            now,
            order: {
                status: orderInfo.status,
                createdAt: orderInfo.createdAt,
                revealOffersAt: orderInfo.revealOffersAt,
                offersStopAt: orderInfo.offersStopAt,
            },
        });
        if (createDeny === 'BIDDING_STOPPED') {
            throw new BadRequestException(
                'Bidding has closed for this order (1 hour before offer reveal). Submission is no longer allowed.',
            );
        }
        if (createDeny === 'ORDER_STATUS_CLOSED') {
            throw new BadRequestException(`Bidding is closed. Order status is ${orderInfo.status}.`);
        }

        // Cancel/delete records a violation but does NOT lock the part — merchant may re-bid
        // until offersStopAt (final hour before reveal).

        // 2. Validate max 10 offers per part (if part-level offer) — active only
        if (createOfferDto.orderPartId) {
            try {
                const existingPartOffers = await this.prisma.offer.count({
                    where: {
                        orderPartId: createOfferDto.orderPartId,
                        isWithdrawn: false,
                        status: { notIn: ['withdrawn', 'rejected'] },
                    }
                });
                if (existingPartOffers >= 10) {
                    throw new BadRequestException('Maximum 10 offers per part reached.');
                }
            } catch (e) {
                if (e instanceof BadRequestException) throw e;
                // If order_part_id column doesn't exist yet, skip validation
                console.warn('orderPartId validation skipped (column may not exist yet):', e?.message || e);
            }
        }

        // 2.5 Generate unique offerNumber
        let offerNumber = '';
        let isOfferUnique = false;
        while (!isOfferUnique) {
            offerNumber = 'OFR-' + String(Math.floor(10000000 + Math.random() * 90000000));
            const existing = await this.prisma.offer.findUnique({ where: { offerNumber } });
            if (!existing) isOfferUnique = true;
        }

        // 3. Build offer data (conditionally include orderPartId)
        const logistics = await this.logisticsConfig.getConfig(orderInfo.destinationCountry);
        this.logisticsConfig.assertEngineCylindersPriced({
            partType: createOfferDto.partType,
            cylinders: createOfferDto.cylinders,
            config: logistics,
        });
        const computedShipping = this.logisticsConfig.computeShippingCost({
            partType: createOfferDto.partType,
            weightKg: createOfferDto.weightKg,
            cylinders: createOfferDto.cylinders,
            config: logistics,
        });
        const clientShipping = Number(createOfferDto.shippingCost ?? 0);
        if (
            createOfferDto.shippingCost !== undefined &&
            Math.abs(clientShipping - computedShipping) > 0.01
        ) {
            throw new BadRequestException(
                `Invalid shipping cost. Expected ${computedShipping} based on logistics settings.`,
            );
        }

        const offerData: any = {
            offerNumber,
            orderId: createOfferDto.orderId,
            storeId: store.id,
            unitPrice: createOfferDto.unitPrice,
            weightKg: createOfferDto.weightKg,
            hasWarranty: createOfferDto.hasWarranty,
            warrantyDuration: createOfferDto.warrantyDuration,
            deliveryDays: createOfferDto.deliveryDays,
            condition: createOfferDto.condition,
            partType: createOfferDto.partType,
            notes: createOfferDto.notes,
            offerImage: createOfferDto.offerImage,
            cylinders: createOfferDto.cylinders,
            shippingCost: computedShipping,
            canEditUntil: computeCanEditUntil(now, orderInfo.offersStopAt),
        };

        // Only include orderPartId if provided (avoids DB error if column doesn't exist yet)
        if (createOfferDto.orderPartId) {
            offerData.orderPartId = createOfferDto.orderPartId;
        }

        // Shipping-class mismatch → hold the offer for an admin decision (hidden from customer)
        let shippingReviewPart: { name: string | null; shippingClass: string | null } | null = null;
        let shippingReviewStatus: 'NONE' | 'PENDING' = SHIPPING_REVIEW.NONE;
        if (createOfferDto.orderPartId) {
            shippingReviewPart = await this.prisma.orderPart.findFirst({
                where: { id: createOfferDto.orderPartId, orderId: createOfferDto.orderId },
                select: { name: true, shippingClass: true },
            });
            // A part from another order would silently skip the shipping review.
            if (!shippingReviewPart) {
                throw new BadRequestException('Selected part does not belong to this order.');
            }
        }
        if (shippingReviewPart && createOfferDto.partType) {
            shippingReviewStatus = computeShippingReviewStatus(
                shippingReviewPart?.shippingClass,
                String(createOfferDto.partType),
            );
        }
        offerData.shippingReviewStatus = shippingReviewStatus;

        // 4. Create Offer & Update Daily Count
        let offer;
        try {
            offer = await this.prisma.$transaction(async (tx) => {
                // Increment daily count and total governance count
                await tx.store.update({
                    where: { id: store.id },
                    data: { 
                        dailyOfferCount: { increment: 1 },
                        totalOffersSent: { increment: 1 }
                    }
                });

                return await tx.offer.create({
                    data: offerData,
                    include: {
                        store: { select: { name: true, storeCode: true } },
                    }
                });
            });
        } catch (prismaError: any) {
            // If orderPartId column doesn't exist, retry without it
            if (prismaError?.code === 'P2009' || prismaError?.message?.includes('order_part_id')) {
                delete offerData.orderPartId;
                offer = await this.prisma.$transaction(async (tx) => {
                    await tx.store.update({
                        where: { id: store.id },
                        data: { 
                            dailyOfferCount: { increment: 1 },
                            totalOffersSent: { increment: 1 }
                        }
                    });
                    return await tx.offer.create({
                        data: offerData,
                        include: {
                            store: { select: { name: true, storeCode: true } },
                        }
                    });
                });
            } else {
                throw prismaError;
            }
        }
        
        // 5. Audit Log (2026 Observability)
        await this.auditLogs.logAction({
            orderId: createOfferDto.orderId,
            action: 'CREATE_OFFER',
            entity: 'Offer',
            actorType: ActorType.VENDOR,
            actorId: userId,
            actorName: store.name,
            newState: 'pending',
            metadata: { 
                offerId: offer.id, 
                offerNumber: offer.offerNumber, 
                unitPrice: offer.unitPrice,
                shippingCost: offer.shippingCost
            }
        });

        // 6. Update Order Status to AWAITING_OFFERS (if not already)
        // Actually, status logic might be handled by OrdersService, but here we just ensure flow.

        // 6. Notify Customer (SUPPRESSED FOR 2026)
        if (orderInfo && orderInfo.customerId) {
            // Suppressed for 2026 Blind Auction
            console.log('Customer notification suppressed for Blind Auction phase');

            // 7. Notify Admin about New Offer (Marketplace Oversight)
            this.notificationsService.notifyAdmins({
                titleAr: 'عرض سعر جديد في المنصة',
                titleEn: 'New Marketplace Offer',
                messageAr: `قام متجر "${store.name}" بتقديم عرض للطلب #${orderInfo.orderNumber}`,
                messageEn: `Store "${store.name}" submitted an offer for order #${orderInfo.orderNumber}`,
                type: 'OFFER',
                link: `/admin/orders/${orderInfo.id}`,
                metadata: { orderId: orderInfo.id, offerId: offer.id }
            }).catch(() => {});

            // Shipping-class mismatch vs customer declaration → urgent admin decision
            if (shippingReviewStatus === SHIPPING_REVIEW.PENDING && createOfferDto.orderPartId) {
                void this.shippingReview.notifyShippingClassMismatch({
                    orderId: orderInfo.id,
                    orderNumber: orderInfo.orderNumber,
                    offerId: offer.id,
                    storeName: store.name,
                    orderPartId: createOfferDto.orderPartId,
                    partName: shippingReviewPart?.name ?? null,
                    customerShippingClass: String(shippingReviewPart?.shippingClass ?? ''),
                    merchantPartType: String(createOfferDto.partType),
                });
            }

            // 8. Notify Merchant about edit/cancel window (Governance Info)
            this.notificationsService.create({
                recipientId: userId,
                recipientRole: 'VENDOR',
                titleAr: 'تم إرسال عرضك بنجاح ✅',
                titleEn: 'Offer Submitted Successfully ✅',
                messageAr: 'يمكنك تعديل أو إلغاء عرضك حتى ساعة قبل كشف العروض للعميل. إلغاء العرض يسجّل مخالفة ويُحسب ضمن الحد الشهري، ويمكنك تقديم عرض جديد على نفس القطعة قبل الساعة الأخيرة.',
                messageEn: 'You can edit or cancel your offer until 1 hour before offers are revealed. Cancelling records a violation and counts toward the monthly limit; you may submit a new offer on the same part before the final hour.',
                type: 'system_alert',
                link: `/dashboard/merchant/orders/${orderInfo.id}`
            }).catch(() => {});
        }

        return offer;
    }

    async findByOrder(orderId: string, role?: string) {
        if (role === 'CUSTOMER') {
            // Blind auction: same visibility rule as OrdersService.findOneWithContext
            const order = await this.prisma.order.findUnique({
                where: { id: orderId },
                select: { status: true, revealOffersAt: true },
            });
            if (
                !order ||
                (order.status !== OrderStatus.AWAITING_SELECTION &&
                    order.revealOffersAt &&
                    order.revealOffersAt > new Date())
            ) {
                return [];
            }
        }
        const customerOnly =
            role === 'CUSTOMER'
                ? { isWithdrawn: false, status: { notIn: ['rejected', 'withdrawn'] }, ...CUSTOMER_VISIBLE_SHIPPING_REVIEW }
                : {};
        return this.prisma.offer.findMany({
            where: { orderId, ...customerOnly },
            include: {
                store: {
                    select: {
                        id: true,
                        name: true,
                        storeCode: true,
                        rating: true,
                        createdAt: true,
                        _count: { select: { orders: true, reviews: true } }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
    }

    /**
     * Returns only the current merchant's offers for a specific order.
     */
    async findMyOffersByOrder(userId: string, orderId: string) {
        const store = await this.storesService.findMyStore(userId);
        if (!store) {
            return { activeOffers: [], isBlockedFromOrder: false, blockedPartIds: [] as string[] };
        }

        const [activeOffers, withdrawnRows, restrictedOffers] = await Promise.all([
            this.prisma.offer.findMany({
                where: {
                    orderId,
                    storeId: store.id,
                    isWithdrawn: false,
                },
                include: {
                    store: { select: { id: true, name: true, storeCode: true } },
                },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.offer.findMany({
                where: {
                    orderId,
                    storeId: store.id,
                    isWithdrawn: true,
                },
                select: { orderPartId: true, withdrawalType: true },
            }),
            this.prisma.offer.findMany({
                where: {
                    orderId,
                    storeId: store.id,
                    shippingReviewStatus: SHIPPING_REVIEW.EXPIRED,
                },
                select: {
                    id: true,
                    orderPartId: true,
                    offerNumber: true,
                    partType: true,
                    shippingReviewResolvedAt: true,
                },
                orderBy: { createdAt: 'desc' },
            }),
        ]);

        // Admin-restricted (expired shipping review) offers are not merchant deletions.
        const allWithdrawn = withdrawnRows.filter(
            (w) => w.withdrawalType !== SHIPPING_REVIEW_EXPIRED_WITHDRAWAL,
        );

        // Cancel no longer locks parts for re-bidding (violation still recorded on cancel).
        const blockedPartIds = blockedPartIdsAfterWithdrawals(allWithdrawn);
        const legacyWholeOrderBlock = false;

        const partDeletionCounts: Record<string, number> = {};
        for (const w of allWithdrawn) {
            const key = w.orderPartId || '__order__';
            partDeletionCounts[key] = (partDeletionCounts[key] || 0) + 1;
        }

        return {
            activeOffers,
            restrictedOffers,
            isBlockedFromOrder: legacyWholeOrderBlock,
            blockedPartIds,
            partDeletionCounts,
        };
    }

    /**
     * Update an existing offer — only the offer owner can update.
     */
    async update(userId: string, offerId: string, updateDto: any) {
        const store = await this.storesService.findMyStore(userId);
        if (!store) {
            throw new NotFoundException('Store not found.');
        }

        // Find the offer and verify ownership
        const existing = await this.prisma.offer.findUnique({
            where: { id: offerId },
            select: {
                id: true,
                storeId: true,
                orderId: true,
                offerNumber: true,
                canEditUntil: true,
                isWithdrawn: true,
                partType: true,
                weightKg: true,
                cylinders: true,
                unitPrice: true,
                shippingCost: true,
                orderPartId: true,
                shippingReviewStatus: true,
                order: { select: { orderNumber: true, destinationCountry: true } },
                orderPart: { select: { name: true, shippingClass: true } },
            },
        });

        if (!existing) {
            throw new NotFoundException('Offer not found.');
        }

        // Verify order is still open for bidding
        const order = await this.prisma.order.findUnique({
            where: { id: existing.orderId },
            select: { status: true, createdAt: true, offersStopAt: true, revealOffersAt: true },
        });

        const editDeny = denyReasonForEdit({
            now: new Date(),
            offerStoreId: existing.storeId,
            actorStoreId: store.id,
            isWithdrawn: Boolean(existing.isWithdrawn),
            order: order
                ? {
                      status: order.status,
                      createdAt: order.createdAt,
                      revealOffersAt: order.revealOffersAt,
                      offersStopAt: order.offersStopAt,
                  }
                : null,
        });
        if (editDeny === 'NOT_OWNER') {
            throw new BadRequestException('You can only edit your own offers.');
        }
        if (editDeny === 'ALREADY_WITHDRAWN') {
            throw new BadRequestException('This offer has been withdrawn and cannot be edited.');
        }
        if (editDeny === 'ORDER_STATUS_CLOSED') {
            throw new BadRequestException('Cannot edit offer — bidding is closed.');
        }
        if (editDeny === 'BIDDING_STOPPED') {
            throw new BadRequestException(
                'Cannot edit offer — bidding closed 1 hour before offer reveal.',
            );
        }

        // Build update data — only include fields that were provided
        const data: any = {};
        if (updateDto.unitPrice !== undefined) data.unitPrice = updateDto.unitPrice;
        if (updateDto.weightKg !== undefined) data.weightKg = updateDto.weightKg;
        if (updateDto.hasWarranty !== undefined) data.hasWarranty = updateDto.hasWarranty;
        if (updateDto.warrantyDuration !== undefined) data.warrantyDuration = updateDto.warrantyDuration;
        if (updateDto.deliveryDays !== undefined) data.deliveryDays = updateDto.deliveryDays;
        if (updateDto.condition !== undefined) data.condition = updateDto.condition;
        if (updateDto.partType !== undefined) data.partType = updateDto.partType;
        if (updateDto.notes !== undefined) data.notes = updateDto.notes;
        if (updateDto.offerImage !== undefined) data.offerImage = updateDto.offerImage;
        if (updateDto.cylinders !== undefined) data.cylinders = updateDto.cylinders;

        // The offer form resends shipping fields on every edit. Reprice only when those values actually change,
        // so a note or price edit keeps the shipping cost stored when the offer was submitted.
        const shippingFieldsChanged = offerShippingInputsChanged(updateDto, existing);
        if (shippingFieldsChanged) {
            const logistics = await this.logisticsConfig.getConfig(existing.order?.destinationCountry);
            this.logisticsConfig.assertEngineCylindersPriced({
                partType: updateDto.partType ?? existing.partType,
                cylinders: updateDto.cylinders ?? existing.cylinders,
                config: logistics,
            });
            const computedShipping = this.logisticsConfig.computeShippingCost({
                partType: updateDto.partType ?? existing.partType,
                weightKg: updateDto.weightKg ?? existing.weightKg,
                cylinders: updateDto.cylinders ?? existing.cylinders,
                config: logistics,
            });
            if (updateDto.shippingCost !== undefined) {
                const clientShipping = Number(updateDto.shippingCost);
                if (Math.abs(clientShipping - computedShipping) > 0.01) {
                    throw new BadRequestException(
                        `Invalid shipping cost. Expected ${computedShipping} based on logistics settings.`,
                    );
                }
            }
            data.shippingCost = computedShipping;
        }
        data.updatedAt = new Date();

        // Re-evaluate shipping review when the merchant changes the shipping class.
        // A prior APPROVED decision applied to the old class, so it is reset.
        let shippingReviewBecamePending = false;
        if (
            updateDto.partType !== undefined &&
            String(updateDto.partType ?? '') !== String(existing.partType ?? '')
        ) {
            const nextReview = computeShippingReviewStatus(
                existing.orderPart?.shippingClass,
                updateDto.partType != null ? String(updateDto.partType) : null,
            );
            data.shippingReviewStatus = nextReview;
            data.shippingReviewResolvedAt = null;
            shippingReviewBecamePending = nextReview === SHIPPING_REVIEW.PENDING;
        }

        const updated = await this.prisma.$transaction(async (tx) => {
            // Historical edit counter (does NOT count toward monthly deletion limit)
            await tx.store.update({
                where: { id: store.id },
                data: { editCount: { increment: 1 } }
            });

            return await tx.offer.update({
                where: { id: offerId },
                data,
                include: {
                    store: { select: { id: true, name: true, ownerId: true } }
                }
            });
        });

        await this.auditLogs.logAction({
            orderId: existing.orderId,
            action: 'UPDATE_OFFER',
            entity: 'Offer',
            actorType: ActorType.VENDOR,
            actorId: userId,
            actorName: updated.store?.name || 'Vendor',
            previousState: JSON.stringify(existing),
            newState: JSON.stringify(updated),
            metadata: {
                offerId,
                offerNumber: existing.offerNumber,
                orderNumber: existing.order?.orderNumber,
                storeId: store.id,
                modificationKind: 'EDIT',
                changes: data,
                previousUnitPrice: Number(existing.unitPrice),
                previousShipping: Number(existing.shippingCost),
                newUnitPrice: Number(updated.unitPrice),
                newShipping: Number(updated.shippingCost),
            },
        });

        await this.notifyAdminsOfferModification({
            storeId: store.id,
            storeName: updated.store?.name || store.name,
            orderId: existing.orderId,
            orderNumber: existing.order?.orderNumber || existing.orderId,
            offerId,
            offerNumber: existing.offerNumber,
            kind: 'EDIT',
        });

        if (shippingReviewBecamePending && existing.orderPartId) {
            void this.shippingReview.notifyShippingClassMismatch({
                orderId: existing.orderId,
                orderNumber: existing.order?.orderNumber || existing.orderId,
                offerId,
                storeName: updated.store?.name || store.name,
                orderPartId: existing.orderPartId,
                partName: existing.orderPart?.name ?? null,
                customerShippingClass: String(existing.orderPart?.shippingClass ?? ''),
                merchantPartType: String(updateDto.partType),
            });
        }

        return updated;
    }

    /**
     * @deprecated Prefer cancelByVendor (DELETE). Kept as alias so old clients still work.
     */
    async voluntaryWithdraw(userId: string, offerId: string) {
        return this.cancelByVendor(userId, offerId);
    }

    /**
     * Violation withdrawal (legacy) — increments governance counters.
     * Merchants in the collection window must use cancelByVendor instead.
     */
    async withdraw(userId: string, offerId: string) {
        const store = await this.storesService.findMyStore(userId);
        if (!store) throw new NotFoundException('Store not found.');

        const existing = await this.prisma.offer.findUnique({
            where: { id: offerId },
            select: {
                id: true,
                storeId: true,
                orderId: true,
                isWithdrawn: true,
                canEditUntil: true,
                order: {
                    select: {
                        status: true,
                        revealOffersAt: true,
                        createdAt: true,
                        offersStopAt: true,
                    },
                },
            },
        });

        if (!existing) throw new NotFoundException('Offer not found.');
        if (existing.storeId !== store.id) throw new ForbiddenException('Not your offer.');
        if (existing.isWithdrawn) throw new BadRequestException('Already withdrawn.');

        const now = new Date();
        const order = existing.order;
        if (order) {
            const actionEnd = getVoluntaryWithdrawEnd({
                revealOffersAt: order.revealOffersAt,
                createdAt: order.createdAt,
                offersStopAt: order.offersStopAt,
            });
            if (
                now < actionEnd &&
                (order.status === OrderStatus.COLLECTING_OFFERS ||
                    order.status === OrderStatus.AWAITING_OFFERS)
            ) {
                throw new BadRequestException(
                    'Use cancel & delete (DELETE /offers/:id) during the collection window. Violation withdrawal is disabled for merchants.',
                );
            }
            if (now >= actionEnd) {
                throw new BadRequestException('Withdrawal is no longer allowed for this offer.');
            }
        }

        const result = await this.prisma.$transaction(async (tx) => {
            await tx.store.update({
                where: { id: store.id },
                data: { withdrawalCount: { increment: 1 } },
            });

            return await tx.offer.update({
                where: { id: offerId },
                data: {
                    status: 'withdrawn',
                    isWithdrawn: true,
                    withdrawalType: 'violation',
                    updatedAt: new Date(),
                },
                include: { store: { select: { id: true, name: true, ownerId: true } } },
            });
        });

        const orderRow = existing.order
            ? await this.prisma.order.findUnique({
                  where: { id: existing.orderId },
                  select: { orderNumber: true },
              })
            : null;
        const offerNum = await this.prisma.offer.findUnique({
            where: { id: offerId },
            select: { offerNumber: true },
        });

        await this.auditLogs.logAction({
            orderId: existing.orderId,
            action: 'WITHDRAW_OFFER',
            entity: 'Offer',
            actorType: ActorType.VENDOR,
            actorId: userId,
            actorName: result.store?.name || 'Vendor',
            newState: 'withdrawn',
            metadata: {
                offerId,
                offerNumber: offerNum?.offerNumber,
                orderNumber: orderRow?.orderNumber,
                storeId: store.id,
                modificationKind: 'VIOLATION_WITHDRAW',
            },
        });

        await this.notifyAdminsOfferModification({
            storeId: store.id,
            storeName: result.store?.name || store.name,
            orderId: existing.orderId,
            orderNumber: orderRow?.orderNumber || existing.orderId,
            offerId,
            offerNumber: offerNum?.offerNumber,
            kind: 'VIOLATION_WITHDRAW',
        });

        return result;
    }

    /**
     * Cancel & delete offer during collection window (until offersStopAt).
     * Issues VOLUNTARY_OFFER_WITHDRAW violation and counts toward monthly deletion quota.
     * Does NOT lock the part — merchant may re-bid until offersStopAt.
     */
    async cancelByVendor(userId: string, offerId: string) {
        const store = await this.storesService.findMyStore(userId);
        if (!store) {
            throw new NotFoundException('Store not found.');
        }

        const existing = await this.prisma.offer.findUnique({
            where: { id: offerId },
            select: {
                id: true,
                storeId: true,
                orderId: true,
                offerNumber: true,
                orderPartId: true,
                isWithdrawn: true,
                canEditUntil: true,
                order: {
                    select: {
                        id: true,
                        status: true,
                        customerId: true,
                        orderNumber: true,
                        offersStopAt: true,
                        revealOffersAt: true,
                        createdAt: true,
                    },
                },
            },
        });

        if (!existing) {
            throw new NotFoundException('Offer not found.');
        }

        const cancelDeny = denyReasonForCancel({
            now: new Date(),
            offerStoreId: existing.storeId,
            actorStoreId: store.id,
            isWithdrawn: Boolean(existing.isWithdrawn),
            order: existing.order
                ? {
                      status: existing.order.status,
                      createdAt: existing.order.createdAt,
                      revealOffersAt: existing.order.revealOffersAt,
                      offersStopAt: existing.order.offersStopAt,
                  }
                : null,
        });
        if (cancelDeny === 'NOT_OWNER') {
            throw new BadRequestException('You can only cancel your own offers.');
        }
        if (cancelDeny === 'ALREADY_WITHDRAWN') {
            throw new BadRequestException('This offer is already cancelled.');
        }
        if (cancelDeny === 'ORDER_STATUS_CLOSED') {
            throw new BadRequestException(
                'Cannot cancel offer — bidding is closed or order has progressed.',
            );
        }
        if (cancelDeny === 'BIDDING_STOPPED') {
            throw new BadRequestException(
                'Cannot cancel offer — bidding closed 1 hour before offer reveal.',
            );
        }

        const result = await this.prisma.$transaction(async (tx) => {
            await tx.store.update({
                where: { id: store.id },
                data: { withdrawalCount: { increment: 1 } },
            });
            return await tx.offer.update({
                where: { id: offerId },
                data: {
                    status: 'withdrawn',
                    isWithdrawn: true,
                    withdrawalType: 'cancelled',
                    updatedAt: new Date(),
                },
                include: { store: { select: { id: true, name: true, ownerId: true } } },
            });
        });

        await this.biddingRestriction.recordDeletion(store.id, {
            orderNumber: existing.order.orderNumber,
            kind: 'CANCEL',
        });

        const issuedViolation = await this.violationsService.autoIssue({
            code: 'VOLUNTARY_OFFER_WITHDRAW',
            targetUserId: userId,
            targetStoreId: store.id,
            targetType: ViolationTargetType.MERCHANT,
            orderId: existing.orderId,
            reason: `Offer cancelled and deleted by merchant. Offer #${existing.offerNumber || offerId} on order #${existing.order.orderNumber}.`,
            metadata: {
                offerId,
                offerNumber: existing.offerNumber,
                orderPartId: existing.orderPartId,
                withdrawalType: 'cancelled',
            },
            dedupSuffix: `offer:${offerId}`,
        });
        if (!issuedViolation) {
            this.logger.warn(
                `VOLUNTARY_OFFER_WITHDRAW autoIssue returned null for offer=${offerId} store=${store.id} — ensure violation type exists.`,
            );
        }

        await this.auditLogs.logAction({
            orderId: existing.orderId,
            action: 'CANCEL_OFFER_VENDOR',
            entity: 'Offer',
            actorType: ActorType.VENDOR,
            actorId: userId,
            actorName: result.store?.name || store.name,
            previousState: JSON.stringify({
                id: existing.id,
                offerNumber: existing.offerNumber,
                storeId: existing.storeId,
            }),
            newState: 'WITHDRAWN_CANCELLED',
            reason: 'Vendor cancelled and deleted their offer during the collection window',
            metadata: {
                offerId,
                offerNumber: existing.offerNumber,
                orderNumber: existing.order.orderNumber,
                storeId: store.id,
                orderPartId: existing.orderPartId,
                modificationKind: 'CANCEL',
                withdrawalType: 'cancelled',
                violationId: issuedViolation?.id ?? null,
                violationCode: 'VOLUNTARY_OFFER_WITHDRAW',
            },
        });

        await this.notifyAdminsOfferModification({
            storeId: store.id,
            storeName: result.store?.name || store.name,
            orderId: existing.orderId,
            orderNumber: existing.order.orderNumber,
            offerId,
            offerNumber: existing.offerNumber,
            kind: 'CANCEL',
        });

        this.notificationsService
            .create({
                recipientId: userId,
                recipientRole: 'VENDOR',
                titleAr: 'تم إلغاء وحذف العرض وتسجيل مخالفة',
                titleEn: 'Offer Cancelled — Violation Recorded',
                messageAr: `تم إلغاء وحذف عرضك على الطلب #${existing.order.orderNumber}. تم تسجيل مخالفة على المتجر. يمكنك تقديم عرض جديد على نفس القطعة طالما لم تبدأ الساعة الأخيرة قبل كشف العروض.`,
                messageEn: `Your offer on request #${existing.order.orderNumber} was cancelled and deleted. A store violation was recorded. You may submit a new offer on the same part until the final hour before reveal.`,
                type: 'system_alert',
                link: `/dashboard/merchant/orders/${existing.orderId}`,
            })
            .catch(() => {});

        // Notify Customer (Suppressed for 2026 Blind Auction)
        const isBlindAuction = ['COLLECTING_OFFERS', 'AWAITING_OFFERS'].includes(
            existing.order.status || '',
        );
        if (existing.order.customerId && !isBlindAuction) {
            this.notificationsService
                .create({
                    recipientId: existing.order.customerId,
                    recipientRole: 'CUSTOMER',
                    titleAr: 'تم سحب عرض سعر',
                    titleEn: 'Offer Retracted',
                    messageAr: `قام أحد المتاجر بسحب عرضه لطلبك رقم ${existing.order.orderNumber}`,
                    messageEn: `A store has retracted their offer for your order #${existing.order.orderNumber}`,
                    type: 'SYSTEM',
                    link: `/dashboard/orders/${existing.order.id}`,
                })
                .catch((e) => console.error('Failed to notify customer of offer retraction', e));
        }

        return result;
    }

    /**
     * Admin Update: Allows an administrator to update ANY offer regardless of ownership or order status.
     * Also sends a notification to the merchant.
     */
    async adminUpdate(adminId: string, offerId: string, updateDto: any) {
        const existing = await this.prisma.offer.findUnique({
            where: { id: offerId },
            include: {
                store: { select: { id: true, name: true, ownerId: true } },
                order: { select: { id: true, orderNumber: true, customerId: true } }
            }
        });

        if (!existing) {
            throw new NotFoundException('Offer not found.');
        }

        // Cast after null-guard — the include clause already fetched store + order
        const offer = existing as any;

        // Build data
        const data: any = { ...updateDto, updatedAt: new Date() };

        const updated = await this.prisma.offer.update({
            where: { id: offerId },
            data,
            include: {
                store: { select: { name: true } }
            }
        });

        // Audit Log (2026 Admin Oversight)
        await this.auditLogs.logAction({
            orderId: offer.order?.id || offer.orderId,
            action: 'ADMIN_UPDATE_OFFER',
            entity: 'Offer',
            actorType: ActorType.ADMIN,
            actorId: adminId,
            actorName: 'Administrator',
            previousState: JSON.stringify(existing),
            newState: JSON.stringify(updated),
            metadata: { offerId, changes: data }
        });

        // Notify Merchant
        if (offer.store?.ownerId) {
            await this.notificationsService.create({
                recipientId: offer.store.ownerId,
                recipientRole: 'VENDOR',
                titleAr: 'تعديل إداري على عرضك',
                titleEn: 'Admin Update on Your Offer',
                messageAr: `قام المسؤول بتعديل تفاصيل عرضك رقم ${offer.offerNumber} للطلب #${offer.order?.orderNumber}`,
                messageEn: `An administrator updated your offer #${offer.offerNumber} for order #${offer.order?.orderNumber}`,
                type: 'OFFER',
                link: `/dashboard/merchant/orders/${offer.order?.id}`
            }).catch(e => console.error('Failed to notify merchant of admin update', e));
        }

        return updated;
    }

    /**
     * Admin Delete: Allows an administrator to delete ANY offer.
     * Sends notifications to both merchant and customer.
     */
    async adminDelete(adminId: string, offerId: string) {
        const existing = await this.prisma.offer.findUnique({
            where: { id: offerId },
            include: {
                store: { select: { id: true, name: true, ownerId: true } },
                order: { select: { id: true, orderNumber: true, customerId: true } }
            }
        });

        if (!existing) {
            throw new NotFoundException('Offer not found.');
        }

        // Cast after null-guard — the include clause already fetched store + order
        const offer = existing as any;

        // Audit Log (2026 Admin Intervention)
        await this.auditLogs.logAction({
            orderId: offer.order?.id || offer.orderId,
            action: 'ADMIN_DELETE_OFFER',
            entity: 'Offer',
            actorType: ActorType.ADMIN,
            actorId: adminId,
            actorName: 'Administrator',
            previousState: JSON.stringify(existing),
            newState: 'DELETED',
            reason: 'Administrative removal of offer'
        });

        await this.prisma.offer.delete({ where: { id: offerId } });

        // Notify Merchant
        if (offer.store?.ownerId) {
            await this.notificationsService.create({
                recipientId: offer.store.ownerId,
                recipientRole: 'VENDOR',
                titleAr: 'تم حذف عرضك من قبل الإدارة',
                titleEn: 'Offer Deleted by Admin',
                messageAr: `قام المسؤول بحذف عرضك رقم ${offer.offerNumber} للطلب #${offer.order?.orderNumber}`,
                messageEn: `An administrator deleted your offer #${offer.offerNumber} for order #${offer.order?.orderNumber}`,
                type: 'OFFER',
                link: `/dashboard/merchant/orders`
            }).catch(e => console.error('Failed to notify merchant of admin delete', e));
        }

        // Notify Customer
        if (offer.order?.customerId) {
            await this.notificationsService.create({
                recipientId: offer.order.customerId,
                recipientRole: 'CUSTOMER',
                titleAr: 'تحديث بخصوص عرض ملغي',
                titleEn: 'Update Regarding a Cancelled Offer',
                messageAr: `تمت إزالة أحد العروض المقدمة لطلبك رقم ${offer.order.orderNumber} من قبل الإدارة لمخالفته المعايير.`,
                messageEn: `One of the offers for your order #${offer.order.orderNumber} was removed by administration for non-compliance.`,
                type: 'SYSTEM',
                link: `/dashboard/orders/${offer.order.id}`
            }).catch(e => console.error('Failed to notify customer of admin delete', e));
        }
        return { message: 'Offer deleted successfully by admin' };
    }

    /** Notify admins on every offer edit/cancel/withdraw with monthly deletion stats. */
    private async notifyAdminsOfferModification(params: {
        storeId: string;
        storeName: string;
        orderId: string;
        orderNumber: string;
        offerId?: string | null;
        offerNumber?: string | null;
        kind: 'EDIT' | 'CANCEL' | 'VOLUNTARY_WITHDRAW' | 'VIOLATION_WITHDRAW';
    }) {
        try {
            const stats = await this.biddingRestriction.ensureMonthBucket(params.storeId);
            const kindAr: Record<typeof params.kind, string> = {
                EDIT: 'تعديل عرض',
                CANCEL: 'إلغاء وحذف عرض',
                VOLUNTARY_WITHDRAW: 'إلغاء وحذف عرض',
                VIOLATION_WITHDRAW: 'سحب عرض (حوكمة)',
            };
            const kindEn: Record<typeof params.kind, string> = {
                EDIT: 'Offer edited',
                CANCEL: 'Offer cancelled & deleted',
                VOLUNTARY_WITHDRAW: 'Offer cancelled & deleted',
                VIOLATION_WITHDRAW: 'Offer withdrawn (governance)',
            };

            const offerRef = params.offerNumber ? ` · عرض ${params.offerNumber}` : '';
            const monthly = stats.monthlyOfferDeletionCount ?? 0;

            await this.notificationsService.notifyAdmins({
                titleAr: `حوكمة عروض — ${params.storeName}`,
                titleEn: `Offer governance — ${params.storeName}`,
                messageAr: `${kindAr[params.kind]} على الطلب #${params.orderNumber}${offerRef}. حذف/انسحاب هذا الشهر: ${monthly}/50.`,
                messageEn: `${kindEn[params.kind]} on order #${params.orderNumber}${params.offerNumber ? ` (offer ${params.offerNumber})` : ''}. Monthly deletions/withdrawals: ${monthly}/50.`,
                type: 'GOVERNANCE_ALERT',
                link: `/admin/stores/${params.storeId}?tab=offers${params.offerId ? `&highlight=${params.offerId}` : ''}`,
                metadata: {
                    storeId: params.storeId,
                    storeName: params.storeName,
                    orderId: params.orderId,
                    orderNumber: params.orderNumber,
                    offerId: params.offerId || null,
                    offerNumber: params.offerNumber || null,
                    kind: params.kind,
                    tab: 'offers',
                    highlightId: params.offerId || params.orderId,
                    monthlyOfferDeletionCount: monthly,
                    monthlyOfferDeletionMonth: stats.monthlyOfferDeletionMonth,
                    offerBiddingRestrictedUntil: stats.offerBiddingRestrictedUntil,
                    occurredAt: new Date().toISOString(),
                },
            });
        } catch (e) {
            console.error('notifyAdminsOfferModification failed', e);
        }
    }
}

