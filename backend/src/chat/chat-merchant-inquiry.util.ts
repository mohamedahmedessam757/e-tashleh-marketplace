/**
 * Pure gates for merchant order-chat inquiry.
 * Keep marketplace visibility aligned with OrdersService.findAll vendor discovery.
 */

import { denyReasonForCreate } from '../offers/offer-action-policy.util';
import { isOfferPhaseOrderStatus } from './chat-offer-expiry.util';

export type MerchantInquiryDenyReason =
    | 'STORE_CANNOT_OFFER'
    | 'BIDDING_RESTRICTED'
    | 'ORDER_NOT_VISIBLE'
    | 'BIDDING_CLOSED'
    | 'PART_REQUIRED'
    | 'PART_NOT_ON_ORDER'
    | 'PART_SCOPE_MISMATCH'
    | null;

export interface MarketplaceVisibilityOrder {
    status: string;
    orderNumber: string;
    vehicleMake: string;
    vehicleModel: string;
    offersStopAt?: Date | string | null;
    revealOffersAt?: Date | string | null;
}

export interface MarketplaceVisibilityStore {
    selectedMakes?: string[] | null;
    selectedModels?: string[] | null;
    visibilityRestricted?: boolean | null;
    visibilityRate?: number | null;
}

export interface OfferPhaseExpiryOrder {
    status: string;
    acceptedOfferId?: string | null;
    createdAt: Date | string;
    selectionDeadlineAt?: Date | string | null;
}

function asDate(value: Date | string | null | undefined): Date | null {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function equalsIgnoreCase(left: string, right: string): boolean {
    return left.trim().toLowerCase() === right.trim().toLowerCase();
}

/** Same discovery window merchants use to see an order before offering. */
export function isOrderVisibleInMerchantMarketplace(
    order: MarketplaceVisibilityOrder,
    store: MarketplaceVisibilityStore,
    now: Date = new Date(),
): boolean {
    const status = String(order.status || '');
    if (status !== 'AWAITING_OFFERS' && status !== 'COLLECTING_OFFERS') return false;

    const offersStopAt = asDate(order.offersStopAt);
    if (offersStopAt) {
        if (!(offersStopAt.getTime() > now.getTime())) return false;
    } else {
        const revealOffersAt = asDate(order.revealOffersAt);
        if (revealOffersAt && !(revealOffersAt.getTime() > now.getTime())) return false;
    }

    const makes = store.selectedMakes ?? [];
    if (makes.length > 0 && !makes.some((make) => equalsIgnoreCase(make, order.vehicleMake || ''))) {
        return false;
    }

    const models = store.selectedModels ?? [];
    if (models.length > 0 && !models.some((model) => equalsIgnoreCase(model, order.vehicleModel || ''))) {
        return false;
    }

    if (store.visibilityRestricted && (store.visibilityRate ?? 100) < 100) {
        const rate = Math.max(0, Math.floor(store.visibilityRate ?? 0));
        const suffix = String(order.orderNumber || '').slice(-2);
        let allowed = false;
        for (let i = 0; i < rate; i++) {
            if (suffix === i.toString().padStart(2, '0')) {
                allowed = true;
                break;
            }
        }
        if (!allowed) return false;
    }

    return true;
}

/**
 * Chat scope must match the offer scope:
 * orders with parts use that part id; legacy orders without parts stay order-level.
 */
export function resolveMerchantInquiryPartId(
    partIds: string[],
    requestedPartId?: string | null,
): { partId: string | null; deny: MerchantInquiryDenyReason } {
    const requested = requestedPartId?.trim() || null;
    if (partIds.length === 0) {
        if (requested) return { partId: null, deny: 'PART_SCOPE_MISMATCH' };
        return { partId: null, deny: null };
    }
    if (!requested) return { partId: null, deny: 'PART_REQUIRED' };
    if (!partIds.includes(requested)) return { partId: null, deny: 'PART_NOT_ON_ORDER' };
    return { partId: requested, deny: null };
}

/** New inquiry (no prior chat and no offer) is allowed only while the merchant may still bid. */
export function denyReasonForNewMerchantInquiry(input: {
    canOffer: boolean;
    biddingRestrictedUntil?: Date | string | null;
    order: MarketplaceVisibilityOrder & {
        createdAt: Date | string;
    };
    store: MarketplaceVisibilityStore;
    now?: Date;
}): MerchantInquiryDenyReason {
    const now = input.now ?? new Date();
    if (!input.canOffer) return 'STORE_CANNOT_OFFER';

    const restrictedUntil = asDate(input.biddingRestrictedUntil);
    if (restrictedUntil && restrictedUntil.getTime() > now.getTime()) return 'BIDDING_RESTRICTED';

    const createdAt = asDate(input.order.createdAt) ?? now;
    const createDeny = denyReasonForCreate({
        now,
        order: {
            status: input.order.status,
            createdAt,
            revealOffersAt: asDate(input.order.revealOffersAt),
            offersStopAt: asDate(input.order.offersStopAt),
        },
    });
    if (createDeny) return 'BIDDING_CLOSED';

    if (!isOrderVisibleInMerchantMarketplace(input.order, input.store, now)) {
        return 'ORDER_NOT_VISIBLE';
    }
    return null;
}

/** Mirrors createOrGetChat offer-phase expiry. Post-acceptance fulfillment does not expire. */
export function isOfferPhaseChatExpired(
    order: OfferPhaseExpiryOrder,
    now: Date = new Date(),
): boolean {
    if (order.acceptedOfferId || !isOfferPhaseOrderStatus(order.status)) return false;

    const createdAt = asDate(order.createdAt);
    if (!createdAt) return false;
    const diffHours = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);

    if (order.status === 'AWAITING_SELECTION') {
        const deadline = asDate(order.selectionDeadlineAt);
        if (deadline) return now.getTime() > deadline.getTime();
        return diffHours > 48;
    }
    return diffHours > 24;
}

/**
 * After selection ends, a merchant who did not win this chat scope must not keep messaging.
 * During offer/selection the current multi-part timing stays open until payment selection completes.
 */
export function merchantLostOrderChatScope(input: {
    orderStatus: string;
    vendorId: string;
    orderPartId?: string | null;
    acceptedOfferStoreId?: string | null;
    acceptedPartStoreId?: string | null;
    acceptedStoreIds?: string[];
}): boolean {
    if (isOfferPhaseOrderStatus(input.orderStatus)) return false;

    // Part-scoped chats must be judged by that part's winner only.
    // A multi-part order can award different parts to different stores.
    if (input.orderPartId) {
        return Boolean(
            input.acceptedPartStoreId && input.acceptedPartStoreId !== input.vendorId,
        );
    }

    if (input.acceptedOfferStoreId && input.acceptedOfferStoreId !== input.vendorId) {
        return true;
    }

    const winners = input.acceptedStoreIds ?? [];
    return winners.length > 0 && !winners.includes(input.vendorId);
}
