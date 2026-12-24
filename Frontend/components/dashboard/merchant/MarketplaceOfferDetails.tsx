import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useOrderStore } from '../../../stores/useOrderStore';
import { getOfferModificationMetrics, getMonthlyOfferDeletionMetrics, isActiveMerchantOffer } from '../../../utils/merchantOffers';
import { shippingClassShortLabel } from '../../../utils/shippingClass';
import { shippingCountryLabel } from '../../../utils/shippingCountries';
import { useOrderById } from '../../../hooks/useOrderById';
import { useOrderRealtimeSync } from '../../../hooks/useOrderRealtimeSync';
import { useOrderChatStore } from '../../../stores/useOrderChatStore';
import { useNotificationStore } from '../../../stores/useNotificationStore';
import { isOrderChatClosedStatus } from '../../../utils/orderChatLock';
import { useEnforceExpiredOrderSla } from '../../../hooks/useEnforceExpiredOrderSla';
import { getDisplayOrderStatus } from '../../../utils/orderExpiryHelpers';
import { useVendorStore } from '../../../stores/useVendorStore';
import {
    ArrowLeft, ArrowRight, Clock, MapPin, Package, Settings, Monitor, ShieldCheck, FileText, CheckCircle2, ChevronDown, MessageCircle, AlertTriangle, Search, Car, Box, Calendar, Truck, User, DollarSign, Weight, Shield, Edit3, XCircle, Loader2, ExternalLink, Scale, RefreshCcw, ShieldAlert
} from 'lucide-react';
import { CountdownTimer } from '../OrderDetails';
import { PartCorrectionStatus } from '../shared/PartCorrectionStatus';
import { PartReturnWindowCard, buildPartReturnWindowOffer } from '../shared/PartReturnWindowCard';
import { PartAssemblyCartTimer } from '../shared/PartAssemblyCartTimer';
import { shouldShowWaybillTab } from '../../../utils/waybillTabVisibility';
import { OrderStatusCountdown } from '../../ui/OrderStatusCountdown';
import {
    PartPreparationAlert,
} from '../shared/PartPreparationAlert';
import { WarrantyProtectionCard } from '../../ui/WarrantyProtectionCard';
import { SubmitOfferModal } from './SubmitOfferModal';
import { GlassCard } from '../../ui/GlassCard';
import { Badge, StatusType } from '../../ui/Badge';
import { offersApi } from '../../../services/api/offers';
import { ordersApi } from '../../../services/api/orders';
import { shipmentsApi } from '../../../services/api/shipments.api';
import { StatusTimeline } from '../../ui/StatusTimeline';
import type { FulfillmentSummaryPartHint } from '../../ui/StatusTimeline';
import { VerificationPhaseBanner, shouldShowVerificationBanner } from '../../ui/VerificationPhaseBanner';
import {
    ReturnDisputePhaseBanner,
    shouldShowReturnDisputeBanner,
} from '../../ui/ReturnDisputePhaseBanner';
import { VerificationForm } from './VerificationForm';
import { OrderInvoicesPanel } from '../shared/OrderInvoicesPanel';
import { OrderWaybillsPanel } from '../shared/OrderWaybillsPanel';
import { ShipmentBatchCard } from '../shared/ShipmentBatchCard';
import { useShipmentsStore } from '../../../stores/useShipmentsStore';
import { ShipmentTracker } from '../shipments/ShipmentTracker';
import { useResolutionStore } from '../../../stores/useResolutionStore';
import { ShippingPaymentCard } from '../resolution/ShippingPaymentCard';
import { AdjudicationFeePaymentCard } from '../resolution/AdjudicationFeePaymentCard';
import {
    MerchantSettlementPaymentCard,
    isMerchantCombinedSettlementDue,
    isMerchantCombinedSettlementPaid,
} from '../resolution/MerchantSettlementPaymentCard';
import { useShippingPaymentReturn } from '../../../utils/useShippingPaymentReturn';
import {
    getFulfillmentRank,
    getMerchantFulfillmentDisplayLabel,
    getVerificationDocForOffer,
    isCorrectionFamilyOrderStatus,
    isMerchantFulfillmentLocked,
    isOfferDelayedPrepExpired,
    isOfferPaidForFulfillment,
    merchantCanMarkPrepared,
    merchantCanSubmitVerification,
    merchantCanRequestReadyForShipping,
    merchantOfferVerificationPending,
    merchantOfferAdminRejected,
    merchantOfferCorrectionExpiredPendingCancel,
    merchantOfferNeedsCorrection,
    isPostVerificationSuccessOrderStatus,
    normalizeOfferFulfillmentStatus,
    resolveMerchantTimelineFromOffers,
    resolveOrderTimelineStatus,
    computeShipmentDeliverySummary,
    pickPrimaryOutboundShipment,
    resolvePartShipment,
} from '../../../utils/offerFulfillmentHelpers';
import { getOfferGovernanceWindow, isBiddingStopped } from '../../../utils/offerGovernance';
import { getServerNowMs, syncServerClock } from '../../../utils/serverClock';
import { resolveMarketPartBadgeKind } from '../../../utils/marketPartBadge';
import { MerchantHandoverPendingBanner } from '../shared/MerchantHandoverPendingBanner';
import { CartShipmentBadge } from '../shared/CartShipmentBadge';
import { PartShipmentStatus } from '../shared/PartShipmentStatus';
import { PartialShippingProgressCard } from '../shared/PartialShippingProgressCard';
import { useOrderFulfillmentSummary } from '../../../hooks/useOrderFulfillmentSummary';
import {
    getMerchantHandoverStatusCopy,
    getMerchantPartLogisticsLabel,
    resolveMerchantHandoverPhase,
} from '../../../utils/merchantLogisticsStatus';
import { readDashboardDeepLink } from '../../../utils/widersDeepLink';
import { isOrderExpired as isOrderSlaExpired } from '../../../utils/dateUtils';

function toDisplayImageUrls(images?: (string | File)[]): string[] {
    return (images ?? []).filter((item): item is string => typeof item === 'string');
}

const MarketplaceDetailsSkeleton = ({ isAr }: { isAr: boolean }) => (
    <div className="space-y-6 animate-pulse">
        {/* Header Skeleton */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-white/5" />
                <div className="space-y-2">
                    <div className="h-8 w-64 bg-white/10 rounded-lg" />
                    <div className="h-4 w-48 bg-white/5 rounded-lg" />
                </div>
            </div>
            <div className="h-12 w-48 bg-white/5 rounded-xl border border-white/10" />
        </div>

        {/* Content Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
                <div className="h-64 bg-white/5 rounded-2xl border border-white/10" />
                <div className="h-48 bg-white/5 rounded-2xl border border-white/10" />
            </div>
            <div className="space-y-6">
                <div className="h-64 bg-white/5 rounded-2xl border border-white/10" />
                <div className="h-32 bg-white/5 rounded-2xl border border-white/10" />
            </div>
        </div>

        {/* Parts Skeleton */}
        <div className="space-y-4">
            <div className="h-8 w-40 bg-white/10 rounded-lg" />
            {[1, 2].map(i => (
                <div key={i} className="h-48 bg-white/5 rounded-2xl border border-white/10" />
            ))}
        </div>
    </div>
);

interface MarketplaceOfferDetailsProps {
    orderId: string;
    onBack: () => void;
    onNavigate?: (path: string, id?: any) => void;
}

export const MarketplaceOfferDetails: React.FC<MarketplaceOfferDetailsProps> = ({ orderId, onBack, onNavigate }) => {
    const { t, language } = useLanguage();
    // Confirm Stripe settlement return (?settlementPayment=) and refresh cases
    useShippingPaymentReturn(true, 'merchant');
    const { addOfferToOrder, patchOrderFromRealtime, fetchOrder, markOfferWithdrawnInOrder } =
        useOrderStore();
    const order = useOrderById(orderId);
    useEnforceExpiredOrderSla(order);
    const displayStatus = order ? getDisplayOrderStatus(order) : '';
    const fulfillmentSummary = useOrderFulfillmentSummary(orderId, order);

    const partResolutionByOfferId = useMemo(() => {
        const map = new Map<string, FulfillmentSummaryPartHint>();
        fulfillmentSummary?.parts?.forEach((p) => map.set(p.offerId, p));
        return map;
    }, [fulfillmentSummary]);
    const shipmentDeliverySummary = useMemo(
        () => computeShipmentDeliverySummary(order?.shipments, order?.status),
        [order?.shipments, order?.status],
    );
    const { storeId, performance, fetchDashboardStats } = useVendorStore();
    const { shipments, fetchShipments } = useShipmentsStore();
    const { cases, fetchCases } = useResolutionStore();
    const isAr = language === 'ar';
    const ArrowIcon = isAr ? ArrowRight : ArrowLeft;

    // Translation helpers matching OfferCard - Correct path for 2026 Merchant Dashboard
    const offersT = (t.dashboard as any)?.merchant?.offerModal;
    const exploreOfferT = (t.dashboard as any)?.merchant?.exploreOffer;

    const getConditionText = (val: string) => {
        if (!val) return '';
        const lowerVal = val.toLowerCase().trim();
        return offersT?.conditions?.[lowerVal] || offersT?.conditions?.[val.trim()] || val;
    };

    const getWarrantyText = (val: string | boolean) => {
        if (val === undefined || val === null || val === 'No' || val === false) return isAr ? 'بدون ضمان' : 'No Warranty';
        const strictVal = typeof val === 'boolean' ? (val ? 'yes' : 'no') : val.toLowerCase().trim().replace(/\s/g, '');
        
        // Priority: Translation File -> Hardcoded fallback -> Raw Value
        const duration = (offersT?.warranties?.[strictVal]) || 
               (strictVal === '15days' ? (isAr ? '15 يوم' : '15 Days') :
                strictVal === '1month' ? (isAr ? 'شهر واحد' : '1 Month') :
                strictVal === '3months' ? (isAr ? '3 أشهر' : '3 Months') :
                strictVal === '12months' ? (isAr ? '12 شهر' : '12 Months') : 
                val.toString());
        
        return duration;
    };

    const getDeliveryText = (val: string) => {
        if (!val) return '';
        const key = val.trim();
        if (offersT?.delivery?.[key]) return offersT?.delivery?.[key];
        if (key.match(/^d\d+_\d+$/)) {
            const [min, max] = key.substring(1).split('_');
            return isAr ? `من ${min} إلى ${max} أيام` : `${min}-${max} Days`;
        }
        return key;
    };

    const [isLoading, setIsLoading] = useState(true);
    const [showVerificationForm, setShowVerificationForm] = useState(false);
    const [activeImageIndex, setActiveImageIndex] = useState(0);

    // Lightbox State
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    const [lightboxImages, setLightboxImages] = useState<string[]>([]);
    const [lightboxIndex, setLightboxIndex] = useState(0);

    // Bidding State
    const [isBidding, setIsBidding] = useState(false);
    const [biddingPart, setBiddingPart] = useState<any | null>(null);

    // Real offers from API (persistent across page reloads)
    const [myOffers, setMyOffers] = useState<any[]>([]);
    const [isBlockedFromOrder, setIsBlockedFromOrder] = useState(false);
    const [blockedPartIds, setBlockedPartIds] = useState<string[]>([]);
    const [partDeletionCounts, setPartDeletionCounts] = useState<Record<string, number>>({});
    const [editOfferId, setEditOfferId] = useState<string | null>(null);

    // Offer Lock/Cancel States
    const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);
    const [offerToCancel, setOfferToCancel] = useState<any | null>(null);
    const [isEditConfirmDialogOpen, setIsEditConfirmDialogOpen] = useState(false);
    const [offerPendingEdit, setOfferPendingEdit] = useState<any | null>(null);
    // Tab State
    const deepLink = useMemo(() => readDashboardDeepLink(), []);
    const [activeTab, setActiveTab] = useState<'overview' | 'invoices' | 'waybills'>(
        deepLink.tab ?? 'overview',
    );

    // Preparation States
    const [isPrepareDialogOpen, setIsPrepareDialogOpen] = useState(false);
    const [isPreparing, setIsPreparing] = useState(false);
    // Snapshot taken when the dialog opens so realtime refetches can never swap the part shown.
    const [prepareTarget, setPrepareTarget] = useState<{ id: string; name: string } | null>(null);
    const [verificationOfferId, setVerificationOfferId] = useState<string | null>(null);
    // Offers auto-withdrawn because the admin did not resolve a shipping-type mismatch in time
    const [restrictedOffers, setRestrictedOffers] = useState<
        Array<{ id: string; orderPartId: string | null; offerNumber: string }>
    >([]);

    // Shipping Request State
    const [isRequestingShipping, setIsRequestingShipping] = useState(false);
    const [govTick, setGovTick] = useState(0);

    
    // Fetch stats on mount to ensure governance metrics are fresh
    useEffect(() => {
        fetchDashboardStats();
    }, [fetchDashboardStats]);

    // Keep governance lock/unlock aligned with server wall clock
    useEffect(() => {
        void syncServerClock(true);
        const id = window.setInterval(() => {
            void syncServerClock(false);
            setGovTick((n) => n + 1);
        }, 1000);
        return () => window.clearInterval(id);
    }, []);

    // Fetch merchant's real offers from API on mount and after submissions
    const fetchMyOffers = useCallback(async () => {
        if (!orderId) return;
        try {
            const response = await offersApi.findMyOffers(String(orderId));
            const offersList = Array.isArray(response)
                ? response
                : (response?.activeOffers ?? []);
            setIsBlockedFromOrder(
                Array.isArray(response) ? false : Boolean(response?.isBlockedFromOrder),
            );
            setBlockedPartIds(
                Array.isArray(response) ? [] : (response?.blockedPartIds ?? []),
            );
            setPartDeletionCounts(
                Array.isArray(response) ? {} : (response?.partDeletionCounts ?? {}),
            );
            setRestrictedOffers(
                Array.isArray(response) ? [] : (response?.restrictedOffers ?? []),
            );
            const mappedOffers = (offersList || []).map((o: any) => ({
                ...o,
                storeCode: o.store?.storeCode || o.storeCode,
                submittedAt: o.createdAt || o.submittedAt,
                weight: o.weightKg || o.weight,
                deliveryTime: o.deliveryDays || o.deliveryTime,
                warranty: o.hasWarranty ? o.warrantyDuration : o.warranty || 'No',
            }));
            setMyOffers(mappedOffers);
        } catch (err) {
            // If API fails (e.g. not logged in), fallback to store offers
            if (order?.offers) {
                const fallback = order.offers.filter((o: any) =>
                    o.storeId === 'my-store-session'
                );
                setMyOffers(fallback);
            }
        }
    }, [orderId, order?.offers]);

    useOrderRealtimeSync(orderId, { onOffersChange: fetchMyOffers });

    // Socket push (shipping-type review approved/expired) → refresh this merchant's offers now
    useEffect(() => {
        const onReview = (e: Event) => {
            const detail = (e as CustomEvent<{ orderId?: string }>).detail;
            if (detail?.orderId && String(detail.orderId) === String(orderId)) {
                void fetchMyOffers();
            }
        };
        window.addEventListener('offer-shipping-review', onReview);
        return () => window.removeEventListener('offer-shipping-review', onReview);
    }, [orderId, fetchMyOffers]);

    useEffect(() => {
        const fetchInitialData = async () => {
            await fetchMyOffers();
            await fetchShipments();
            setTimeout(() => setIsLoading(false), 200);
        };
        setIsLoading(true);
        fetchInitialData();
    }, [orderId, fetchMyOffers, fetchShipments]);

    useEffect(() => {
        if (order) setIsLoading(false);
    }, [order]);

    useEffect(() => {
        if (orderId) {
            fetchCases('merchant');
        }
    }, [orderId]);

    useEffect(() => {
        if (isMerchantFulfillmentLocked(order?.status) && showVerificationForm) {
            setShowVerificationForm(false);
            setVerificationOfferId(null);
        }
    }, [order?.status, showVerificationForm]);

    const isShippingDueCase = (c: any) => {
        if (String(c.orderId) !== String(orderId)) return false;
        if (c.shippingPayee !== 'MERCHANT') return false;
        if (isMerchantCombinedSettlementDue(c) || isMerchantCombinedSettlementPaid(c)) return false;
        const amount = Number(c.shippingRefund || c.shippingRoundtrip || 0);
        if (amount <= 0) return false;
        if (['CLOSED', 'CANCELLED'].includes(c.status)) return false;
        if (c.shippingPaymentStatus === 'PENDING' || c.shippingPaymentStatus === 'INSUFFICIENT_FUNDS') {
            return true;
        }
        return c.shippingPaymentStatus === 'PAID' && !c.shippingPaymentMethod;
    };

    const isAdjudicationFeeCase = (c: any) => {
        if (String(c.orderId) !== String(orderId)) return false;
        if (c.adjudicationFeePayee !== 'MERCHANT') return false;
        if (Number(c.adjudicationFeeAmount || 0) <= 0) return false;
        if (isMerchantCombinedSettlementDue(c) || isMerchantCombinedSettlementPaid(c)) return false;
        return (
            c.adjudicationFeePaymentStatus === 'PENDING' ||
            c.adjudicationFeePaymentStatus === 'PAID'
        );
    };

    const isSettlementCase = (c: any) =>
        String(c.orderId) === String(orderId) &&
        (isMerchantCombinedSettlementDue(c) || isMerchantCombinedSettlementPaid(c));

    /** Every merchant payment case on this order (one per refunded part), unpaid first. */
    const merchantPaymentCases = useMemo(() => {
        const list = cases.filter(
            (c) => isSettlementCase(c) || isShippingDueCase(c) || isAdjudicationFeeCase(c),
        );
        const isUnpaid = (c: any) =>
            isMerchantCombinedSettlementDue(c) ||
            c.shippingPaymentStatus === 'PENDING' ||
            c.shippingPaymentStatus === 'INSUFFICIENT_FUNDS' ||
            c.adjudicationFeePaymentStatus === 'PENDING';
        return [...list].sort((a, b) => Number(isUnpaid(b)) - Number(isUnpaid(a)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cases, orderId]);

    const openResolutionCase = useMemo(() => {
        return cases.find((c) => {
            if (String(c.orderId) !== String(orderId)) return false;
            if (['RESOLVED', 'CLOSED', 'CANCELLED', 'REFUNDED'].includes(c.status)) return false;
            return c.type === 'return' || c.type === 'dispute';
        }) ?? null;
    }, [cases, orderId]);

    // Map partId -> count of ALL offers (from all merchants)
    const offersPerPart = useMemo(() => {
        const counts = new Map<string, number>();
        if (order?.offers) {
            order.offers.forEach((o: any) => {
                const pId = o.orderPartId || o.order_part_id;
                if (pId) {
                    counts.set(pId, (counts.get(pId) || 0) + 1);
                }
            });
        }
        return counts;
    }, [order?.offers]);

    // Accepted offers for this store — merge fulfillment from myOffers + order, dedupe by part
    const merchantAcceptedOffers = useMemo(() => {
        if (!storeId || !order?.offers) return [];
        const myById = new Map(myOffers.map((o: any) => [o.id, o]));
        const accepted = order.offers.filter(
            (o) => o.storeId === storeId && String(o.status).toLowerCase() === 'accepted',
        );
        const merged = accepted.map((o) => {
            const mine = myById.get(o.id);
            const rankOrder = getFulfillmentRank(o.fulfillmentStatus);
            const rankMine = getFulfillmentRank(mine?.fulfillmentStatus);
            const fulfillmentStatus =
                rankMine > rankOrder
                    ? mine?.fulfillmentStatus
                    : o.fulfillmentStatus ?? mine?.fulfillmentStatus;
            return { ...o, fulfillmentStatus };
        });
        const byPart = new Map<string, (typeof merged)[0]>();
        for (const o of merged) {
            const partId = String(o.orderPartId || (o as { order_part_id?: string }).order_part_id || o.id);
            const existing = byPart.get(partId);
            if (
                !existing ||
                getFulfillmentRank(o.fulfillmentStatus) >= getFulfillmentRank(existing.fulfillmentStatus)
            ) {
                byPart.set(partId, o);
            }
        }
        return Array.from(byPart.values());
    }, [order?.offers, storeId, myOffers]);

    const fulfillmentLocked = isMerchantFulfillmentLocked(order?.status);

    const offersNeedingPrepare = useMemo(
        () =>
            fulfillmentLocked
                ? []
                : merchantAcceptedOffers.filter((o) =>
                      merchantCanMarkPrepared(
                          o.fulfillmentStatus,
                          order?.status,
                          o as { delayedPreparationDeadlineAt?: string | null },
                          getServerNowMs(),
                      ),
                  ),
        // govTick flips the list the moment the delayed-prep deadline passes.
        [merchantAcceptedOffers, order?.status, fulfillmentLocked, govTick],
    );
    const offersAwaitingCustomerPayment = useMemo(
        () => {
            const terminal = [
                'COMPLETED',
                'WARRANTY_ACTIVE',
                'WARRANTY_EXPIRED',
                'DELIVERED',
                'RETURNED',
                'REFUNDED',
                'RESOLVED',
                'CANCELLED',
            ];
            if (order?.status && terminal.includes(String(order.status).toUpperCase())) {
                return [];
            }
            const paidOfferIds = new Set(
                (order?.payments || [])
                    .filter((p: any) => String(p.status || '').toUpperCase() === 'SUCCESS' && p.offerId)
                    .map((p: any) => String(p.offerId)),
            );
            return merchantAcceptedOffers.filter((o) => {
                if (paidOfferIds.has(String(o.id))) return false;
                const offerPayments = (o as any).payments as Array<{ status?: string }> | undefined;
                if (offerPayments?.some((p) => String(p.status || '').toUpperCase() === 'SUCCESS')) {
                    return false;
                }
                return normalizeOfferFulfillmentStatus(o.fulfillmentStatus) === 'AWAITING_PAYMENT';
            });
        },
        [merchantAcceptedOffers, order?.status, order?.payments],
    );
    const offersNeedingVerification = useMemo(
        () =>
            fulfillmentLocked
                ? []
                : merchantAcceptedOffers.filter((o) =>
                      merchantCanSubmitVerification(o.fulfillmentStatus, order?.status),
                  ),
        [merchantAcceptedOffers, order?.status, fulfillmentLocked],
    );
    const offersUnderVerificationReview = useMemo(
        () =>
            fulfillmentLocked
                ? []
                : merchantAcceptedOffers.filter((o) => {
                      const doc = getVerificationDocForOffer(
                          order?.verificationDocuments,
                          o.id,
                      );
                      return merchantOfferVerificationPending(
                          o.fulfillmentStatus,
                          order?.status,
                          doc,
                      );
                  }),
        [merchantAcceptedOffers, order?.status, order?.verificationDocuments, fulfillmentLocked],
    );
    const offersVerificationApproved = useMemo(
        () =>
            merchantAcceptedOffers.filter((o) => {
                if (isPostVerificationSuccessOrderStatus(order?.status)) {
                    // Offer row may lag after rematch approve — treat prepared+ as approved
                    return (
                        getFulfillmentRank(o.fulfillmentStatus) >=
                        getFulfillmentRank('PREPARED')
                    );
                }
                return (
                    getFulfillmentRank(o.fulfillmentStatus) >=
                    getFulfillmentRank('VERIFICATION_SUCCESS')
                );
            }),
        [merchantAcceptedOffers, order?.status],
    );
    const offersRejectedVerification = useMemo(
        () =>
            fulfillmentLocked
                ? []
                : merchantAcceptedOffers.filter((o) => {
                      const doc = getVerificationDocForOffer(
                          order?.verificationDocuments,
                          o.id,
                      );
                      // Only while correction window is open — never after 00:00:00.
                      return merchantOfferNeedsCorrection(
                          o.fulfillmentStatus,
                          doc,
                          order?.status,
                          getServerNowMs(),
                      );
                  }),
        // govTick keeps the list in sync with the live correction clock.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
            merchantAcceptedOffers,
            order?.verificationDocuments,
            order?.status,
            fulfillmentLocked,
            govTick,
        ],
    );
    const offersReadyForHandover = useMemo(
        () =>
            fulfillmentLocked
                ? []
                : merchantAcceptedOffers.filter((o) =>
                      merchantCanRequestReadyForShipping(o.fulfillmentStatus, order?.status),
                  ),
        [merchantAcceptedOffers, order?.status, fulfillmentLocked],
    );

    const shipment = useMemo(
        () => pickPrimaryOutboundShipment(shipments, orderId || ''),
        [shipments, orderId],
    );

    const handoverPhase = useMemo(
        () =>
            resolveMerchantHandoverPhase({
                orderStatus: order?.status || '',
                waybills: order?.shippingWaybills,
                shipmentStatus: shipment?.status,
            }),
        [order?.status, order?.shippingWaybills, shipment?.status],
    );

    const handoverCopy = useMemo(
        () => getMerchantHandoverStatusCopy(handoverPhase, isAr, shipment?.status),
        [handoverPhase, isAr, shipment?.status],
    );

    const myOffersByPart = useMemo(() => {
        const map = new Map<string, any>();
        myOffers
            .filter((o: any) => isActiveMerchantOffer(o))
            .forEach((o: any) => {
                const partId = o.orderPartId || o.order_part_id;
                if (partId) map.set(partId, o);
            });
        return map;
    }, [myOffers]);

    const getPartOfferEnriched = useCallback(
        (partId: string) => {
            const mine = myOffersByPart.get(partId);
            if (!mine || !isActiveMerchantOffer(mine)) return null;
            const enriched = merchantAcceptedOffers.find((o) => o.id === mine.id);
            return {
                ...mine,
                fulfillmentStatus:
                    enriched?.fulfillmentStatus ??
                    order?.offers?.find((o) => o.id === mine.id)?.fulfillmentStatus ??
                    mine.fulfillmentStatus,
            };
        },
        [myOffersByPart, order?.offers, merchantAcceptedOffers],
    );

    const getMerchantOfferPartName = useCallback(
        (offer: { orderPartId?: string; order_part_id?: string; partName?: string }) => {
            const partId = offer.orderPartId || offer.order_part_id;
            const part = order?.parts?.find((p: any) => p.id === partId);
            return part?.name || offer.partName || (isAr ? 'قطعة' : 'Part');
        },
        [order?.parts, isAr],
    );

    const merchantPartsPreparedCount = useMemo(
        () =>
            merchantAcceptedOffers.filter((o) =>
                getFulfillmentRank(o.fulfillmentStatus) >= getFulfillmentRank('PREPARED'),
            ).length,
        [merchantAcceptedOffers],
    );

    const merchantPartsUnderReviewCount = useMemo(
        () => offersUnderVerificationReview.length,
        [offersUnderVerificationReview],
    );

    const merchantPartsVerifiedCount = useMemo(
        () =>
            merchantAcceptedOffers.filter((o) => {
                if (isPostVerificationSuccessOrderStatus(order?.status)) {
                    return (
                        getFulfillmentRank(o.fulfillmentStatus) >=
                        getFulfillmentRank('PREPARED')
                    );
                }
                return (
                    getFulfillmentRank(o.fulfillmentStatus) >=
                    getFulfillmentRank('VERIFICATION_SUCCESS')
                );
            }).length,
        [merchantAcceptedOffers, order?.status],
    );

    const merchantPrepProgressPct = useMemo(() => {
        const total = merchantAcceptedOffers.length;
        if (total === 0) return 0;
        return Math.min(100, Math.round((merchantPartsPreparedCount / total) * 100));
    }, [merchantAcceptedOffers.length, merchantPartsPreparedCount]);

    const merchantVerificationProgressPct = useMemo(() => {
        const total = merchantAcceptedOffers.length;
        if (total === 0) return 0;
        const done = merchantPartsUnderReviewCount + merchantPartsVerifiedCount;
        return Math.min(100, Math.round((done / total) * 100));
    }, [
        merchantAcceptedOffers.length,
        merchantPartsUnderReviewCount,
        merchantPartsVerifiedCount,
    ]);

    const verificationExistingData = useMemo(() => {
        if (!verificationOfferId) return undefined;
        const offer = merchantAcceptedOffers.find((o) => o.id === verificationOfferId);
        const doc = getVerificationDocForOffer(order?.verificationDocuments, verificationOfferId);
        // Rematch / correction must start empty — never prefill rejected media.
        if (
            merchantOfferNeedsCorrection(offer?.fulfillmentStatus, doc, order?.status) ||
            merchantOfferAdminRejected(offer?.fulfillmentStatus, doc, order?.status) ||
            isCorrectionFamilyOrderStatus(order?.status)
        ) {
            return undefined;
        }
        if (!offer || !merchantOfferVerificationPending(offer.fulfillmentStatus, order?.status, doc)) {
            return undefined;
        }
        return doc;
    }, [verificationOfferId, merchantAcceptedOffers, order?.verificationDocuments, order?.status]);

    const verificationIsCorrection = useMemo(() => {
        if (!verificationOfferId) {
            return isCorrectionFamilyOrderStatus(order?.status);
        }
        const offer = merchantAcceptedOffers.find((o) => o.id === verificationOfferId);
        const doc = getVerificationDocForOffer(order?.verificationDocuments, verificationOfferId);
        return (
            merchantOfferNeedsCorrection(offer?.fulfillmentStatus, doc, order?.status) ||
            merchantOfferAdminRejected(offer?.fulfillmentStatus, doc, order?.status) ||
            isCorrectionFamilyOrderStatus(order?.status)
        );
    }, [verificationOfferId, merchantAcceptedOffers, order?.verificationDocuments, order?.status]);

    const verificationCorrectionDeadline = useMemo(() => {
        if (!verificationOfferId || !verificationIsCorrection) return null;
        const doc = getVerificationDocForOffer(order?.verificationDocuments, verificationOfferId) as
            | { correctionDeadlineAt?: string | Date | null }
            | undefined;
        const raw = doc?.correctionDeadlineAt || order?.correctionDeadlineAt;
        if (!raw) return null;
        const ms = new Date(raw).getTime();
        return Number.isFinite(ms) ? ms : null;
    }, [
        verificationOfferId,
        verificationIsCorrection,
        order?.verificationDocuments,
        order?.correctionDeadlineAt,
    ]);

    /** Timeline reflects this merchant's parts, not the whole multi-vendor order. */
    const merchantTimelineStatus = useMemo((): StatusType => {
        const fromOffers =
            merchantAcceptedOffers.length === 0
                ? String(order?.status || 'AWAITING_PAYMENT')
                : resolveMerchantTimelineFromOffers(
                      merchantAcceptedOffers.map((o) => o.fulfillmentStatus),
                      order?.status,
                  );
        // Shipment tracker can advance ahead of order/offer rows — keep bar in sync
        return resolveOrderTimelineStatus(fromOffers, shipment?.status) as StatusType;
    }, [merchantAcceptedOffers, order?.status, shipment?.status]);

    const merchantFulfillmentSummary = useMemo(() => {
        const total = merchantAcceptedOffers.length;
        if (total <= 1) return fulfillmentSummary;
        // Match customer/API cumulative ranks (not exclusive buckets).
        const stepCounts = {
            preparation: 0,
            prepared: 0,
            verification: 0,
            verificationSuccess: 0,
            handoverPending: 0,
            readyForShipping: 0,
            shipped: 0,
            inCart: 0,
            awaitingPayment: 0,
        };
        for (const o of merchantAcceptedOffers) {
            const s = normalizeOfferFulfillmentStatus(o.fulfillmentStatus);
            const r = getFulfillmentRank(s);
            if (s === 'AWAITING_PAYMENT') stepCounts.awaitingPayment++;
            if (r >= getFulfillmentRank('IN_PREPARATION')) stepCounts.preparation++;
            if (r >= getFulfillmentRank('PREPARED')) stepCounts.prepared++;
            if (r >= getFulfillmentRank('VERIFICATION')) stepCounts.verification++;
            if (r >= getFulfillmentRank('VERIFICATION_SUCCESS')) stepCounts.verificationSuccess++;
            if (s === 'VERIFICATION_SUCCESS') stepCounts.handoverPending++;
            if (r >= getFulfillmentRank('READY_FOR_SHIPPING')) stepCounts.readyForShipping++;
            if (o.shippedFromCart || s === 'SHIPPED' || s === 'DELIVERED' || s === 'COMPLETED') {
                stepCounts.shipped++;
            }
            if (!o.shippedFromCart) stepCounts.inCart++;
        }
        return { total, stepCounts };
    }, [merchantAcceptedOffers, fulfillmentSummary]);

    // Map partId -> check if awarded to ANOTHER merchant
    const awardedToOthers = useMemo(() => {
        const map = new Map<string, boolean>();
        if (order?.parts && order?.offers) {
            order.parts.forEach((p: any) => {
                const isAwardedToOther = order.offers.some((of: any) => 
                    (of.orderPartId === p.id || of.order_part_id === p.id) && 
                    of.status === 'accepted' && 
                    String(of.storeId) !== String(storeId)
                );
                map.set(p.id, isAwardedToOther);
            });
        }
        return map;
    }, [order?.parts, order?.offers, storeId]);

    // Competition Level Helper based on User Thresholds:
    // 0-4: Low, 5-7: Medium, 8-9: High, 10: Full
    const getCompetitionLevel = (count: number) => {
        if (count >= 10) return { label: isAr ? 'مكتمل' : 'Full', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20', level: 'full' };
        if (count >= 8) return { label: isAr ? 'عالي' : 'High', color: 'text-red-400 bg-red-500/10 border-red-500/20', level: 'high' };
        if (count >= 5) return { label: isAr ? 'متوسط' : 'Medium', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20', level: 'medium' };
        return { label: isAr ? 'منخفض' : 'Low', color: 'text-green-400 bg-green-500/10 border-green-500/20', level: 'low' };
    };

    /** Market Intelligence badge: cancelled → rejected → other merchant → competition */
    const resolveMarketPartBadge = (part: any) => {
        const marketT = (t.dashboard as any)?.merchant?.marketplace;
        const partOffers = (order?.offers || []).filter(
            (of: any) => of.orderPartId === part.id || of.order_part_id === part.id,
        );
        const myPartOffer =
            myOffers.find(
                (of: any) => of.orderPartId === part.id || of.order_part_id === part.id,
            ) ||
            partOffers.find((of: any) => String(of.storeId) === String(storeId));

        const doc =
            myPartOffer && String(myPartOffer.status).toLowerCase() === 'accepted'
                ? getVerificationDocForOffer(order?.verificationDocuments, myPartOffer.id)
                : undefined;
        const adminRejected = !!(
            myPartOffer &&
            merchantOfferAdminRejected(
                myPartOffer.fulfillmentStatus,
                doc,
                order?.status,
            )
        );

        const kind = resolveMarketPartBadgeKind({
            orderStatus: order?.status,
            myOfferStatus: myPartOffer?.status,
            myOfferWithdrawn: !!myPartOffer?.isWithdrawn,
            myFulfillmentStatus: myPartOffer?.fulfillmentStatus,
            adminRejected,
            awardedToOther: !!awardedToOthers.get(part.id),
        });

        if (kind === 'cancelled') {
            return {
                kind: 'cancelled' as const,
                label: marketT?.marketCancelled || (isAr ? 'ملغاة' : 'Cancelled'),
                badgeClass: 'text-red-400 bg-red-500/10 border-red-500/20',
                barClass: 'bg-red-500',
                barWidth: 100,
                count: null as number | null,
            };
        }

        if (kind === 'rejected') {
            return {
                kind: 'rejected' as const,
                label: marketT?.marketRejected || (isAr ? 'مرفوضة' : 'Rejected'),
                badgeClass: 'text-red-400 bg-red-500/10 border-red-500/20',
                barClass: 'bg-red-500',
                barWidth: 100,
                count: null as number | null,
            };
        }

        if (kind === 'other_merchant') {
            return {
                kind: 'other' as const,
                label: marketT?.marketOtherMerchant || (isAr ? 'لتاجر آخر' : 'Other merchant'),
                badgeClass: 'text-slate-300 bg-slate-500/15 border-slate-400/30',
                barClass: 'bg-slate-400',
                barWidth: 100,
                count: null as number | null,
            };
        }

        const count = offersPerPart.get(part.id) || 0;
        const comp = getCompetitionLevel(count);
        return {
            kind: 'competition' as const,
            label: comp.label,
            badgeClass: comp.color,
            barClass:
                count >= 10
                    ? 'bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.4)]'
                    : count >= 8
                      ? 'bg-red-500'
                      : count >= 5
                        ? 'bg-yellow-500'
                        : 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.3)]',
            barWidth: Math.max((count / 10) * 100, 2),
            count,
        };
    };

    const hasSubmittedAny = myOffers.some((o: any) => isActiveMerchantOffer(o));
    const { fetchMerchantInquiryChat } = useOrderChatStore();
    const [inquiryChatLoadingKey, setInquiryChatLoadingKey] = useState<string | null>(null);

    const inquiryPartIdForOrder = (): string | null => {
        if (order?.parts?.length === 1 && order.parts[0]?.id) return String(order.parts[0].id);
        if (order?.parts && order.parts.length > 1) return null;
        return null;
    };

    const merchantHasOfferOnScope = (partId: string | null) => {
        if (!partId) return myOffers.some((offer: any) => isActiveMerchantOffer(offer));
        return myOffers.some((offer: any) => {
            if (!isActiveMerchantOffer(offer)) return false;
            const offerPartId = offer.orderPartId || offer.order_part_id || null;
            if (offerPartId) return String(offerPartId) === String(partId);
            return Boolean(order?.parts?.length === 1 && String(order.parts[0]?.id) === String(partId));
        });
    };

    const canShowMerchantChat = (partId: string | null) => {
        if (!order || isOrderChatClosedStatus(order.status)) return false;
        if (order.parts && order.parts.length > 1 && !partId) return false;
        const collecting = order.status === 'AWAITING_OFFERS' || order.status === 'COLLECTING_OFFERS';
        if (collecting && !isBiddingStopped(order) && !monthlyDeletionMetrics.isBiddingRestricted) return true;
        if (order.status === 'AWAITING_SELECTION') return true;
        if (merchantHasOfferOnScope(partId)) return true;
        return false;
    };

    const openMerchantInquiryChat = async (partId: string | null) => {
        if (!order?.id || !onNavigate) return;
        const loadingKey = partId || 'order';
        setInquiryChatLoadingKey(loadingKey);
        try {
            const chat = await fetchMerchantInquiryChat(String(order.id), partId);
            if (!chat?.id) {
                throw new Error(exploreOfferT?.inquiryChatFailed || (isAr ? 'تعذر فتح محادثة الاستفسار' : 'Could not open the inquiry chat'));
            }
            if (chat.status && chat.status !== 'OPEN') {
                useNotificationStore.getState().addNotification({
                    type: 'SYSTEM',
                    titleAr: 'المحادثة مغلقة',
                    titleEn: 'Chat Closed',
                    messageAr: exploreOfferT?.inquiryChatClosed || 'المحادثة مغلقة لهذا الطلب أو لهذه القطعة',
                    messageEn: 'Chat is closed for this order or part',
                    recipientRole: 'MERCHANT',
                });
                return;
            }
            onNavigate('chats', chat.id);
        } catch (error: any) {
            const apiMessage = error?.response?.data?.message;
            useNotificationStore.getState().addNotification({
                type: 'SYSTEM',
                titleAr: 'فشل فتح المحادثة',
                titleEn: 'Failed to Open Chat',
                messageAr: apiMessage || exploreOfferT?.inquiryChatFailed || 'تعذر فتح محادثة الاستفسار',
                messageEn: apiMessage || 'Could not open the inquiry chat',
                recipientRole: 'MERCHANT',
            });
        } finally {
            setInquiryChatLoadingKey(null);
        }
    };

    const renderMerchantChatButton = (partId: string | null, compact = false) => {
        if (!canShowMerchantChat(partId)) return null;
        const loadingKey = partId || 'order';
        const loading = inquiryChatLoadingKey === loadingKey;
        const label = merchantHasOfferOnScope(partId)
            ? (exploreOfferT?.openOrderChatBtn || (isAr ? 'فتح المحادثة' : 'Open chat'))
            : (exploreOfferT?.inquiryChatBtn || (isAr ? 'استفسار قبل العرض' : 'Ask before offering'));
        return (
            <button
                type="button"
                onClick={() => openMerchantInquiryChat(partId)}
                disabled={loading || !onNavigate}
                aria-label={label}
                className={`w-full min-h-[48px] rounded-xl font-bold border transition-colors flex items-center justify-center gap-2 ${
                    compact ? 'mt-4 py-3 text-sm' : 'py-3 text-sm'
                } bg-blue-500/15 border-blue-400/40 text-blue-300 hover:bg-blue-500/25 hover:text-blue-200 ${
                    loading || !onNavigate ? 'opacity-50 pointer-events-none' : ''
                }`}
            >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <MessageCircle size={18} />}
                <span>{label}</span>
            </button>
        );
    };

    const modificationMetrics = useMemo(
        () => getOfferModificationMetrics(performance),
        [
            performance.editCount,
            performance.withdrawalCount,
            performance.totalOffersSent,
            performance.monthlyOfferDeletionCount,
            performance.offerBiddingRestrictedUntil,
        ],
    );
    const monthlyDeletionMetrics = useMemo(
        () => getMonthlyOfferDeletionMetrics(performance),
        [
            performance.monthlyOfferDeletionCount,
            performance.monthlyDeletionLimit,
            performance.monthlyDeletionWarnAt,
            performance.offerBiddingRestrictedUntil,
        ],
    );

    const getPaymentDeadline = (dateStr?: string) => {
        if (order?.paymentDeadlineAt) return order.paymentDeadlineAt;
        const base = dateStr || order?.offerAcceptedAt || order?.updatedAt;
        const d = new Date(base);
        d.setHours(d.getHours() + 24);
        return d.toISOString();
    };

    const getPreparationDeadline = (dateStr?: string) => {
        const paymentDates = order?.payments?.map((p: any) => new Date(p.createdAt || p.paidAt).getTime()).filter(Boolean) || [];
        const paidAt = paymentDates.length > 0 ? new Date(Math.min(...paymentDates)).toISOString() : null;
        const base = paidAt || dateStr || order?.updatedAt;
        const d = new Date(base);
        d.setHours(d.getHours() + 48);
        return d.toISOString();
    };

    // 2026 Centralized Lifecycle States
    const progressiveStates = ['AWAITING_SELECTION', 'AWAITING_PAYMENT', 'PREPARATION', 'DELAYED_PREPARATION', 'PREPARED', 'VERIFICATION', 'VERIFICATION_SUCCESS', 'READY_FOR_SHIPPING', 'PARTIALLY_SHIPPED', 'PARTIALLY_DELIVERED', 'NON_MATCHING', 'CORRECTION_PERIOD', 'CORRECTION_SUBMITTED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'RETURN_REQUESTED', 'RETURN_APPROVED', 'DISPUTED', 'RETURNED', 'WARRANTY_ACTIVE', 'WARRANTY_EXPIRED'];
    const isProgressive = order ? progressiveStates.includes(order.status) : false;

    const handleOpenLightbox = (images: string[], index: number) => {
        setLightboxImages(images);
        setLightboxIndex(index);
        setIsLightboxOpen(true);
    };

    const handleCancelOffer = async () => {
        if (!offerToCancel || !order) return;
        if (offerToCancel.isWithdrawn) {
            alert(isAr ? 'هذا العرض تم سحبه بالفعل.' : 'This offer is already withdrawn.');
            setIsCancelDialogOpen(false);
            return;
        }

        const { isActionWindow } = getOfferGovernanceWindow(order, offerToCancel);
        if (!isActionWindow) {
            alert(
                isAr
                    ? 'انتهت مهلة التعديل والإلغاء (الساعة الأخيرة قبل كشف العروض).'
                    : 'The edit/cancel window has closed (final hour before offer reveal).',
            );
            setIsCancelDialogOpen(false);
            return;
        }

        setIsCancelling(true);
        try {
            await offersApi.cancel(offerToCancel.id);
            markOfferWithdrawnInOrder(offerToCancel.id);
            await fetchDashboardStats();
            await fetchMyOffers();
            await fetchOrder(String(orderId));
            setIsCancelDialogOpen(false);
            setOfferToCancel(null);
        } catch (err: any) {
            console.error('Failed to cancel offer:', err);
            const msg = err.response?.data?.message || err.message;
            alert(isAr ? `فشل إلغاء العرض: ${msg}` : `Failed to cancel offer: ${msg}`);
        } finally {
            setIsCancelling(false);
        }
    };

    const handleMarkPrepared = async () => {
        const targetOfferId = prepareTarget?.id;
        if (!targetOfferId || isPreparing) return;
        setIsPreparing(true);
        try {
            await ordersApi.markOfferPrepared(String(orderId), targetOfferId);
            setIsPrepareDialogOpen(false);
            setPrepareTarget(null);
            void fetchOrder(String(orderId));
            void fetchMyOffers();
        } catch (err: any) {
            console.error('Failed to mark prepared:', err);
            const msg = err?.response?.data?.message || err?.message;
            alert(
                isAr
                    ? `فشل تأكيد التجهيز: ${msg || 'يرجى المحاولة لاحقاً'}`
                    : `Failed to confirm preparation: ${msg || 'Please try again'}`,
            );
        } finally {
            setIsPreparing(false);
        }
    };

    const handleRequestShipping = async (offerId?: string) => {
        const targetOfferId = offerId || offersReadyForHandover[0]?.id;
        if (!targetOfferId) return;
        setIsRequestingShipping(true);
        try {
            await ordersApi.markOfferReadyForShipping(String(orderId), targetOfferId);
            await fetchOrder(String(orderId));
            const isMulti =
                order?.requestType === 'multiple' ||
                (Array.isArray(order?.parts) && order.parts.length > 1);
            if (isMulti) {
                alert(
                    isAr
                        ? 'تم تأكيد جاهزية القطعة للشحن! يمكن للعميل اختيارها من سلة الشحن.'
                        : 'Part marked ready for shipping! Customer can select it from the shipping cart.',
                );
            } else {
                alert(
                    isAr
                        ? 'تم تأكيد جاهزية القطعة للشحن.'
                        : 'Part marked ready for shipping.',
                );
            }
        } catch (err) {
            console.error('Failed to request shipping:', err);
            alert(isAr ? 'فشل طلب الشحن، يرجى المحاولة لاحقاً.' : 'Failed to request shipping.');
        } finally {
            setIsRequestingShipping(false);
        }
    };

    if (isLoading) {
        return <MarketplaceDetailsSkeleton isAr={isAr} />;
    }

    if (!order) {
        return (
            <div className="flex flex-col items-center justify-center p-6 sm:p-12 text-center h-full">
                <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
                    <AlertTriangle size={32} className="text-red-500" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">{isAr ? 'الطلب غير موجود' : 'Order Not Found'}</h3>
                <p className="text-white/60 mb-8 max-w-sm">
                    {isAr ? 'لم نتمكن من العثور على هذا الطلب، قد يكون تم حذفه أو تم اغلاق تقديم العروض له.' : 'We could not find this order. It may have been deleted or closed for bidding.'}
                </p>
                <button
                    onClick={onBack}
                    className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-colors flex items-center gap-2"
                >
                    <ArrowIcon size={18} />
                    {isAr ? 'العودة للسوق' : 'Back to Marketplace'}
                </button>
            </div>
        );
    }

    if (showVerificationForm && !fulfillmentLocked) {
        const verifyPartName = verificationOfferId
            ? getMerchantOfferPartName(
                  merchantAcceptedOffers.find((o) => o.id === verificationOfferId) || {},
              )
            : null;
        return (
            <div className="pt-6 space-y-4">
                {verifyPartName && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center">
                        <p className="text-xs text-amber-400/80 uppercase tracking-wider font-bold mb-1">
                            {isAr ? 'توثيق القطعة' : 'Verifying part'}
                        </p>
                        <p className="text-white font-bold">{verifyPartName}</p>
                    </div>
                )}
                {verificationIsCorrection && verificationCorrectionDeadline && (
                    <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 py-3 text-center">
                        <p className="text-xs text-orange-300/90 uppercase tracking-wider font-bold mb-1">
                            {(t as any).dashboard?.orders?.sla?.partCorrection ||
                                (isAr ? 'مهلة التصحيح لهذه القطعة' : 'Correction deadline for this part')}
                        </p>
                        <p className="text-white font-mono text-sm" dir="ltr">
                            {new Date(verificationCorrectionDeadline).toLocaleString(
                                isAr ? 'ar-EG' : 'en-US',
                            )}
                        </p>
                    </div>
                )}
                <VerificationForm
                    key={`${verificationOfferId || 'order-verification'}-${verificationIsCorrection ? 'corr' : 'fresh'}`}
                    resetKey={`${verificationOfferId || 'order-verification'}-${verificationIsCorrection ? 'corr' : 'fresh'}`}
                    orderId={order.id}
                    isCorrection={verificationIsCorrection}
                    existingData={verificationIsCorrection ? undefined : verificationExistingData}
                    onSubmit={async (payload) => {
                        try {
                            const oid = verificationOfferId || offersNeedingVerification[0]?.id;
                            if (verificationIsCorrection) {
                                await ordersApi.submitCorrectionVerification(order.id, {
                                    ...payload,
                                    ...(oid ? { offerId: oid } : {}),
                                });
                                if (isCorrectionFamilyOrderStatus(order?.status)) {
                                    patchOrderFromRealtime(String(order.id), {
                                        status: 'CORRECTION_SUBMITTED',
                                    });
                                }
                            } else if (oid) {
                                await ordersApi.submitOfferVerification(order.id, oid, payload);
                            } else {
                                await ordersApi.submitVerification(order.id, payload);
                            }
                            setShowVerificationForm(false);
                            setVerificationOfferId(null);
                            void Promise.all([fetchOrder(String(order.id)), fetchMyOffers()]);
                        } catch (err) {
                            console.error(err);
                            throw err; // VerificationForm will catch and show error
                        }
                    }}
                    onCancel={() => setShowVerificationForm(false)}
                />
            </div>
        );
    }

    const expired = isOrderSlaExpired(order);

    return (
        <motion.div className="space-y-5 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 pb-20 lg:pb-0 min-w-0 overflow-x-clip">

            {isBlockedFromOrder && (
                <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30"
                >
                    <AlertTriangle size={20} className="text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-200/90 leading-relaxed">
                        {exploreOfferT?.blockedFromOrder ||
                            (isAr
                                ? 'لقد انسحبت من هذا الطلب ولا يمكنك تقديم عرض جديد عليه.'
                                : 'You have withdrawn from this request and cannot submit a new offer on it.')}
                    </p>
                </motion.div>
            )}

            {monthlyDeletionMetrics.isBiddingRestricted && (
                <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 p-4 rounded-2xl bg-red-500/10 border border-red-500/30"
                >
                    <Shield size={20} className="text-red-400 shrink-0 mt-0.5" />
                    <div className="text-sm text-red-200/90 leading-relaxed">
                        <p className="font-bold mb-1">
                            {isAr ? 'تقييد تقديم العروض نشط' : 'Offer bidding restricted'}
                        </p>
                        <p>
                            {isAr
                                ? `لا يمكنك تقديم عروض جديدة حتى ${monthlyDeletionMetrics.restrictedUntil?.toLocaleString('ar-EG') || '—'}. باقي اللوحة تعمل بشكل طبيعي.`
                                : `You cannot submit new offers until ${monthlyDeletionMetrics.restrictedUntil?.toISOString() || '—'}. The rest of your dashboard still works.`}
                        </p>
                    </div>
                </motion.div>
            )}

            {monthlyDeletionMetrics.nearLimit && !monthlyDeletionMetrics.isBiddingRestricted && (
                <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 p-4 rounded-2xl bg-orange-500/10 border border-orange-500/30"
                >
                    <AlertTriangle size={20} className="text-orange-400 shrink-0 mt-0.5" />
                    <p className="text-sm text-orange-200/90 leading-relaxed">
                        {isAr
                            ? `تحذير: وصلت إلى ${monthlyDeletionMetrics.count}/${monthlyDeletionMetrics.limit} حذف/انسحاب هذا الشهر. متبقي ${monthlyDeletionMetrics.remaining}. عند 50 سيتم تقييد التقديم 5 أيام.`
                            : `Warning: ${monthlyDeletionMetrics.count}/${monthlyDeletionMetrics.limit} deletions/withdrawals this month. ${monthlyDeletionMetrics.remaining} remaining. At 50, bidding is restricted for 5 days.`}
                    </p>
                </motion.div>
            )}

            {/* HEADER */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 min-w-0">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <button
                        onClick={onBack}
                        className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white transition-colors"
                    >
                        <ArrowIcon size={20} />
                    </button>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-1">
                            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white">
                                {isAr ? 'تفاصيل طلب العميل' : 'Customer Request Details'}
                            </h1>
                            <Badge status={(displayStatus || order.status) as StatusType} />
                            {shipment && !['CANCELLED', 'AWAITING_OFFERS', 'AWAITING_PAYMENT'].includes(order.status) && (
                                <Badge status={shipment.status as StatusType} className="animate-in fade-in zoom-in duration-500" />
                            )}
                            <span className="px-3 py-1 bg-gold-500/10 text-gold-400 border border-gold-500/20 rounded-full text-xs font-mono">
                                #{order.id}
                            </span>
                        </div>
                        {String(order.status).toUpperCase() === 'REFUNDED' && (
                            <p className="text-xs font-bold text-indigo-300/90 mt-1">
                                {isAr
                                    ? 'تم استرداد أموال هذا الطلب — حالة الطلب: تم الاسترداد'
                                    : 'Funds for this order were refunded — status: Refunded'}
                            </p>
                        )}
                        {order.warranty_end_at && (
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <WarrantyProtectionCard
                                    order={order}
                                    variant="compact"
                                    role="merchant"
                                />
                            </div>
                        )}
                        <p className="text-white/50 text-sm flex flex-wrap items-center gap-2 sm:gap-4 min-w-0">
                            <span className="flex items-center gap-1"><Calendar size={14} /> {order.date}</span>
                            <span className="text-white/20 px-2">•</span>
                            <span className="flex items-center gap-1 font-mono tracking-wide text-gold-400 text-xs bg-gold-400/5 px-2 py-0.5 rounded-md border border-gold-400/10">
                                <User size={12} className="text-white/50" /> 
                                {order.customer?.customerCode || (order.customer?.id ? `CUS-${order.customer.id.substring(0, 6).toUpperCase()}` : (isAr ? 'عميل إي-تشليح' : 'E-Tashleh Customer'))}
                            </span>
                        </p>
                    </div>
                </div>

                {/* Status Badge & Timer */}
                <div className="flex flex-col md:flex-row flex-wrap items-stretch gap-2 sm:gap-4 bg-white/5 px-4 py-3 rounded-xl border border-white/10 w-full md:w-auto min-w-0">
                    <OrderStatusCountdown order={order} variant="card" className="flex-1 min-w-0 border-0 bg-transparent shadow-none p-0" />
                    {(() => {
                        if (order.status === 'NON_MATCHING') {
                            return (
                                <div className="flex items-center gap-2 text-red-400 bg-red-500/10 border border-red-500/20 px-4 py-2 rounded-xl">
                                    <AlertTriangle size={16} className="animate-pulse" />
                                    <span className="font-bold text-sm">{isAr ? 'غير مطابق - مطلوب تصحيح' : 'Non-Matching - Action Required'}</span>
                                </div>
                            );
                        }

                        // VERIFICATION: pending admin review (first pass only)
                        if (order.status === 'VERIFICATION') {
                            return (
                                <div className="flex items-center gap-2 text-amber-400 bg-amber-500/10 border border-amber-500/20 px-4 py-2 rounded-xl">
                                    <CheckCircle2 size={16} />
                                    <span className="font-bold text-sm">{isAr ? 'قيد مراجعة الإدارة' : 'Under Admin Review'}</span>
                                </div>
                            );
                        }

                        if (order.status === 'CORRECTION_PERIOD') {
                            return (
                                <div className="flex items-center gap-2 text-orange-400 bg-orange-500/10 border border-orange-500/20 px-4 py-2 rounded-xl">
                                    <AlertTriangle size={16} className="animate-pulse" />
                                    <span className="font-bold text-sm">
                                        {isAr ? 'فترة التصحيح — إعادة المطابقة' : 'Correction — rematch'}
                                    </span>
                                </div>
                            );
                        }

                        if (order.status === 'CORRECTION_SUBMITTED') {
                            return (
                                <div className="flex items-center gap-2 text-blue-400 bg-blue-500/10 border border-blue-500/20 px-4 py-2 rounded-xl">
                                    <Clock size={16} />
                                    <span className="font-bold text-sm">
                                        {isAr ? 'تم إرسال التصحيح' : 'Correction submitted'}
                                    </span>
                                </div>
                            );
                        }

                        // VERIFICATION_SUCCESS: approved, awaiting shipment
                        if (order.status === 'VERIFICATION_SUCCESS') {
                            return (
                                <div className="flex items-center gap-2 text-green-400 bg-green-500/10 border border-green-500/20 px-4 py-2 rounded-xl">
                                    <CheckCircle2 size={16} />
                                    <span className="font-bold text-sm">{isAr ? 'تمت المطابقة - جاهز للشحن' : 'Verified - Ready to Ship'}</span>
                                </div>
                            );
                        }

                        // WARRANTY_ACTIVE: Show protection status
                        if (order.status === 'WARRANTY_ACTIVE') {
                            return (
                                <div className="flex items-center gap-2 text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 rounded-xl">
                                    <Shield size={16} className="animate-pulse" />
                                    <span className="font-bold text-sm">{isAr ? 'حماية الضمان نشطة' : 'Warranty Protection Active'}</span>
                                </div>
                            );
                        }

                        // Collecting / awaiting offers — show real status (never "expired" fallback)
                        if (order.status === 'COLLECTING_OFFERS' || order.status === 'AWAITING_OFFERS') {
                            if (expired) {
                                return (
                                    <div className="flex items-center gap-2 text-red-400">
                                        <AlertTriangle size={16} />
                                        <span className="font-bold">{isAr ? 'الطلب منتهي' : 'Order Expired'}</span>
                                    </div>
                                );
                            }
                            const label =
                                (t.common?.status as Record<string, string> | undefined)?.[order.status] ||
                                (order.status === 'COLLECTING_OFFERS'
                                    ? (isAr ? 'جاري جمع أفضل العروض' : 'Collecting offers')
                                    : (isAr ? 'بانتظار العروض' : 'Awaiting offers'));
                            return (
                                <div className="flex items-center gap-2 text-gold-400 bg-gold-500/10 border border-gold-500/20 px-4 py-2 rounded-xl">
                                    <Clock size={16} />
                                    <span className="font-bold text-sm">{label}</span>
                                </div>
                            );
                        }

                        if (order.status === 'CANCELLED') {
                            return (
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-red-400">
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle size={16} />
                                        <span className="font-bold">
                                            {(t.common?.status as Record<string, string> | undefined)?.CANCELLED ||
                                                (isAr ? 'ملغى' : 'Cancelled')}
                                        </span>
                                    </div>
                                    <span className="text-xs font-bold text-red-300/80 bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-lg">
                                        {isAr
                                            ? 'تم الإلغاء — لا يمكن إعادة التوثيق'
                                            : 'Cancelled — re-verification is not allowed'}
                                    </span>
                                </div>
                            );
                        }

                        // If the order has progressed to checkout/shipping
                        if (isProgressive) {
                            const hasAccepted = myOffers.some(o => o.status === 'accepted');
                            const RESOLUTION_STATUSES = [
                                'RETURN_REQUESTED',
                                'RETURN_APPROVED',
                                'DISPUTED',
                                'RETURNED',
                            ];
                            if (RESOLUTION_STATUSES.includes(order.status)) {
                                const isDispute = order.status === 'DISPUTED';
                                return (
                                    <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border ${
                                        isDispute
                                            ? 'text-red-400 bg-red-500/10 border-red-500/20'
                                            : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20'
                                    }`}>
                                        {isDispute ? <Scale size={16} /> : <RefreshCcw size={16} />}
                                        <span className="font-bold text-sm">
                                            {order.status === 'DISPUTED'
                                                ? (isAr ? 'نزاع مفتوح بعد التسليم' : 'Open dispute after delivery')
                                                : order.status === 'RETURN_APPROVED'
                                                  ? (isAr ? 'إرجاع معتمد' : 'Return approved')
                                                  : order.status === 'RETURNED'
                                                    ? (isAr ? 'تم الإرجاع' : 'Returned')
                                                    : (isAr ? 'طلب إرجاع مفتوح' : 'Open return request')}
                                        </span>
                                    </div>
                                );
                            }
                            const DONE_STATUSES = [
                                'DELIVERED',
                                'COMPLETED',
                                'WARRANTY_ACTIVE',
                                'WARRANTY_EXPIRED',
                                'REFUNDED',
                            ];
                            if (DONE_STATUSES.includes(order.status)) {
                                const isRefunded = order.status === 'REFUNDED';
                                return (
                                    <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border ${
                                        isRefunded
                                            ? 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30'
                                            : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                                    }`}>
                                        <CheckCircle2 size={16} />
                                        <span className="font-bold text-sm">
                                            {order.status === 'WARRANTY_ACTIVE'
                                                ? (isAr ? 'مكتمل — الضمان نشط' : 'Completed — Warranty Active')
                                                : order.status === 'WARRANTY_EXPIRED'
                                                  ? (isAr ? 'مكتمل — انتهى الضمان' : 'Completed — Warranty Expired')
                                                  : isRefunded
                                                    ? (isAr ? 'تم الاسترداد' : 'Refunded')
                                                    : (isAr ? 'مكتمل' : 'Completed')}
                                        </span>
                                    </div>
                                );
                            }
                            return (
                                <div className={`flex items-center gap-2 ${hasAccepted ? 'text-green-400' : 'text-white/60'}`}>
                                    {hasAccepted ? (order.status === 'PREPARED' ? <Package size={16} /> : <CheckCircle2 size={16} />) : <AlertTriangle size={16} />}
                                    <span className="font-bold">
                                        {hasAccepted 
                                            ? (order.status === 'PREPARED' 
                                                ? (isAr ? 'جاهز للتوثيق والتسليم' : 'Ready - Upload Documents') 
                                                : (isAr ? 'قيد التنفيذ (مبروك!)' : 'In Progress (You Won!)'))
                                            : (isAr ? 'مغلق (تم الترسية)' : 'Closed (Awarded)')
                                        }
                                    </span>
                                </div>
                            );
                        }

                        // Genuine deadline expiry only
                        if (expired) {
                            return (
                                <div className="flex items-center gap-2 text-red-400">
                                    <AlertTriangle size={16} />
                                    <span className="font-bold">{isAr ? 'الطلب منتهي' : 'Order Expired'}</span>
                                </div>
                            );
                        }

                        const fallbackLabel =
                            (t.common?.status as Record<string, string> | undefined)?.[order.status] ||
                            order.status;
                        return (
                            <div className="flex items-center gap-2 text-white/70">
                                <Clock size={16} />
                                <span className="font-bold text-sm">{fallbackLabel}</span>
                            </div>
                        );
                    })()}
                </div>
            </div>

            <MerchantHandoverPendingBanner
                order={order}
                role="merchant"
                storeId={storeId ?? undefined}
                isAr={isAr}
                className="mb-2"
            />

            {shouldShowReturnDisputeBanner(order?.status, openResolutionCase?.type) && (
                <ReturnDisputePhaseBanner
                    className="mb-4"
                    status={order?.status}
                    caseType={openResolutionCase?.type}
                    caseReference={openResolutionCase?.caseReference}
                    partName={openResolutionCase?.partName}
                    role="merchant"
                />
            )}

            {/* MAIN CONTENT GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 min-w-0">

                {/* LEFT COLUMN: Request Intel */}
                <div className="lg:col-span-2 space-y-6">
                    {merchantPaymentCases.map((c: any) => {
                        const partName =
                            order.parts?.find(
                                (p: any) => String(p.id) === String(c.orderPartId),
                            )?.name || (c.orderPartId ? c.partName : undefined);
                        return (
                            <div key={`${c.type}-${c.id}`} className="space-y-2">
                                {merchantPaymentCases.length > 1 && partName && (
                                    <p className="text-xs font-black text-gold-500/80 px-1">
                                        {isAr ? `القطعة: ${partName}` : `Part: ${partName}`}
                                    </p>
                                )}
                                {isSettlementCase(c) ? (
                                    <MerchantSettlementPaymentCard
                                        caseRecord={c}
                                        role="MERCHANT"
                                        onSuccess={() => fetchCases('merchant')}
                                    />
                                ) : (
                                    <>
                                        {isShippingDueCase(c) && (
                                            <ShippingPaymentCard
                                                caseRecord={c}
                                                role="MERCHANT"
                                                onSuccess={() => fetchCases('merchant')}
                                            />
                                        )}
                                        {isAdjudicationFeeCase(c) && (
                                            <AdjudicationFeePaymentCard
                                                caseRecord={c}
                                                role="MERCHANT"
                                                onSuccess={() => fetchCases('merchant')}
                                            />
                                        )}
                                    </>
                                )}
                            </div>
                        );
                    })}

                    {/* Tab Navigation */}
                    <div className="flex gap-2 sm:gap-3 border-b border-white/10 pb-2 overflow-x-auto shrink-0 min-h-[44px] hide-scrollbar">
                        <button
                            onClick={() => setActiveTab('overview')}
                            className={`px-4 py-2 min-h-[44px] text-sm font-bold uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                                activeTab === 'overview' ? 'bg-gold-500 text-black' : 'text-white/50 hover:bg-white/5 hover:text-white'
                            }`}
                        >
                            {isAr ? 'نظرة عامة' : 'Overview'}
                        </button>
                        <button
                            onClick={() => setActiveTab('invoices')}
                            className={`px-4 py-2 text-sm font-bold uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
                                activeTab === 'invoices' ? 'bg-gold-500 text-black' : 'text-white/50 hover:bg-white/5 hover:text-white'
                            }`}
                        >
                            <FileText size={16} />
                            {isAr ? 'الفواتير' : 'Invoices'}
                        </button>
                        {shouldShowWaybillTab(order as any) && (
                            <button
                                onClick={() => setActiveTab('waybills')}
                                className={`px-4 py-2 text-sm font-bold uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
                                    activeTab === 'waybills' ? 'bg-gold-500 text-black' : 'text-white/50 hover:bg-white/5 hover:text-white'
                                }`}
                            >
                                <Truck size={16} />
                                {isAr ? 'البوليصة' : 'Waybills'}
                            </button>
                        )}
                    </div>

                    <div className={activeTab === 'invoices' ? 'block' : 'hidden'}>
                        <OrderInvoicesPanel 
                            orderId={order.id} 
                            role="MERCHANT" 
                            initialData={order.invoices}
                            highlightOfferId={deepLink.offerId}
                        />
                    </div>
                    <div className={activeTab === 'waybills' ? 'block' : 'hidden'}>
                        {shouldShowWaybillTab(order as any) && (
                            <OrderWaybillsPanel 
                                orderId={order.id} 
                                orderStatus={order.status} 
                                role="MERCHANT" 
                                initialData={order.shippingWaybills}
                                requestType={order.requestType}
                                orderNumber={order.orderNumber}
                                offers={order.offers}
                                shipmentBatches={order.shipmentBatches}
                            />
                        )}
                    </div>

                    <div className={activeTab === 'overview' ? 'space-y-6' : 'hidden'}>

                    {order.shipmentBatches?.length > 0 && (
                        <div className="space-y-3">
                            <h4 className="text-sm font-bold text-white/50 uppercase tracking-wider">
                                {isAr ? 'دفعات الشحن للطلب' : 'Order shipment batches'}
                            </h4>
                            {order.shipmentBatches.map((batch: { shipmentId: string }) => (
                                <ShipmentBatchCard
                                    key={batch.shipmentId}
                                    batch={batch as any}
                                    orderNumber={order.orderNumber}
                                    isAr={isAr}
                                />
                            ))}
                        </div>
                    )}

                    {/* Premium Warranty Protection Hub (2026) */}
                    {order.status === 'WARRANTY_ACTIVE' && order.warranty_end_at && (
                        <motion.div 
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                        >
                            <WarrantyProtectionCard order={order} role="merchant" />
                        </motion.div>
                    )}

                    <PartialShippingProgressCard order={order} isAr={isAr} />

                    {/* ★ Order Progress Tracker (Mirror of Customer View) */}
                    <GlassCard
                        className="p-0 overflow-hidden bg-[#1A1814] !border-white/5 !shadow-none no-entrance-anim"
                        enableHover={false}
                        enableBlur={false}
                    >
                        <div className="p-6">
                            {shouldShowVerificationBanner(
                                merchantAcceptedOffers.length > 0
                                    ? merchantTimelineStatus
                                    : order.status,
                            ) && (
                                <VerificationPhaseBanner
                                    className="mb-6"
                                    status={
                                        merchantAcceptedOffers.length > 0
                                            ? merchantTimelineStatus
                                            : order.status
                                    }
                                />
                            )}
                            <StatusTimeline
                                currentStatus={
                                    merchantAcceptedOffers.length > 0
                                        ? merchantTimelineStatus
                                        : order.status
                                }
                                fulfillmentSummary={
                                    merchantAcceptedOffers.length > 1
                                        ? merchantFulfillmentSummary
                                        : fulfillmentSummary
                                }
                                shipmentDeliverySummary={shipmentDeliverySummary}
                            />
                            {merchantAcceptedOffers.length > 0 &&
                                merchantTimelineStatus !== order.status &&
                                ['PREPARATION', 'DELAYED_PREPARATION', 'PREPARED'].includes(order.status) && (
                                    <p className="mt-4 text-center text-xs text-white/45 px-4 leading-relaxed">
                                        {isAr
                                            ? 'شريط التقدم يعرض قطعك فقط. حالة الطلب العامة قد تتأخر إذا كانت هناك قطع من تجار آخرين.'
                                            : 'Progress reflects your parts only. Overall order status may lag while other merchants finish their parts.'}
                                    </p>
                                )}
                        </div>
                        {['SHIPPED', 'PARTIALLY_SHIPPED', 'PARTIALLY_DELIVERED', 'PREPARATION', 'READY_FOR_SHIPPING', 'DELIVERED', 'COMPLETED', 'DISPUTED', 'RETURNED', 'RETURN_REQUESTED', 'RETURN_APPROVED', 'REFUNDED', 'WARRANTY_ACTIVE', 'WARRANTY_EXPIRED'].includes(order.status) && shipment && (
                            <div className="border-t border-white/5 pt-6 mt-2 px-6 pb-6 shadow-inner">
                                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                    <Truck className="text-gold-500" size={20} />
                                    {isAr ? 'تتبع الشحنة' : 'Shipment Tracking'}
                                </h3>
                                {/* Meta Info */}
                                <div className="flex flex-wrap gap-4 items-center justify-between bg-white/5 p-4 rounded-xl border border-white/10 mb-6">
                                    <div>
                                        <p className="text-sm text-white/50">{isAr ? 'رقم التتبع' : 'Tracking Num'}</p>
                                        <p className="font-mono font-bold text-lg text-gold-400">{shipment.trackingNumber || 'PENDING'}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-white/50">{isAr ? 'الشركة الناقلة' : 'Carrier'}</p>
                                        <p className="font-bold text-white flex items-center gap-2">
                                            <Truck size={16} />
                                            {shipment.carrier || (isAr ? 'تشليح السريعة' : 'Tashleh Express')}
                                        </p>
                                    </div>
                                    {shipment.trackingLink && (
                                        <a 
                                            href={shipment.trackingLink} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 px-4 py-2 bg-gold-500/10 hover:bg-gold-500 text-gold-400 hover:text-black border border-gold-500/20 rounded-lg font-bold text-sm transition-all"
                                        >
                                            <ExternalLink size={16} />
                                            {isAr ? 'تتبع' : 'Track'}
                                        </a>
                                    )}
                                </div>
                                <ShipmentTracker status={shipment.status} />
                            </div>
                        )}
                    </GlassCard>

                    {/* Vehicle Information Card */}
                    <GlassCard className="p-6">
                        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <Car className="text-gold-500" size={24} />
                            {isAr ? 'تفاصيل المركبة' : 'Vehicle Information'}
                        </h2>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-[#151310] p-4 rounded-xl border border-white/5">
                                <p className="text-white/40 text-xs mb-1">{isAr ? 'الشركة المصنعة' : 'Make'}</p>
                                <p className="text-white font-bold">{order.vehicle?.make || order.car}</p>
                            </div>
                            <div className="bg-[#151310] p-4 rounded-xl border border-white/5">
                                <p className="text-white/40 text-xs mb-1">{isAr ? 'الموديل' : 'Model'}</p>
                                <p className="text-white font-bold">{order.vehicle?.model || '-'}</p>
                            </div>
                            <div className="bg-[#151310] p-4 rounded-xl border border-white/5">
                                <p className="text-white/40 text-xs mb-1">{isAr ? 'سنة الصنع' : 'Year'}</p>
                                <p className="text-white font-bold">{order.vehicle?.year || '-'}</p>
                            </div>
                            <div className="bg-[#151310] p-4 rounded-xl border border-white/5">
                                <p className="text-white/40 text-xs mb-1 font-mono">VIN</p>
                                <p className="text-white font-bold font-mono text-sm">{order.vehicle?.vin || order.vin || '-'}</p>
                            </div>
                        </div>
                    </GlassCard>

                    {/* Preferences & Delivery Form */}
                    <GlassCard className="p-6">
                        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <Settings className="text-gold-500" size={24} />
                            {isAr ? 'تفضيلات العميل' : 'Customer Preferences'}
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-[#151310] p-4 rounded-xl border border-white/5 flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-gold-500/10 flex items-center justify-center text-gold-500">
                                    <Monitor size={18} />
                                </div>
                                <div>
                                    <p className="text-white/40 text-xs mb-0.5">{isAr ? 'حالة القطعة' : 'Condition'}</p>
                                    <p className="text-sm font-bold text-white">{order.conditionPref === 'new' ? (isAr ? 'جديد (وكالة)' : 'New Only') : (isAr ? 'مستعمل (تشليح)' : 'Used Only')}</p>
                                </div>
                            </div>

                            <div className="bg-[#151310] p-4 rounded-xl border border-white/5 flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-gold-500/10 flex items-center justify-center text-gold-500">
                                    <Truck size={18} />
                                </div>
                                <div>
                                    <p className="text-white/40 text-xs mb-0.5">{isAr ? 'طريقة الشحن' : 'Shipping'}</p>
                                    <p className="text-sm font-bold text-white">
                                        {order.shippingType === 'combined'
                                            ? (isAr ? '(عدة قطع) تجميع الطلبات' : '(Multiple) Combined')
                                            : ((order.parts && order.parts.length > 1) || order.requestType === 'multiple'
                                                ? (isAr ? '(عدة قطع) كل طلب فى شحنه لوحده' : '(Multiple) Separate')
                                                : (isAr ? '(قطعة واحدة) شحن كل قطعة لوحدها' : '(Single) Separate')
                                            )}
                                    </p>
                                    <p className="text-xs text-gold-400 mt-1">
                                        {isAr ? 'دولة التوصيل: ' : 'Delivery country: '}
                                        {shippingCountryLabel(order.destinationCountry, isAr)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </GlassCard>

                    {/* Store Instructions Section */}
                    <GlassCard className="p-6 overflow-hidden relative border-gold-500/10 bg-[#1A1814]">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500/50 via-gold-500/50 to-green-500/50" />
                        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <ShieldCheck className="text-gold-500" size={24} />
                            {t.dashboard.merchant.marketplace.instructions.title}
                        </h2>
                        
                        <div className="grid md:grid-cols-2 gap-6">
                            {/* Forbidden Section */}
                            <div className="bg-red-500/5 border border-red-500/10 rounded-2xl p-5 space-y-4">
                                <div className="flex items-center gap-2 text-red-400 font-bold mb-2">
                                    <XCircle size={20} />
                                    <span>{t.dashboard.merchant.marketplace.instructions.forbidden.title}</span>
                                </div>
                                <ul className="space-y-3">
                                    {t.dashboard.merchant.marketplace.instructions.forbidden.items.map((item: string, i: number) => (
                                        <li key={i} className="flex items-start gap-2 text-sm text-white/70">
                                            <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {/* Mandatory Section */}
                            <div className="bg-green-500/5 border border-green-500/10 rounded-2xl p-5 space-y-4">
                                <div className="flex items-center gap-2 text-green-400 font-bold mb-2">
                                    <CheckCircle2 size={20} />
                                    <span>{t.dashboard.merchant.marketplace.instructions.mandatory.title}</span>
                                </div>
                                <ul className="space-y-3">
                                    {t.dashboard.merchant.marketplace.instructions.mandatory.items.map((item: string, i: number) => (
                                        <li key={i} className="flex items-start gap-2 text-sm text-white/70">
                                            <div className="w-1.5 h-1.5 rounded-full bg-green-400 mt-1.5 shrink-0" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </GlassCard>

                    {/* Parts List */}
                    <div className="space-y-4">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            <Box className="text-gold-500" size={24} />
                            {isAr ? 'القطع المطلوبة' : 'Requested Parts'}
                        </h2>

                        {order.parts && order.parts.length > 0 ? (
                            order.parts.map((part: any, idx: number) => {
                                    const partOffer = getPartOfferEnriched(part.id);
                                    const hasOffer = !!partOffer;
                                    const isAwardedToOther = awardedToOthers.get(part.id);

                                    return (
                                        <GlassCard key={part.id} className={`p-6 relative overflow-hidden transition-all ${hasOffer ? 'border-green-500/30 bg-green-500/[0.02]' : ''} ${isAwardedToOther ? 'opacity-75 grayscale-[0.5]' : 'hover:border-gold-500/20'}`}>
                                            {isAwardedToOther && (
                                                <div className="absolute top-2 right-2 z-20">
                                                    <div className="bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-1 rounded text-[10px] font-bold backdrop-blur-md animate-in zoom-in duration-300 uppercase tracking-tighter">
                                                        {isAr ? 'تم الاختيار من تاجر آخر' : 'Awarded to Another'}
                                                    </div>
                                                </div>
                                            )}
                                        {/* Numerator */}
                                        <div className={`absolute top-0 ${isAr ? 'right-0 rounded-bl-xl' : 'left-0 rounded-br-xl'} ${hasOffer ? 'bg-green-500/10' : 'bg-white/5'} px-3 py-1 border-b ${isAr ? 'border-l' : 'border-r'} ${hasOffer ? 'border-green-500/20' : 'border-white/10'} text-xs font-mono ${hasOffer ? 'text-green-400' : 'text-white/40'}`}>
                                            {hasOffer ? <CheckCircle2 size={14} className="inline mr-1" /> : null}{idx + 1}
                                        </div>

                                        {/* Offer Status Badge */}
                                        {hasOffer && (
                                            <div className={`absolute top-0 ${isAr ? 'left-0 rounded-br-xl' : 'right-0 rounded-bl-xl'} bg-green-500/10 px-3 py-1 border-b ${isAr ? 'border-r' : 'border-l'} border-green-500/20`}>
                                                <span className="text-xs font-bold text-green-400 flex items-center gap-1">
                                                    <CheckCircle2 size={12} />
                                                    {isAr ? 'عرض مقدم' : 'Offer Submitted'}
                                                </span>
                                            </div>
                                        )}

                                        {(partDeletionCounts[part.id] > 0 || blockedPartIds.includes(part.id)) && (
                                            <div className="mt-8 mb-1 flex flex-wrap gap-2">
                                                {partDeletionCounts[part.id] > 0 && (
                                                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-orange-500/10 text-orange-300 border border-orange-500/20">
                                                        {isAr
                                                            ? `حذف على هذه القطعة: ${partDeletionCounts[part.id]}`
                                                            : `Deletions on this part: ${partDeletionCounts[part.id]}`}
                                                    </span>
                                                )}
                                                {blockedPartIds.includes(part.id) && (
                                                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                                        {isAr
                                                            ? 'تم إلغاء عرض سابق على هذه القطعة'
                                                            : 'A previous offer on this part was cancelled'}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <div className="mt-4 flex flex-col md:flex-row gap-6">

                                            {/* Media Preview Area */}
                                            <div className="w-full md:w-48 shrink-0">
                                                {part.video ? (
                                                    <div className="aspect-video md:aspect-square rounded-xl overflow-hidden bg-black/50 border border-white/10 relative group">
                                                        <video
                                                            src={part.video}
                                                            className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                                                            controls
                                                            controlsList="nodownload"
                                                        />
                                                    </div>
                                                ) : toDisplayImageUrls(part.images).length > 0 ? (
                                                    <div
                                                        onClick={() => handleOpenLightbox(toDisplayImageUrls(part.images), 0)}
                                                        className="aspect-square rounded-xl overflow-hidden bg-black/50 border border-white/10 relative group cursor-pointer"
                                                    >
                                                        <img src={toDisplayImageUrls(part.images)[0]} alt={part.name || 'Part image'} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                                        {toDisplayImageUrls(part.images).length > 1 && (
                                                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <span className="text-white font-medium bg-black/50 px-3 py-1 rounded-full text-sm backdrop-blur-md">
                                                                    +{toDisplayImageUrls(part.images).length - 1} {isAr ? 'صور أخرى' : 'more'}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : toDisplayImageUrls(order.partImages).length > 0 ? (
                                                    <div
                                                        onClick={() => handleOpenLightbox(toDisplayImageUrls(order.partImages), 0)}
                                                        className="aspect-square rounded-xl overflow-hidden bg-black/50 border border-white/10 relative group cursor-pointer"
                                                    >
                                                        <img src={toDisplayImageUrls(order.partImages)[0]} alt={part.name || 'Part image'} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                                        {toDisplayImageUrls(order.partImages).length > 1 && (
                                                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <span className="text-white font-medium bg-black/50 px-3 py-1 rounded-full text-sm backdrop-blur-md">
                                                                    +{toDisplayImageUrls(order.partImages).length - 1} {isAr ? 'صور أخرى' : 'more'}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="aspect-square rounded-xl bg-white/5 border border-white/10 flex flex-col items-center justify-center text-white/20">
                                                        <Box size={32} className="mb-2" />
                                                        <span className="text-xs">{isAr ? 'لا توجد صور' : 'No images'}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Content Area */}
                                            <div className="flex-1">
                                                <div className="flex flex-wrap items-center gap-2 mb-2">
                                                    <h3 className="text-lg font-bold text-white">{part.name || order.part}</h3>
                                                    {part.shippingClass && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-gold-500/30 bg-gold-500/10 text-gold-300 text-[10px] font-bold">
                                                            <Truck size={10} className="shrink-0" />
                                                            {isAr ? 'نوع الشحن:' : 'Ship:'}{' '}
                                                            {shippingClassShortLabel(part.shippingClass, isAr)}
                                                        </span>
                                                    )}
                                                    {hasOffer && (() => {
                                                        const meta = partResolutionByOfferId.get(partOffer.id);
                                                        const openCase = cases.some(
                                                            (c) =>
                                                                String(c.orderId) === String(orderId) &&
                                                                (c.type === 'return' || c.type === 'dispute') &&
                                                                ![
                                                                    'RESOLVED',
                                                                    'CLOSED',
                                                                    'CANCELLED',
                                                                    'REFUNDED',
                                                                ].includes(c.status) &&
                                                                (String(c.offerId || '') ===
                                                                    String(partOffer.id) ||
                                                                    String(c.orderPartId || '') ===
                                                                        String(part.id)),
                                                        );
                                                        const hasOpenCase = Boolean(
                                                            meta?.hasOpenCase || openCase,
                                                        );
                                                        const resolutionLocked = Boolean(
                                                            meta?.resolutionLocked ??
                                                                partOffer.resolutionLocked,
                                                        );
                                                        const fulfillmentStatus =
                                                            meta?.fulfillmentStatus ??
                                                            partOffer.fulfillmentStatus;
                                                        if (
                                                            !hasOpenCase &&
                                                            !(
                                                                resolutionLocked &&
                                                                fulfillmentStatus !== 'COMPLETED'
                                                            )
                                                        ) {
                                                            return null;
                                                        }
                                                        return (
                                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                                                hasOpenCase
                                                                    ? 'bg-red-500/10 text-red-400 border-red-500/30'
                                                                    : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                                            }`}>
                                                                <AlertTriangle size={10} />
                                                                {hasOpenCase
                                                                    ? (isAr ? 'نزاع/إرجاع' : 'Open case')
                                                                    : (isAr ? 'مقفل' : 'Locked')}
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                                <p className="text-white/60 text-sm mb-4 leading-relaxed">{part.description || order.partDescription || (isAr ? 'لا توجد تفاصيل إضافية للقطعة المحددة.' : 'No additional details provided.')}</p>

                                                {/* Offer restricted by admin: shipping-type mismatch not resolved before bidding closed */}
                                                {!hasOffer && restrictedOffers.some((r) => r.orderPartId === part.id) && (
                                                    <div className="mb-3 p-3 sm:p-4 rounded-xl border border-red-500/30 bg-red-500/10 flex flex-col sm:flex-row items-start gap-3 min-w-0">
                                                        <div className="p-2 rounded-full bg-red-500/20 text-red-400 shrink-0">
                                                            <ShieldAlert size={18} />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-sm font-bold text-red-300 mb-1">
                                                                {isAr ? 'تم تقييد هذا العرض من الإدارة' : 'This offer was restricted by administration'}
                                                            </p>
                                                            <p className="text-xs text-white/70 leading-relaxed break-words">
                                                                {isAr
                                                                    ? 'تم تقييد هذا العرض من الإدارة بسبب اختلاف نوع الشحن بين المتجر والعميل. يمكنك إعادة التقديم مرة أخرى في حال طلب العميل القطع.'
                                                                    : 'This offer was restricted by administration due to a shipping-type mismatch between the store and the customer. You may submit again if the customer requests the parts.'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Offer held while admin decides on a shipping-type mismatch */}
                                                {hasOffer && String(partOffer.shippingReviewStatus || '').toUpperCase() === 'PENDING' && (
                                                    <div className="mb-3 px-3 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-2 min-w-0">
                                                        <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                                                        <span className="text-xs font-bold text-amber-300 leading-relaxed break-words">
                                                            {isAr
                                                                ? 'قيد مراجعة الإدارة: اختلاف نوع الشحن مع العميل'
                                                                : 'Under admin review: shipping-type mismatch with the customer'}
                                                        </span>
                                                    </div>
                                                )}

                                                {/* Your Offer Summary for this part */}
                                                {hasOffer && (
                                                    <div className="mt-3 p-3 bg-green-500/5 rounded-xl border border-green-500/15">
                                                        <h4 className="text-xs font-bold text-green-400 mb-2 flex items-center gap-1.5">
                                                            <DollarSign size={14} />
                                                            {isAr ? 'عرضك على هذه القطعة' : 'Your Offer on this Part'}
                                                        </h4>
                                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                                                            <div className="bg-black/20 rounded-lg px-2 py-1.5">
                                                                <span className="text-[10px] text-white/40 block">{isAr ? 'رقم العرض' : 'Offer No.'}</span>
                                                                <span className="text-sm font-bold text-white font-mono tracking-tight">{partOffer.offerNumber || '---'}</span>
                                                            </div>
                                                            <div className="bg-black/20 rounded-lg px-2 py-1.5">
                                                                <span className="text-[10px] text-white/40 block">{isAr ? 'رقم المتجر' : 'Store ID'}</span>
                                                                <span className="text-sm font-bold text-white font-mono tracking-tight">{partOffer.storeCode || '---'}</span>
                                                            </div>
                                                            <div className="bg-black/20 rounded-lg px-2 py-1.5">
                                                                <span className="text-[10px] text-white/40 block">{isAr ? 'تاريخ التقديم' : 'Submitted'}</span>
                                                                <span className="text-sm font-bold text-white">
                                                                    {partOffer.submittedAt ? new Date(partOffer.submittedAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' }) : '---'}
                                                                </span>
                                                            </div>
                                                            <div className="bg-black/20 rounded-lg px-2 py-1.5">
                                                                <span className="text-[10px] text-white/40 block">{isAr ? 'سعر القطعة' : 'Part Price'}</span>
                                                                <span className="text-sm font-bold text-gold-400">AED {
                                                                    Number(partOffer.unitPrice || 0).toLocaleString()
                                                                }</span>
                                                            </div>
                                                            {partOffer.condition && (
                                                                <div className="bg-black/20 rounded-lg px-2 py-1.5">
                                                                    <span className="text-[10px] text-white/40 block">{isAr ? 'الحالة' : 'Condition'}</span>
                                                                    <span className="text-sm font-bold text-white uppercase">{getConditionText(partOffer.condition)}</span>
                                                                </div>
                                                            )}
                                                            {partOffer.weight && Number(partOffer.weight) > 0 && (
                                                                <div className="bg-black/20 rounded-lg px-2 py-1.5 truncate">
                                                                    <span className="text-[10px] text-white/40 block">{isAr ? 'الوزن' : 'Weight'}</span>
                                                                    <span className="text-sm font-bold text-white">{partOffer.weight} {offersT?.units?.kg || 'kg'}</span>
                                                                </div>
                                                            )}
                                                            {partOffer.cylinders && (
                                                                <div className="bg-black/20 rounded-lg px-2 py-1.5 truncate border border-gold-500/20">
                                                                    <span className="text-[10px] text-gold-400 block font-bold">{isAr ? 'السلندرات' : 'Cylinders'}</span>
                                                                    <span className="text-sm font-bold text-white">{partOffer.cylinders}</span>
                                                                </div>
                                                            )}
                                                            {partOffer.partType && (
                                                                <div className="bg-black/20 rounded-lg px-2 py-1.5 truncate">
                                                                    <span className="text-[10px] text-white/40 block">{isAr ? 'النوع' : 'Type'}</span>
                                                                    <span className="text-sm font-bold text-white">{offersT?.partTypes?.[(partOffer.partType || 'standard').toLowerCase()] || partOffer.partType || (isAr ? 'شحن قياسي' : 'Standard')}</span>
                                                                </div>
                                                            )}
                                                            {partOffer.warranty && (
                                                                <div className="bg-black/20 rounded-lg px-2 py-1.5 truncate">
                                                                    <span className="text-[10px] text-white/40 block">{isAr ? 'الضمان' : 'Warranty'}</span>
                                                                    <span className="text-sm font-bold text-white">{getWarrantyText(partOffer.warranty)}</span>
                                                                </div>
                                                            )}
                                                            {partOffer.fulfillmentStatus && String(partOffer.status).toLowerCase() === 'accepted' && (() => {
                                                                const partVerificationDoc = getVerificationDocForOffer(
                                                                    order?.verificationDocuments,
                                                                    partOffer.id,
                                                                );
                                                                const isPartCancelled =
                                                                    String(partOffer.fulfillmentStatus || '').toUpperCase() ===
                                                                    'CANCELLED';
                                                                const isPartRejected =
                                                                    !isPartCancelled &&
                                                                    merchantOfferNeedsCorrection(
                                                                        partOffer.fulfillmentStatus,
                                                                        partVerificationDoc,
                                                                        order?.status,
                                                                        getServerNowMs(),
                                                                    );
                                                                const isPartVerified =
                                                                    !isPartCancelled &&
                                                                    getFulfillmentRank(partOffer.fulfillmentStatus) >=
                                                                        getFulfillmentRank('VERIFICATION_SUCCESS');
                                                                const isPartInReview =
                                                                    !isPartCancelled &&
                                                                    merchantOfferVerificationPending(
                                                                        partOffer.fulfillmentStatus,
                                                                        order?.status,
                                                                        partVerificationDoc,
                                                                    );
                                                                const isPartInCorrection =
                                                                    !isPartCancelled &&
                                                                    !fulfillmentLocked &&
                                                                    !isPartVerified &&
                                                                    (merchantOfferNeedsCorrection(
                                                                        partOffer.fulfillmentStatus,
                                                                        partVerificationDoc,
                                                                        order?.status,
                                                                    ) ||
                                                                        isCorrectionFamilyOrderStatus(order?.status));
                                                                return (
                                                                <div className={`rounded-lg px-2 py-1.5 border col-span-2 sm:col-span-3 ${
                                                                    isPartCancelled || isPartRejected || isPartInCorrection
                                                                        ? 'bg-red-500/10 border-red-500/25'
                                                                        : isPartInReview
                                                                        ? 'bg-amber-500/10 border-amber-500/25'
                                                                        : isPartVerified
                                                                          ? 'bg-green-500/10 border-green-500/25'
                                                                          : 'bg-blue-500/10 border-blue-500/20'
                                                                }`}>
                                                                    <span className={`text-[10px] block font-bold flex items-center gap-1 ${
                                                                        isPartCancelled || isPartRejected || isPartInCorrection
                                                                            ? 'text-red-400'
                                                                            : isPartInReview
                                                                            ? 'text-amber-400'
                                                                            : isPartVerified
                                                                              ? 'text-green-400'
                                                                              : 'text-blue-400'
                                                                    }`}>
                                                                        {(isPartCancelled || isPartRejected || isPartInCorrection) && <XCircle size={12} />}
                                                                        {isPartInReview && <Clock size={12} />}
                                                                        {isPartVerified && <CheckCircle2 size={12} />}
                                                                        {isAr ? 'حالة التجهيز' : 'Fulfillment'}
                                                                    </span>
                                                                    <span className="text-sm font-bold text-white">
                                                                        {isPartCancelled
                                                                            ? (isAr ? 'ملغى' : 'Cancelled')
                                                                            : isPartRejected
                                                                            ? (isAr ? 'مرفوض — مطلوب إعادة التوثيق' : 'Rejected — re-verify required')
                                                                            : getMerchantFulfillmentDisplayLabel(
                                                                                  partOffer.fulfillmentStatus,
                                                                                  order?.status,
                                                                                  isAr,
                                                                                  { requestType: order?.requestType },
                                                                              )}
                                                                    </span>
                                                                    {isPartRejected && partVerificationDoc?.adminRejectionReason && (
                                                                        <p className="text-[11px] text-red-300/90 mt-1 line-clamp-2">
                                                                            {partVerificationDoc.adminRejectionReason}
                                                                        </p>
                                                                    )}
                                                                    {order.requestType === 'multiple' &&
                                                                        !isPartCancelled && (
                                                                        <div className="mt-2">
                                                                            <CartShipmentBadge
                                                                                offer={partOffer}
                                                                                order={order}
                                                                                allOffers={order.offers || []}
                                                                                inAssemblyCart={!partOffer.shippedFromCart}
                                                                                isAr={isAr}
                                                                            />
                                                                        </div>
                                                                    )}
                                                                    {order.requestType === 'multiple' && (
                                                                        <PartShipmentStatus
                                                                            className="mt-2"
                                                                            shipments={order.shipments as any}
                                                                            orderPartId={partOffer.orderPartId}
                                                                            cartShipmentId={partOffer.cartShipmentId}
                                                                            fulfillmentStatus={partOffer.fulfillmentStatus}
                                                                            isAr={isAr}
                                                                        />
                                                                    )}
                                                                </div>
                                                                );
                                                            })()}
                                                            {(() => {
                                                                const partShipmentStatus =
                                                                    order.requestType === 'multiple'
                                                                        ? resolvePartShipment(order.shipments as any, {
                                                                              orderPartId: partOffer.orderPartId,
                                                                              cartShipmentId: partOffer.cartShipmentId,
                                                                          })?.status
                                                                        : undefined;
                                                                const logistics = getMerchantPartLogisticsLabel({
                                                                    order,
                                                                    partOffer,
                                                                    shipmentStatus: partShipmentStatus ?? shipment?.status,
                                                                    isAr,
                                                                });
                                                                if (!logistics.show) return null;
                                                                return (
                                                                    <div className="bg-gold-500/10 rounded-lg px-2 py-1.5 border border-gold-500/20 flex flex-col justify-center animate-in zoom-in duration-500">
                                                                        <span className="text-[10px] text-gold-400 block font-bold uppercase tracking-tighter">{logistics.title}</span>
                                                                        <span className="text-[11px] font-black text-white flex items-center gap-1">
                                                                            <Box size={10} className="text-gold-400" />
                                                                            {logistics.value}
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })()}
                                                            {partOffer.cartShipmentId && (() => {
                                                                const batchMates = (order?.offers || []).filter(
                                                                    (o: { id: string; cartShipmentId?: string }) =>
                                                                        o.cartShipmentId === partOffer.cartShipmentId &&
                                                                        o.id !== partOffer.id,
                                                                );
                                                                if (!batchMates.length) return null;
                                                                const names = batchMates.map((o: { orderPartId?: string; partName?: string }) => {
                                                                    const p = order?.parts?.find((pp: { id: string }) => pp.id === o.orderPartId);
                                                                    return p?.name || o.partName || (isAr ? 'قطعة' : 'Part');
                                                                });
                                                                return (
                                                                    <div className="col-span-2 sm:col-span-3 rounded-lg px-3 py-2 bg-blue-500/10 border border-blue-500/25 text-xs text-blue-200">
                                                                        <span className="font-bold block mb-1">
                                                                            {isAr ? 'مشمول في شحنة مجمعة مع:' : 'Grouped in one shipment with:'}
                                                                        </span>
                                                                        <span>{names.join(isAr ? ' · ' : ', ')}</span>
                                                                        <span className="block text-[10px] text-white/30 font-mono mt-1">
                                            #{String(partOffer.cartShipmentId).slice(0, 8)}
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })()}
                                                        </div>

                                                        {partOffer && String(partOffer.status).toLowerCase() === 'accepted' && (
                                                            <div className="mt-4 flex flex-wrap gap-2">
                                                                {fulfillmentLocked && (
                                                                    <span className="px-4 py-2 rounded-lg text-xs font-bold bg-red-500/10 text-red-300 border border-red-500/25 flex items-center gap-1.5">
                                                                        <AlertTriangle size={14} />
                                                                        {isAr
                                                                            ? 'تم الإلغاء — لا يمكن إعادة التوثيق'
                                                                            : 'Cancelled — re-verification is not allowed'}
                                                                    </span>
                                                                )}
                                                                {!fulfillmentLocked &&
                                                                    normalizeOfferFulfillmentStatus(partOffer.fulfillmentStatus) === 'AWAITING_PAYMENT' &&
                                                                    !((order?.payments || []) as Array<{ status?: string; offerId?: string }>).some(
                                                                        (p) =>
                                                                            String(p.offerId) === String(partOffer.id) &&
                                                                            String(p.status || '').toUpperCase() === 'SUCCESS',
                                                                    ) &&
                                                                    !((partOffer as any).payments as Array<{ status?: string }> | undefined)?.some(
                                                                        (p) => String(p.status || '').toUpperCase() === 'SUCCESS',
                                                                    ) && (
                                                                    <span className="px-4 py-2 rounded-lg text-xs font-bold bg-orange-500/10 text-orange-300 border border-orange-500/25 flex items-center gap-1.5">
                                                                        <DollarSign size={14} />
                                                                        {isAr ? 'مقفل — بانتظار دفع العميل' : 'Locked — awaiting customer payment'}
                                                                    </span>
                                                                )}
                                                                {!fulfillmentLocked &&
                                                                    normalizeOfferFulfillmentStatus(partOffer.fulfillmentStatus) === 'IN_PREPARATION' &&
                                                                    isOfferDelayedPrepExpired(
                                                                        partOffer as { delayedPreparationDeadlineAt?: string | null },
                                                                        getServerNowMs(),
                                                                    ) && (
                                                                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200 text-xs font-black">
                                                                        <Loader2 size={14} className="animate-spin" />
                                                                        {isAr
                                                                            ? 'انتهت المهلة — جارٍ إلغاء القطعة واسترجاع المبلغ'
                                                                            : 'Deadline ended — part is being cancelled & refunded'}
                                                                    </span>
                                                                )}
                                                                {merchantCanMarkPrepared(
                                                                    partOffer.fulfillmentStatus,
                                                                    order?.status,
                                                                    partOffer as { delayedPreparationDeadlineAt?: string | null },
                                                                    getServerNowMs(),
                                                                ) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setPrepareTarget({ id: String(partOffer.id), name: getMerchantOfferPartName(partOffer as any) });
                                                                            setIsPrepareDialogOpen(true);
                                                                        }}
                                                                        className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-500 hover:bg-blue-400 text-white border border-blue-500/30"
                                                                    >
                                                                        {isAr ? 'تأكيد تجهيز هذه القطعة' : 'Mark this part prepared'}
                                                                    </button>
                                                                )}
                                                                {merchantOfferVerificationPending(
                                                                    partOffer.fulfillmentStatus,
                                                                    order?.status,
                                                                    getVerificationDocForOffer(
                                                                        order?.verificationDocuments,
                                                                        partOffer.id,
                                                                    ),
                                                                ) && (
                                                                    <span className="px-4 py-2 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-300 border border-amber-500/25 flex items-center gap-1.5">
                                                                        <Clock size={14} />
                                                                        {isAr ? 'التوثيق قيد مراجعة الإدارة' : 'Verification under admin review'}
                                                                    </span>
                                                                )}
                                                                {!fulfillmentLocked &&
                                                                    (() => {
                                                                        void govTick;
                                                                        const nowMs = getServerNowMs();
                                                                        const partDoc = getVerificationDocForOffer(
                                                                            order?.verificationDocuments,
                                                                            partOffer.id,
                                                                        );
                                                                        if (
                                                                            merchantOfferCorrectionExpiredPendingCancel(
                                                                                partOffer.fulfillmentStatus,
                                                                                partDoc,
                                                                                order?.status,
                                                                                nowMs,
                                                                            )
                                                                        ) {
                                                                            return (
                                                                                <span className="px-4 py-2 rounded-lg text-xs font-bold bg-red-500/10 text-red-300 border border-red-500/25 flex items-center gap-1.5">
                                                                                    <Loader2 size={14} className="animate-spin" />
                                                                                    {isAr
                                                                                        ? 'انتهت المهلة — جاري إلغاء القطعة'
                                                                                        : 'Deadline ended — cancelling part'}
                                                                                </span>
                                                                            );
                                                                        }
                                                                        const showRematchBanner =
                                                                            merchantOfferNeedsCorrection(
                                                                                partOffer.fulfillmentStatus,
                                                                                partDoc,
                                                                                order?.status,
                                                                                nowMs,
                                                                            ) ||
                                                                            (isCorrectionFamilyOrderStatus(order?.status) &&
                                                                                String(order?.status).toUpperCase() !==
                                                                                    'CORRECTION_SUBMITTED' &&
                                                                                getFulfillmentRank(partOffer.fulfillmentStatus) <
                                                                                    getFulfillmentRank('VERIFICATION_SUCCESS'));
                                                                        if (!showRematchBanner) return null;
                                                                        return (
                                                                            <div className="w-full min-w-0 flex flex-col sm:flex-row sm:items-center gap-2">
                                                                                <span className="px-4 py-2 rounded-lg text-xs font-bold bg-red-500/10 text-red-300 border border-red-500/25 flex items-center gap-1.5 w-full sm:w-auto min-h-[40px]">
                                                                                    <AlertTriangle size={14} />
                                                                                    {isAr
                                                                                        ? 'مطلوب إعادة التوثيق — فترة التصحيح'
                                                                                        : 'Correction required — rematch'}
                                                                                </span>
                                                                            </div>
                                                                        );
                                                                    })()}
                                                                {!fulfillmentLocked &&
                                                                    String(order?.status).toUpperCase() ===
                                                                    'CORRECTION_SUBMITTED' &&
                                                                    getFulfillmentRank(partOffer.fulfillmentStatus) <
                                                                        getFulfillmentRank('VERIFICATION_SUCCESS') && (
                                                                    <span className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-500/10 text-blue-300 border border-blue-500/25 flex items-center gap-1.5">
                                                                        <Clock size={14} />
                                                                        {isAr
                                                                            ? 'تم إرسال التصحيح — بانتظار المراجعة'
                                                                            : 'Correction submitted — awaiting review'}
                                                                    </span>
                                                                )}
                                                                {(() => {
                                                                    void govTick;
                                                                    const nowMs = getServerNowMs();
                                                                    const partDoc = getVerificationDocForOffer(
                                                                        order?.verificationDocuments,
                                                                        partOffer.id,
                                                                    );
                                                                    // Rematch CTA only while correction window is open.
                                                                    if (
                                                                        !merchantOfferNeedsCorrection(
                                                                            partOffer.fulfillmentStatus,
                                                                            partDoc,
                                                                            order?.status,
                                                                            nowMs,
                                                                        )
                                                                    ) {
                                                                        return null;
                                                                    }
                                                                    return (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setVerificationOfferId(partOffer.id);
                                                                                setShowVerificationForm(true);
                                                                            }}
                                                                            className="px-4 py-2 rounded-lg text-xs font-bold bg-red-600/90 hover:bg-red-500 text-white border border-red-500/30 flex items-center gap-1.5"
                                                                        >
                                                                            <AlertTriangle size={14} />
                                                                            {isAr ? 'إعادة التوثيق' : 'Re-verify'}
                                                                        </button>
                                                                    );
                                                                })()}
                                                                {merchantCanSubmitVerification(partOffer.fulfillmentStatus, order?.status) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setVerificationOfferId(partOffer.id);
                                                                            setShowVerificationForm(true);
                                                                        }}
                                                                        className="px-4 py-2 rounded-lg text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30"
                                                                    >
                                                                        {isAr ? 'توثيق هذه القطعة' : 'Verify this part'}
                                                                    </button>
                                                                )}
                                                                {merchantCanRequestReadyForShipping(partOffer.fulfillmentStatus, order?.status) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRequestShipping(partOffer.id)}
                                                                        disabled={isRequestingShipping}
                                                                        className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600/90 hover:bg-teal-500 text-white border border-teal-500/30 disabled:opacity-50"
                                                                    >
                                                                        {isAr ? 'تسليم للإدارة' : 'Handover to admin'}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}

                                                        <PartPreparationAlert
                                                            order={order}
                                                            fulfillmentStatus={partOffer.fulfillmentStatus}
                                                            offer={partOffer as any}
                                                            isAr={isAr}
                                                            className="mt-3"
                                                        />

                                                        <PartCorrectionStatus
                                                            isAr={isAr}
                                                            compact
                                                            className="mt-3"
                                                            fulfillmentStatus={partOffer.fulfillmentStatus}
                                                            orderStatus={order?.status}
                                                            verificationDocuments={order?.verificationDocuments}
                                                            offerId={partOffer.id}
                                                            orderCorrectionDeadlineAt={order?.correctionDeadlineAt}
                                                        />

                                                        {order?.requestType === 'multiple' && (
                                                            <PartAssemblyCartTimer
                                                                className="mt-3"
                                                                role="merchant"
                                                                isAr={isAr}
                                                                deadlineAt={
                                                                    partResolutionByOfferId.get(partOffer.id)
                                                                        ?.assemblyCartExpiresAt
                                                                }
                                                            />
                                                        )}

                                                        {order?.requestType === 'multiple' && (
                                                            <PartReturnWindowCard
                                                                readOnly
                                                                className="mt-3"
                                                                isAr={isAr}
                                                                offer={buildPartReturnWindowOffer(
                                                                    partOffer as any,
                                                                    { id: part.id, name: part.name },
                                                                    partResolutionByOfferId.get(partOffer.id),
                                                                )}
                                                            />
                                                        )}

                                                        {(() => {
                                                            const meta = partResolutionByOfferId.get(partOffer.id);
                                                            const warrantyEndAt =
                                                                (typeof meta?.warrantyEndAt === 'string'
                                                                    ? meta.warrantyEndAt
                                                                    : null) ||
                                                                partOffer.warrantyEndAt ||
                                                                null;
                                                            const isWarrantyEligible = Boolean(
                                                                (meta as { isWarrantyEligible?: boolean } | undefined)
                                                                    ?.isWarrantyEligible ||
                                                                    warrantyEndAt,
                                                            );
                                                            const fs = String(
                                                                partOffer.fulfillmentStatus || '',
                                                            ).toUpperCase();
                                                            if (
                                                                !warrantyEndAt ||
                                                                !isWarrantyEligible ||
                                                                (fs !== 'COMPLETED' && fs !== 'DELIVERED')
                                                            ) {
                                                                return null;
                                                            }
                                                            return (
                                                                <div className="mt-4">
                                                                    <WarrantyProtectionCard
                                                                        order={order}
                                                                        role="merchant"
                                                                        focusOfferId={partOffer.id}
                                                                        warrantyEndAtOverride={warrantyEndAt}
                                                                        partLabel={part.name}
                                                                    />
                                                                </div>
                                                            );
                                                        })()}

                                                        {/* 2026 Governance: Edit / Cancel until offersStopAt */}
                                                        {(order.status === 'AWAITING_OFFERS' || order.status === 'COLLECTING_OFFERS') &&
                                                            !partOffer.isWithdrawn && (
                                                            <div className="mt-3 space-y-2">
                                                                {(() => {
                                                                    void govTick;
                                                                    void getServerNowMs();
                                                                    const gov = getOfferGovernanceWindow(order, partOffer);
                                                                    if (!gov.isActionWindow) {
                                                                        return (
                                                                            <div className="flex items-center justify-between bg-white/5 px-3 py-2 rounded-xl border border-white/10">
                                                                                <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest flex items-center gap-1">
                                                                                    <Clock size={12} />
                                                                                    {exploreOfferT?.biddingStopped ||
                                                                                        (isAr
                                                                                            ? 'توقفت المزايدة — الساعة الأخيرة قبل كشف العروض'
                                                                                            : 'Bidding closed — final hour before reveal')}
                                                                                </span>
                                                                            </div>
                                                                        );
                                                                    }
                                                                    return (
                                                                        <>
                                                                            <div className="flex items-center justify-between bg-gold-500/10 px-3 py-2 rounded-xl border border-gold-500/20">
                                                                                <span className="text-[10px] font-bold text-gold-400 uppercase tracking-widest flex items-center gap-1">
                                                                                    <Clock size={12} />
                                                                                    {exploreOfferT?.actionWindowCountdown ||
                                                                                        exploreOfferT?.freeEditWindow ||
                                                                                        (isAr
                                                                                            ? 'المتبقي للتعديل أو إلغاء العرض'
                                                                                            : 'Time left to edit or cancel offer')}
                                                                                </span>
                                                                                <CountdownTimer
                                                                                    targetDate={gov.actionEndDate}
                                                                                    compact={true}
                                                                                    hideExpiredText={true}
                                                                                />
                                                                            </div>
                                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        setOfferPendingEdit(partOffer);
                                                                                        setIsEditConfirmDialogOpen(true);
                                                                                    }}
                                                                                    className="w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm bg-gold-500/15 hover:bg-gold-500/25 text-gold-300 border border-gold-500/25"
                                                                                >
                                                                                    <Edit3 size={14} />
                                                                                    {exploreOfferT?.editOfferBtn ||
                                                                                        (isAr ? 'تعديل العرض' : 'Edit Offer')}
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        setOfferToCancel(partOffer);
                                                                                        setIsCancelDialogOpen(true);
                                                                                    }}
                                                                                    className="w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20"
                                                                                >
                                                                                    <XCircle size={14} />
                                                                                    {exploreOfferT?.cancelDeleteOfferBtn ||
                                                                                        (isAr
                                                                                            ? 'إلغاء وحذف العرض'
                                                                                            : 'Cancel & Delete Offer')}
                                                                                </button>
                                                                            </div>
                                                                        </>
                                                                    );
                                                                })()}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        {order.parts.length > 1 && renderMerchantChatButton(String(part.id), true)}
                                    </GlassCard>
                                );
                            })
                        ) : (
                            <GlassCard className="p-6">
                                <div className="flex flex-col md:flex-row gap-6">
                                    {/* Media Preview Area for Single Part (Legacy/Fallback) */}
                                    <div className="w-full md:w-48 shrink-0">
                                        {toDisplayImageUrls(order.partImages).length > 0 ? (
                                            <div
                                                onClick={() => handleOpenLightbox(toDisplayImageUrls(order.partImages), 0)}
                                                className="aspect-square rounded-xl overflow-hidden bg-black/50 border border-white/10 relative group cursor-pointer"
                                            >
                                                <img src={toDisplayImageUrls(order.partImages)[0]} alt={order.part || 'Part image'} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                                {toDisplayImageUrls(order.partImages).length > 1 && (
                                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <span className="text-white font-medium bg-black/50 px-3 py-1 rounded-full text-sm backdrop-blur-md">
                                                            +{toDisplayImageUrls(order.partImages).length - 1} {isAr ? 'صور أخرى' : 'more'}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="aspect-square rounded-xl bg-white/5 border border-white/10 flex flex-col items-center justify-center text-white/20">
                                                <Box size={32} className="mb-2" />
                                                <span className="text-xs">{isAr ? 'لا توجد صور' : 'No images'}</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex-1">
                                        <h3 className="text-lg font-bold text-white mb-2">{order.part}</h3>
                                        <p className="text-white/60 text-sm mb-4 leading-relaxed">{order.partDescription || (isAr ? 'لا توجد تفاصيل إضافية للقطعة المحددة.' : 'No additional details provided.')}</p>
                                    </div>
                                </div>
                            </GlassCard>
                        )}
                    </div>
                    </div> {/* End overview tab */}

                </div>

                {/* RIGHT COLUMN: Sidebar (Bidding Action & Intelligence) */}
                <div className="space-y-6 lg:sticky lg:top-24 self-start">

                    {/* Market Intelligence Widget */}
                    <GlassCard className="p-6 border-gold-500/30 bg-gold-500/5 relative">
                        <h3 className="text-gold-400 font-bold mb-4 flex items-center gap-2">
                            <Monitor size={18} />
                            {isAr ? 'معلومات السوق' : 'Market Intelligence'}
                        </h3>

                        <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                            {(order.parts && order.parts.length > 0) ? (
                                order.parts.map((p: any, i: number) => {
                                    const badge = resolveMarketPartBadge(p);
                                    return (
                                        <div key={p.id} className={`pb-3 space-y-2 ${i < order.parts.length - 1 ? 'border-b border-white/5' : ''}`}>
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="text-white font-medium text-sm truncate flex-1">{p.name}</span>
                                                <div className="flex items-center gap-2" dir="ltr">
                                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap border border-current ${badge.badgeClass.split(' ').filter(c => !c.startsWith('border-')).join(' ')}`}>
                                                        {badge.label}
                                                    </span>
                                                    {badge.kind === 'competition' && badge.count != null ? (
                                                        <div className="flex items-center text-white font-bold text-sm">
                                                            <span>{badge.count}</span>
                                                            <span className="text-[10px] text-white/40 mx-1">/</span>
                                                            <span className="text-[10px] text-white/40">10</span>
                                                        </div>
                                                    ) : null}
                                                </div>
                                            </div>
                                            <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                                                <motion.div 
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${badge.barWidth}%` }}
                                                    className={`h-full ${badge.barClass}`}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="flex items-center justify-between pb-4 border-b border-white/5">
                                    <span className="text-white/60 text-sm">{isAr ? 'عروض القطعة' : 'Part Bids'}</span>
                                    <div className="flex items-center gap-3" dir="ltr">
                                        {(() => {
                                            const count = order._count?.offers || order.offersCount || 0;
                                            const comp = getCompetitionLevel(count);
                                            return (
                                                <>
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap border border-current ${comp.color.split(' ').filter(c => !c.startsWith('border-')).join(' ')}`}>
                                                        {comp.label}
                                                    </span>
                                                    <div className="flex items-center text-white font-bold text-lg">
                                                        <span>{count}</span>
                                                        <span className="text-sm text-white/40 mx-1">/</span>
                                                        <span className="text-sm text-white/40">10</span>
                                                    </div>
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>
                            )}

                            {/* Merchant's Own Offer Status */}
                            <div className="pt-2 flex items-center justify-between">
                                <span className="text-white/40 text-[11px] uppercase tracking-wider">{isAr ? 'حالة عروضك' : 'Your Status'}</span>
                                {hasSubmittedAny ? (
                                    <span className="text-green-400 text-[11px] font-bold bg-green-500/10 border border-green-500/20 px-2 py-1 rounded-lg flex items-center gap-1.5">
                                        <CheckCircle2 size={12} />
                                        <div className="flex items-center" dir="ltr">
                                            <span>{myOffers.length}</span>
                                            <span className="opacity-40 mx-0.5">/</span>
                                            <span>{order.parts?.length || 1}</span>
                                        </div>
                                        <span className="ml-0.5">{isAr ? 'قطع' : 'parts'}</span>
                                    </span>
                                ) : (
                                    <span className="text-white/30 text-sm bg-white/5 px-2 py-1 rounded">{isAr ? 'لم يتم التقديم' : 'Not Submitted'}</span>
                                )}
                            </div>
                        </div>
                    </GlassCard>

                    {/* Dynamic Context Card (Bidding vs Action) */}
                    <GlassCard className="p-6 relative z-20 space-y-6">
                        {merchantAcceptedOffers.length > 1 && (
                            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-4 text-sm text-indigo-200/90 leading-relaxed">
                                {isAr
                                    ? 'طلب متعدد القطع: جهّز كل قطعة على حدة، ثم وثّق كل قطعة بشكل منفصل. لا يمكن الانتقال للتوثيق لقطعة حتى تُعلّم «تم التجهيز» لتلك القطعة فقط.'
                                    : 'Multi-part order: prepare and verify each part separately. A part can only be verified after you mark that specific part as prepared.'}
                            </div>
                        )}

                        {merchantAcceptedOffers.length > 0 &&
                            merchantAcceptedOffers.some((o) => isOfferPaidForFulfillment(o.fulfillmentStatus)) && (
                                <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-3">
                                    <div>
                                        <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-white/40 mb-2">
                                            <span>{isAr ? 'التجهيز' : 'Preparation'}</span>
                                            <span className="text-gold-400">
                                                {merchantPartsPreparedCount}/{merchantAcceptedOffers.length}{' '}
                                                {isAr ? 'جهّزت' : 'prepared'}
                                            </span>
                                        </div>
                                        <div className="h-2 bg-white/5 rounded-full overflow-hidden" dir="ltr">
                                            <motion.div
                                                className="h-full bg-gradient-to-r from-blue-600 to-blue-400"
                                                initial={false}
                                                animate={{ width: `${merchantPrepProgressPct}%` }}
                                                transition={{ duration: 0.4, ease: 'easeOut' }}
                                            />
                                        </div>
                                    </div>
                                    {merchantPartsPreparedCount > 0 && (
                                        <div>
                                            <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-white/40 mb-2">
                                                <span>{isAr ? 'التوثيق' : 'Verification'}</span>
                                                <span className="text-amber-400">
                                                    {merchantPartsUnderReviewCount > 0 && (
                                                        <span>
                                                            {merchantPartsUnderReviewCount}/{merchantAcceptedOffers.length}{' '}
                                                            {isAr ? 'قيد المراجعة' : 'in review'}
                                                        </span>
                                                    )}
                                                    {isCorrectionFamilyOrderStatus(order?.status) &&
                                                        merchantPartsUnderReviewCount === 0 &&
                                                        merchantPartsVerifiedCount === 0 && (
                                                        <span className="text-orange-400">
                                                            {merchantAcceptedOffers.length}/{merchantAcceptedOffers.length}{' '}
                                                            {String(order?.status).toUpperCase() === 'CORRECTION_SUBMITTED'
                                                                ? isAr
                                                                    ? 'تصحيح مُرسل'
                                                                    : 'correction sent'
                                                                : isAr
                                                                  ? 'إعادة مطابقة'
                                                                  : 'rematch'}
                                                        </span>
                                                    )}
                                                    {merchantPartsUnderReviewCount > 0 &&
                                                        merchantPartsVerifiedCount > 0 && (
                                                            <span className="text-white/30 mx-1">·</span>
                                                        )}
                                                    {merchantPartsVerifiedCount > 0 && (
                                                        <span className="text-green-400">
                                                            {merchantPartsVerifiedCount}/{merchantAcceptedOffers.length}{' '}
                                                            {isAr ? 'موثّق' : 'verified'}
                                                        </span>
                                                    )}
                                                    {merchantPartsUnderReviewCount === 0 &&
                                                        merchantPartsVerifiedCount === 0 &&
                                                        !isCorrectionFamilyOrderStatus(order?.status) && (
                                                            <span className="text-white/40">
                                                                0/{merchantAcceptedOffers.length}
                                                            </span>
                                                        )}
                                                </span>
                                            </div>
                                            <div className="h-2 bg-white/5 rounded-full overflow-hidden" dir="ltr">
                                                <motion.div
                                                    className="h-full bg-gradient-to-r from-amber-500 to-green-500"
                                                    initial={false}
                                                    animate={{ width: `${merchantVerificationProgressPct}%` }}
                                                    transition={{ duration: 0.4, ease: 'easeOut' }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                        {offersAwaitingCustomerPayment.length > 0 && (
                            <div className="text-center space-y-4 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-6">
                                <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto border bg-orange-500/10 border-orange-500/30">
                                    <DollarSign size={28} className="text-orange-400" />
                                </div>
                                <h3 className="text-xl font-bold text-orange-300">
                                    {isAr ? 'بانتظار دفع العميل' : 'Awaiting customer payment'}
                                </h3>
                                <p className="text-white/60 text-sm px-2 leading-relaxed">
                                    {isAr
                                        ? offersAwaitingCustomerPayment.length === merchantAcceptedOffers.length
                                            ? 'تم قبول عرضك. التجهيز والتوثيق مقفلان حتى يكتمل دفع العميل لهذه القطع.'
                                            : `بعض قطعك (${offersAwaitingCustomerPayment.length}) ما زالت بانتظار الدفع. يمكن تجهيز القطع المدفوعة فقط.`
                                        : offersAwaitingCustomerPayment.length === merchantAcceptedOffers.length
                                          ? 'Your offer was accepted. Preparation and verification stay locked until the customer pays for these parts.'
                                          : `${offersAwaitingCustomerPayment.length} of your parts are still unpaid. You can prepare paid parts only.`}
                                </p>
                            </div>
                        )}

                        {offersNeedingPrepare.length > 0 && (
                            <div className="text-center space-y-4">
                                <div
                                    className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${order.status === 'DELAYED_PREPARATION' ? 'bg-red-500/10 border-red-500/30' : 'bg-blue-500/10 border-blue-500/20'}`}
                                >
                                    <Package
                                        size={28}
                                        className={order.status === 'DELAYED_PREPARATION' ? 'text-red-500 animate-pulse' : 'text-blue-400'}
                                    />
                                </div>
                                <h3
                                    className={`text-xl font-bold ${order.status === 'DELAYED_PREPARATION' ? 'text-red-400' : 'text-white'}`}
                                >
                                    {isAr ? 'تجهيز القطع' : 'Part preparation'}
                                </h3>
                                <p className="text-white/60 text-sm px-2 leading-relaxed">
                                    {merchantAcceptedOffers.length > 1
                                        ? isAr
                                            ? 'اختر القطعة التي أنهيت تجهيزها وتغليفها. يمكنك تأكيد التجهيز قطعة بقطعة دون انتظار باقي القطع.'
                                            : 'Select each part you have packed. Confirm preparation one part at a time.'
                                        : isAr
                                          ? 'بعد تغليف القطعة بشكل محكم، أكّد أنها جاهزة للتوثيق.'
                                          : 'Once securely packed, confirm it is ready for verification.'}
                                </p>
                                <div className="space-y-2">
                                    {offersNeedingPrepare.map((offer) => (
                                        <button
                                            key={offer.id}
                                            type="button"
                                            onClick={() => {
                                                setPrepareTarget({ id: String(offer.id), name: getMerchantOfferPartName(offer as any) });
                                                setIsPrepareDialogOpen(true);
                                            }}
                                            className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 border ${
                                                order.status === 'DELAYED_PREPARATION'
                                                    ? 'bg-red-600/90 hover:bg-red-500 text-white border-red-500/30'
                                                    : 'bg-blue-500/90 hover:bg-blue-400 text-white border-blue-500/30'
                                            }`}
                                        >
                                            <CheckCircle2 size={18} />
                                            <span className="truncate">
                                                {isAr ? 'تجهيز:' : 'Prepare:'} {getMerchantOfferPartName(offer)}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {offersUnderVerificationReview.length > 0 && (
                            <div className="space-y-2 border-t border-white/10 pt-6">
                                <p className="text-center text-white/50 text-xs uppercase tracking-wider font-bold">
                                    {isAr ? 'بانتظار مراجعة الإدارة' : 'Awaiting admin review'}
                                </p>
                                {offersUnderVerificationReview.map((offer) => (
                                    <div
                                        key={offer.id}
                                        className="w-full py-3 px-4 rounded-xl text-sm bg-amber-500/10 border border-amber-500/25 flex items-center gap-2 text-amber-200"
                                    >
                                        <Clock size={18} className="text-amber-400 shrink-0" />
                                        <span className="truncate flex-1">
                                            {getMerchantOfferPartName(offer)}
                                        </span>
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400/90 shrink-0">
                                            {isAr ? 'قيد المراجعة' : 'In review'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {offersVerificationApproved.length > 0 && (
                            <div className="space-y-2 border-t border-white/10 pt-6">
                                <p className="text-center text-white/50 text-xs uppercase tracking-wider font-bold">
                                    {isAr ? 'تم اعتماد التوثيق' : 'Verification approved'}
                                </p>
                                {offersVerificationApproved.map((offer) => (
                                    <div
                                        key={offer.id}
                                        className="w-full py-3 px-4 rounded-xl text-sm bg-green-500/10 border border-green-500/25 flex items-center gap-2 text-green-200"
                                    >
                                        <CheckCircle2 size={18} className="text-green-400 shrink-0" />
                                        <span className="truncate flex-1">
                                            {getMerchantOfferPartName(offer)}
                                        </span>
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-green-400/90 shrink-0">
                                            {isAr ? 'معتمد' : 'Approved'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {offersRejectedVerification.length > 0 && (
                            <div className="space-y-3 border-t border-white/10 pt-6">
                                <p className="text-center text-white/50 text-xs uppercase tracking-wider font-bold">
                                    {isAr ? 'رفض التوثيق — مطلوب تصحيح' : 'Verification rejected — correction required'}
                                </p>
                                {offersRejectedVerification.map((offer) => {
                                    const doc = getVerificationDocForOffer(
                                        order?.verificationDocuments,
                                        offer.id,
                                    );
                                    return (
                                        <div
                                            key={offer.id}
                                            className="rounded-xl text-sm bg-red-500/10 border border-red-500/25 overflow-hidden"
                                        >
                                            <div className="py-3 px-4 flex items-center gap-2 text-red-200">
                                                <XCircle size={18} className="text-red-400 shrink-0" />
                                                <span className="truncate flex-1 font-bold">
                                                    {getMerchantOfferPartName(offer)}
                                                </span>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-red-400/90 shrink-0">
                                                    {isAr ? 'مرفوض' : 'Rejected'}
                                                </span>
                                            </div>
                                            {doc?.adminRejectionReason && (
                                                <div className="px-4 pb-3 border-t border-red-500/15 pt-3">
                                                    <p className="text-xs text-red-300/90 font-bold mb-1">
                                                        {isAr ? 'سبب الرفض:' : 'Rejection reason:'}
                                                    </p>
                                                    <p className="text-white/80 text-sm whitespace-pre-wrap">
                                                        {doc.adminRejectionReason}
                                                    </p>
                                                </div>
                                            )}
                                            <div className="px-4 pb-4">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setVerificationOfferId(offer.id);
                                                        setShowVerificationForm(true);
                                                    }}
                                                    className="w-full py-2.5 rounded-lg font-bold text-xs bg-red-600/90 hover:bg-red-500 text-white flex items-center justify-center gap-2"
                                                >
                                                    <AlertTriangle size={14} />
                                                    {isAr ? 'إعادة توثيق هذه القطعة' : 'Re-verify this part'}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {offersNeedingVerification.length > 0 && (
                            <div className="space-y-3 border-t border-white/10 pt-6">
                                <p className="text-center text-white/50 text-xs uppercase tracking-wider font-bold">
                                    {isAr ? 'التوثيق — لكل قطعة على حدة' : 'Verification — per part'}
                                </p>
                                {offersNeedingVerification.length === 1 ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setVerificationOfferId(offersNeedingVerification[0]?.id || null);
                                            setShowVerificationForm(true);
                                        }}
                                        className="w-full py-4 rounded-xl font-bold bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-black transition-all shadow-[0_0_25px_rgba(245,158,11,0.35)] flex items-center justify-center gap-2"
                                    >
                                        <ShieldCheck size={20} />
                                        <span>{isAr ? 'توثيق القطعة' : 'Verify part'}</span>
                                    </button>
                                ) : (
                                    offersNeedingVerification.map((offer) => (
                                        <button
                                            key={offer.id}
                                            type="button"
                                            onClick={() => {
                                                setVerificationOfferId(offer.id);
                                                setShowVerificationForm(true);
                                            }}
                                            className="w-full py-3 px-4 rounded-xl font-bold text-sm bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center justify-center gap-2"
                                        >
                                            <ShieldCheck size={18} />
                                            <span className="truncate">
                                                {isAr ? 'توثيق:' : 'Verify:'} {getMerchantOfferPartName(offer)}
                                            </span>
                                        </button>
                                    ))
                                )}
                            </div>
                        )}

                        {offersReadyForHandover.length > 0 && (
                            <div className="space-y-3 border-t border-white/10 pt-6">
                                <p className="text-center text-white/50 text-xs uppercase tracking-wider font-bold">
                                    {isAr ? 'تسليم للإدارة — لكل قطعة' : 'Handover to admin — per part'}
                                </p>
                                {offersReadyForHandover.map((offer) => (
                                    <button
                                        key={offer.id}
                                        type="button"
                                        onClick={() => handleRequestShipping(offer.id)}
                                        disabled={isRequestingShipping}
                                        className="w-full py-3 px-4 rounded-xl font-bold text-sm bg-blue-600/90 hover:bg-blue-500 text-white border border-blue-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isRequestingShipping ? (
                                            <Loader2 size={18} className="animate-spin" />
                                        ) : (
                                            <Truck size={18} />
                                        )}
                                        <span className="truncate">
                                            {isAr ? 'تسليم:' : 'Handover:'} {getMerchantOfferPartName(offer)}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}

                        {offersNeedingPrepare.length === 0 && offersNeedingVerification.length === 0 && (
                            <>
                                {(() => {
                                    const display = (() => {
                                        const s = (t.dashboard as any)?.merchant?.marketplace?.statusBox;
                                        if (!s) return null;

                                        switch (order.status) {
                                            case 'AWAITING_PAYMENT':
                                            case 'PARTIALLY_PAID':
                                                // Dedicated unpaid card above already covers this when offers await payment
                                                if (offersAwaitingCustomerPayment.length > 0) return null;
                                                return {
                                                    icon: <DollarSign size={28} className="text-orange-500" />,
                                                    title: isAr ? s.AWAITING_PAYMENT.title : s.AWAITING_PAYMENT.enTitle,
                                                    desc: isAr ? s.AWAITING_PAYMENT.desc : s.AWAITING_PAYMENT.enDesc,
                                                    bgColor: 'bg-orange-500/10',
                                                    borderColor: 'border-orange-500/20'
                                                };
                                            case 'PREPARATION':
                                            case 'DELAYED_PREPARATION':
                                                return {
                                                    icon: <Package size={28} className="text-blue-400" />,
                                                    title: isAr ? s.PREPARATION.title : s.PREPARATION.enTitle,
                                                    desc: isAr ? s.PREPARATION.desc : s.PREPARATION.enDesc,
                                                    bgColor: 'bg-blue-500/10',
                                                    borderColor: 'border-blue-500/20'
                                                };
                                            case 'PREPARED':
                                                return {
                                                    icon: <ShieldCheck size={28} className="text-amber-500" />,
                                                    title: isAr ? s.PREPARED.title : s.PREPARED.enTitle,
                                                    desc: isAr ? s.PREPARED.desc : s.PREPARED.enDesc,
                                                    bgColor: 'bg-amber-500/10',
                                                    borderColor: 'border-amber-500/20'
                                                };
                                            case 'VERIFICATION':
                                                return {
                                                    icon: <Clock size={28} className="text-amber-500" />,
                                                    title: isAr ? s.VERIFICATION.title : s.VERIFICATION.enTitle,
                                                    desc: isAr ? s.VERIFICATION.desc : s.VERIFICATION.enDesc,
                                                    bgColor: 'bg-amber-500/10',
                                                    borderColor: 'border-amber-500/20'
                                                };
                                            case 'VERIFICATION_SUCCESS': {
                                                // Waybill/shipment already past request — show handover truth, not "please request"
                                                if (handoverPhase !== 'awaiting_waybill') {
                                                    const dynamic = handoverCopy;
                                                    return {
                                                        icon: <Truck size={28} className="text-blue-400" />,
                                                        title: dynamic.title,
                                                        desc: dynamic.desc,
                                                        bgColor: 'bg-blue-500/10',
                                                        borderColor: 'border-blue-500/20',
                                                    };
                                                }
                                                return {
                                                    icon: <CheckCircle2 size={28} className="text-green-400" />,
                                                    title: isAr ? s.VERIFICATION_SUCCESS.title : s.VERIFICATION_SUCCESS.enTitle,
                                                    desc: isAr ? s.VERIFICATION_SUCCESS.desc : s.VERIFICATION_SUCCESS.enDesc,
                                                    bgColor: 'bg-green-500/10',
                                                    borderColor: 'border-green-500/20',
                                                };
                                            }
                                            case 'READY_FOR_SHIPPING': {
                                                const dynamic = handoverCopy;
                                                return {
                                                    icon: <Truck size={28} className="text-blue-400" />,
                                                    title: dynamic.title,
                                                    desc: dynamic.desc,
                                                    bgColor: 'bg-blue-500/10',
                                                    borderColor: 'border-blue-500/20',
                                                };
                                            }
                                            case 'NON_MATCHING':
                                                return {
                                                    icon: <AlertTriangle size={28} className="text-red-400" />,
                                                    title: isAr ? s.NON_MATCHING.title : s.NON_MATCHING.enTitle,
                                                    desc: isAr ? s.NON_MATCHING.desc : s.NON_MATCHING.enDesc,
                                                    bgColor: 'bg-red-500/10',
                                                    borderColor: 'border-red-500/20'
                                                };
                                            case 'CORRECTION_PERIOD':
                                                return {
                                                    icon: <AlertTriangle size={28} className="text-orange-400" />,
                                                    title: isAr ? 'فترة التصحيح — إعادة المطابقة' : 'Correction window — re-matching',
                                                    desc: isAr
                                                        ? 'لديك مهلة لتصحيح القطعة وإعادة التوثيق قبل انتهاء العدّاد.'
                                                        : 'You have a deadline to correct the part and resubmit verification.',
                                                    bgColor: 'bg-orange-500/10',
                                                    borderColor: 'border-orange-500/25'
                                                };
                                            case 'CORRECTION_SUBMITTED':
                                                return {
                                                    icon: <Clock size={28} className="text-blue-400" />,
                                                    title: isAr ? 'تم إرسال التصحيح' : 'Correction submitted',
                                                    desc: isAr
                                                        ? 'بانتظار مراجعة الإدارة للتوثيق المصحّح.'
                                                        : 'Awaiting admin review of the corrected verification.',
                                                    bgColor: 'bg-blue-500/10',
                                                    borderColor: 'border-blue-500/25'
                                                };
                                            case 'SHIPPED':
                                                return {
                                                    icon: <Truck size={28} className="text-cyan-400" />,
                                                    title: isAr ? s.SHIPPED.title : s.SHIPPED.enTitle,
                                                    desc: isAr ? s.SHIPPED.desc : s.SHIPPED.enDesc,
                                                    bgColor: 'bg-cyan-500/10',
                                                    borderColor: 'border-cyan-500/20'
                                                };
                                            case 'DELIVERED':
                                                return {
                                                    icon: <Package size={28} className="text-green-400" />,
                                                    title: isAr ? s.DELIVERED.title : s.DELIVERED.enTitle,
                                                    desc: isAr ? s.DELIVERED.desc : s.DELIVERED.enDesc,
                                                    bgColor: 'bg-green-500/10',
                                                    borderColor: 'border-green-500/20'
                                                };
                                            case 'RETURN_REQUESTED':
                                                return {
                                                    icon: <RefreshCcw size={28} className="text-cyan-400" />,
                                                    title: isAr ? 'طلب إرجاع مفتوح' : 'Open return request',
                                                    desc: isAr
                                                        ? 'العميل طلب إرجاعًا بعد التسليم. تابع الرد من مركز الحلول.'
                                                        : 'Customer requested a return after delivery. Respond via the resolution center.',
                                                    bgColor: 'bg-cyan-500/10',
                                                    borderColor: 'border-cyan-500/25',
                                                };
                                            case 'RETURN_APPROVED':
                                                return {
                                                    icon: <RefreshCcw size={28} className="text-cyan-400" />,
                                                    title: isAr ? 'تمت الموافقة على الإرجاع' : 'Return approved',
                                                    desc: isAr
                                                        ? 'تمت الموافقة على الإرجاع. أكمل خطوات الشحن/الاستلام المطلوبة.'
                                                        : 'Return approved. Complete the required shipping/handover steps.',
                                                    bgColor: 'bg-cyan-500/10',
                                                    borderColor: 'border-cyan-500/25',
                                                };
                                            case 'DISPUTED':
                                                return {
                                                    icon: <Scale size={28} className="text-red-400" />,
                                                    title: isAr ? 'نزاع مفتوح بعد التسليم' : 'Open dispute after delivery',
                                                    desc: isAr
                                                        ? 'هناك نزاع مفتوح. تابع مركز الحلول.'
                                                        : 'A dispute is open. Follow the resolution center.',
                                                    bgColor: 'bg-red-500/10',
                                                    borderColor: 'border-red-500/25',
                                                };
                                            case 'RETURNED':
                                                return {
                                                    icon: <RefreshCcw size={28} className="text-cyan-400" />,
                                                    title: isAr ? 'تم الإرجاع' : 'Returned',
                                                    desc: isAr
                                                        ? 'اكتملت عملية الإرجاع لهذا الطلب.'
                                                        : 'The return process for this order has completed.',
                                                    bgColor: 'bg-cyan-500/10',
                                                    borderColor: 'border-cyan-500/20',
                                                };
                                            case 'COMPLETED':
                                                return {
                                                    icon: <CheckCircle2 size={28} className="text-emerald-400" />,
                                                    title: isAr ? 'اكتمل الطلب' : 'Order Completed',
                                                    desc: isAr
                                                        ? 'تم تسليم القطع وإتمام الطلب بنجاح. شكراً لتعاملك مع المنصة!'
                                                        : 'Parts delivered and order finalized. Thank you for working with us!',
                                                    bgColor: 'bg-emerald-500/10',
                                                    borderColor: 'border-emerald-500/20'
                                                };
                                            case 'CANCELLED':
                                                return {
                                                    icon: <AlertTriangle size={28} className="text-red-400" />,
                                                    title: isAr ? 'الطلب ملغى' : 'Order cancelled',
                                                    desc: isAr
                                                        ? 'تم إلغاء الطلب — لا يمكن إعادة التوثيق أو التجهيز.'
                                                        : 'This order was cancelled — re-verification and preparation are locked.',
                                                    bgColor: 'bg-red-500/10',
                                                    borderColor: 'border-red-500/20'
                                                };
                                            case 'WARRANTY_ACTIVE':
                                                return {
                                                    icon: <Shield size={28} className="text-emerald-400" />,
                                                    title: isAr ? 'الضمان نشط' : 'Warranty Active',
                                                    desc: isAr
                                                        ? 'الطلب مكتمل والضمان ساري. تواصل معنا في حال وجود أي مشكلة.'
                                                        : 'Order complete and warranty is active. Contact us if any issue arises.',
                                                    bgColor: 'bg-emerald-500/10',
                                                    borderColor: 'border-emerald-500/20',
                                                };
                                            case 'WARRANTY_EXPIRED':
                                                return {
                                                    icon: <ShieldCheck size={28} className="text-white/40" />,
                                                    title: isAr ? 'انتهى الضمان' : 'Warranty Expired',
                                                    desc: isAr
                                                        ? 'اكتمل الطلب وانتهت فترة الضمان.'
                                                        : 'Order completed and warranty has ended.',
                                                    bgColor: 'bg-white/5',
                                                    borderColor: 'border-white/10',
                                                };
                                            default:
                                                if (hasSubmittedAny) {
                                                    return {
                                                        icon: <CheckCircle2 size={28} className="text-green-400" />,
                                                        title: isAr ? s.AWAITING_OFFERS.title : s.AWAITING_OFFERS.enTitle,
                                                        desc: isAr ? s.AWAITING_OFFERS.desc : s.AWAITING_OFFERS.enDesc,
                                                        bgColor: 'bg-green-500/10',
                                                        borderColor: 'border-green-500/20'
                                                    };
                                                }
                                                return {
                                                    icon: <FileText size={28} className="text-gold-500" />,
                                                    title: isAr ? 'هل لديك القطع المطلوبة؟' : 'Have the parts?',
                                                    desc: isAr ? 'أرسل تسعيرتك الآن، المشتري ينتظر!' : 'Submit your pricing now, the buyer is waiting!',
                                                    bgColor: 'bg-gold-500/10',
                                                    borderColor: 'border-gold-500/20'
                                                };
                                        }
                                    })();

                                    if (!display) return null;

                                    return (
                                        <motion.div 
                                            key={order.status}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="text-center mb-6"
                                        >
                                            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border transition-colors duration-500 ${display.bgColor} ${display.borderColor}`}>
                                                {display.icon}
                                            </div>
                                            <h3 className="text-xl font-bold text-white mb-2">
                                                {display.title}
                                            </h3>
                                            <p className="text-white/50 text-sm px-4">
                                                {display.desc}
                                            </p>
                                        </motion.div>
                                    );
                                })()}

                                {(!order.parts || order.parts.length <= 1) && renderMerchantChatButton(inquiryPartIdForOrder())}

                                {(() => {
                                    const progressiveStates = ['AWAITING_PAYMENT', 'PREPARATION', 'DELAYED_PREPARATION', 'PREPARED', 'VERIFICATION', 'VERIFICATION_SUCCESS', 'READY_FOR_SHIPPING', 'PARTIALLY_SHIPPED', 'PARTIALLY_DELIVERED', 'NON_MATCHING', 'CORRECTION_PERIOD', 'CORRECTION_SUBMITTED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'RETURN_REQUESTED', 'RETURN_APPROVED', 'DISPUTED', 'RETURNED', 'WARRANTY_ACTIVE', 'WARRANTY_EXPIRED'];
                                    const isProgressive = progressiveStates.includes(order.status);

                                    if (order.status === 'VERIFICATION') {
                                        return (
                                            <button disabled className="w-full py-4 rounded-xl font-bold text-amber-500/80 bg-amber-500/10 cursor-not-allowed border border-amber-500/20">
                                                {isAr ? 'في انتظار مراجعة الإدارة' : 'Pending Admin Review'}
                                            </button>
                                        );
                                    }

                                    if (order.status === 'CORRECTION_SUBMITTED') {
                                        return (
                                            <button disabled className="w-full py-4 rounded-xl font-bold text-blue-400/80 bg-blue-500/10 cursor-not-allowed border border-blue-500/20">
                                                {isAr ? 'تم إرسال التصحيح — بانتظار المراجعة' : 'Correction submitted — awaiting review'}
                                            </button>
                                        );
                                    }

                                    if (
                                        order.status === 'READY_FOR_SHIPPING' ||
                                        order.status === 'VERIFICATION_SUCCESS'
                                    ) {
                                        const handoverDone = handoverPhase !== 'awaiting_waybill';
                                        return (
                                            <button
                                                disabled
                                                className={`w-full py-4 rounded-xl font-bold border transition-all flex flex-col items-center justify-center gap-1 group ${
                                                    handoverDone
                                                        ? 'text-green-400 bg-green-500/10 border-green-500/25'
                                                        : 'text-blue-400 bg-blue-500/10 border-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.1)]'
                                                }`}
                                            >
                                                <div className="flex items-center gap-2">
                                                    {handoverDone ? (
                                                        <CheckCircle2 className="w-5 h-5 inline" />
                                                    ) : (
                                                        <Truck className="w-5 h-5 inline group-hover:translate-x-1 transition-transform" />
                                                    )}
                                                    <span>
                                                        {handoverDone
                                                            ? handoverCopy.actionLabel
                                                            : isAr
                                                              ? 'بانتظار طلب التسليم للإدارة'
                                                              : 'Awaiting handover request'}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    }

                                    if (
                                        order.status === 'SHIPPED' ||
                                        order.status === 'PARTIALLY_SHIPPED' ||
                                        handoverPhase === 'in_transit' ||
                                        handoverPhase === 'pickup_pending' ||
                                        handoverPhase === 'at_hub'
                                    ) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-cyan-400 bg-cyan-500/10 cursor-not-allowed border border-cyan-500/25 flex items-center justify-center gap-2"
                                            >
                                                <Truck className="w-5 h-5" />
                                                <span>{handoverCopy.actionLabel}</span>
                                            </button>
                                        );
                                    }

                                    if (
                                        order.status === 'DELIVERED' ||
                                        order.status === 'COMPLETED' ||
                                        order.status === 'WARRANTY_ACTIVE' ||
                                        order.status === 'WARRANTY_EXPIRED' ||
                                        handoverPhase === 'delivered'
                                    ) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-green-400 bg-green-500/10 cursor-not-allowed border border-green-500/25 flex items-center justify-center gap-2"
                                            >
                                                <CheckCircle2 className="w-5 h-5" />
                                                <span>
                                                    {isAr ? 'تم التسليم للعميل' : 'Delivered to customer'}
                                                </span>
                                            </button>
                                        );
                                    }

                                    if (order.status === 'CANCELLED') {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-red-400/80 bg-red-500/10 cursor-not-allowed border border-red-500/20"
                                            >
                                                {isAr
                                                    ? 'تم الإلغاء — لا يمكن إعادة التوثيق'
                                                    : 'Cancelled — re-verification is not allowed'}
                                            </button>
                                        );
                                    }

                                    if (order.status === 'NON_MATCHING' || order.status === 'CORRECTION_PERIOD') {
                                        const doc = order.verificationDocuments?.[0];
                                        return (
                                            <div className="space-y-4">
                                                {doc?.adminRejectionReason && (
                                                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 space-y-3">
                                                        <h4 className="text-sm font-bold text-red-400 flex items-center gap-2">
                                                            <XCircle size={16} /> 
                                                            {isAr ? 'سبب الرفض المسجّل من الإدارة' : 'Admin Rejection Reason'}
                                                        </h4>
                                                        <p className="text-white/80 text-sm whitespace-pre-wrap">{doc.adminRejectionReason}</p>
                                                        
                                                        {doc.adminRejectionImages?.length > 0 && (
                                                            <div className="grid grid-cols-3 gap-2 mt-3">
                                                                {doc.adminRejectionImages.map((img: string, i: number) => (
                                                                    <a key={i} href={img} target="_blank" rel="noopener noreferrer"
                                                                       className="aspect-square rounded-xl overflow-hidden border border-red-500/20 block hover:border-red-400 transition-colors">
                                                                        <img src={img} alt="Rejection reason" className="w-full h-full object-cover" />
                                                                    </a>
                                                                ))}
                                                            </div>
                                                        )}
                                                        
                                                        {doc.adminRejectionVideo && (
                                                            <div className="mt-3 aspect-video rounded-xl overflow-hidden border border-red-500/20">
                                                                <video src={doc.adminRejectionVideo} controls className="w-full h-full bg-black/50" />
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                <button
                                                    onClick={() => setShowVerificationForm(true)}
                                                    className="w-full py-4 rounded-xl font-bold bg-red-600 hover:bg-red-500 text-white transition-all shadow-[0_0_20px_rgba(239,68,68,0.3)] animate-pulse flex items-center justify-center gap-2"
                                                >
                                                    <AlertTriangle size={18} />
                                                    {isAr ? 'غير مطابق - اضغط لإعادة التوثيق' : 'Non-Matching - Click to Re-verify'}
                                                </button>
                                            </div>
                                        );
                                    }

                                    if (monthlyDeletionMetrics.isBiddingRestricted) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-red-400/70 bg-red-500/5 cursor-not-allowed border border-red-500/20 flex flex-col items-center justify-center gap-1 leading-tight px-4"
                                            >
                                                <span>{isAr ? 'تقييد تقديم العروض نشط' : 'Offer bidding restricted'}</span>
                                            </button>
                                        );
                                    }

                                    if (isBlockedFromOrder) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-amber-400/70 bg-amber-500/5 cursor-not-allowed border border-amber-500/20 flex flex-col items-center justify-center gap-1 leading-tight px-4"
                                            >
                                                <span>
                                                    {exploreOfferT?.blockedFromOrder ||
                                                        (isAr ? 'لا يمكنك التقديم على هذا الطلب' : 'Cannot bid on this request')}
                                                </span>
                                            </button>
                                        );
                                    }

                                    // Final hour before reveal: no new offers (server time)
                                    void govTick;
                                    if (isBiddingStopped(order)) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-white/50 bg-white/5 cursor-not-allowed border border-white/10 flex flex-col items-center justify-center gap-1 leading-tight px-4"
                                            >
                                                <span>
                                                    {exploreOfferT?.biddingStopped ||
                                                        (isAr
                                                            ? 'توقفت المزايدة — الساعة الأخيرة قبل كشف العروض'
                                                            : 'Bidding closed — final hour before offer reveal')}
                                                </span>
                                            </button>
                                        );
                                    }

                                    if (isProgressive || (order.status !== 'AWAITING_OFFERS' && order.status !== 'COLLECTING_OFFERS' && order.status !== 'CANCELLED')) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-white/50 bg-white/5 cursor-not-allowed border border-white/10"
                                            >
                                                {isAr ? 'تم إغلاق باب التقديم' : 'Bidding Closed'}
                                            </button>
                                        );
                                    }

                                    if ((expired && order.status !== 'COLLECTING_OFFERS') || order.status === 'CANCELLED') {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-red-400/50 bg-red-500/5 cursor-not-allowed border border-red-500/10"
                                            >
                                                {isAr ? 'انتهت فترة تقديم العروض' : 'Offer Period Ended'}
                                            </button>
                                        );
                                    }

                                    // check if ALL parts have reached the 10-offer limit
                                    const allPartsFull = order.parts && order.parts.length > 0 && order.parts.every((p: any) => (offersPerPart.get(p.id) || 0) >= 10);
                                    const globalFull = (order._count?.offers || order.offersCount || 0) >= 10;

                                    if (allPartsFull || (!order.parts && globalFull)) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold text-red-400/50 bg-red-500/5 cursor-not-allowed border border-red-500/10 flex flex-col items-center justify-center gap-1 leading-tight"
                                            >
                                                <span>{isAr ? 'تم الوصول للحد الأقصى للعروض' : 'Maximum Offers Reached'}</span>
                                            </button>
                                        );
                                    }

                                    const hasSubmittedAll = order.parts ? myOffers.length >= order.parts.length : myOffers.length > 0;

                                    if (hasSubmittedAll) {
                                        return (
                                            <button
                                                disabled
                                                className="w-full py-4 rounded-xl font-bold transition-all flex flex-col items-center justify-center gap-1 leading-tight text-white/50 bg-white/5 cursor-not-allowed border border-white/10"
                                            >
                                                <span>{isAr ? 'تم تقديم عروضك المتوفرة' : 'All Offers Submitted'}</span>
                                                <span className="text-xs font-normal opacity-70 flex items-center gap-1"><ShieldCheck size={12}/> {isAr ? 'الأسعار مقفلة، قم بالإلغاء للتعديل' : 'Prices locked, cancel to edit'}</span>
                                            </button>
                                        );
                                    }

                                    return (
                                        <button
                                            onClick={() => setIsBidding(true)}
                                            className={`w-full py-4 rounded-xl font-bold transition-all flex items-center justify-center gap-2 group ${hasSubmittedAny
                                                ? 'bg-white/5 hover:bg-white/10 text-gold-400 border border-gold-500/20 hover:border-gold-500/40'
                                                : 'bg-gold-500 hover:bg-gold-400 text-black shadow-[0_0_20px_rgba(234,179,8,0.3)] hover:shadow-[0_0_30px_rgba(234,179,8,0.5)]'
                                                }`}
                                        >
                                            <span>{hasSubmittedAny ? (isAr ? 'إضافة عرض لقطعة أخرى' : 'Add offer for another part') : (isAr ? 'تقديم عرض الآن' : 'Submit Offer')}</span>
                                            {!hasSubmittedAny && <ArrowIcon size={18} className={`transition-transform ${isAr ? 'group-hover:-translate-x-1' : 'group-hover:translate-x-1'}`} />}
                                        </button>
                                    );
                                })()}
                            </>
                        )}
                    </GlassCard>

                    {/* 2026 Merchant Governance & SLA Card */}
                    <GlassCard className="bg-[#1A1814] border-gold-500/10 p-6 overflow-hidden relative group z-10">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-gold-500/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-gold-500/10 transition-colors" />
                        
                        <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-6 uppercase tracking-wider">
                            <Scale size={18} className="text-gold-400" />
                            {isAr ? 'حوكمة العروض 2026' : 'Offer Governance 2026'}
                        </h3>

                        <div className="space-y-4 relative z-10">
                            {/* Free edit window (up to 3h) */}
                            <div className="flex gap-3">
                                <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center text-green-400 shrink-0">
                                    <Clock size={16} />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-white mb-0.5">{isAr ? 'نافذة التعديل والتحكم' : 'Edit & Control Window'}</div>
                                    <div className="text-[10px] text-white/40 leading-relaxed">
                                        {exploreOfferT?.governance?.editWindow ||
                                            (isAr
                                                ? 'يمكنك تعديل أو إلغاء عرضك حتى ساعة قبل كشف العروض للعميل.'
                                                : 'You can edit or cancel your offer until 1 hour before offers are revealed.')}
                                    </div>
                                </div>
                            </div>

                            {/* Cancel = violation + re-bid allowed */}
                            <div className="flex gap-3">
                                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400 shrink-0">
                                    <AlertTriangle size={16} />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-white mb-0.5">{isAr ? 'إلغاء وحذف العرض' : 'Cancel & Delete Offer'}</div>
                                    <div className="text-[10px] text-white/40 leading-relaxed">
                                        {exploreOfferT?.governance?.voluntaryWindow ||
                                            (isAr
                                                ? 'إلغاء وحذف العرض يسجّل مخالفة، ويمكنك تقديم عرض جديد على نفس القطعة قبل الساعة الأخيرة.'
                                                : 'Cancelling and deleting an offer records a violation; you may re-bid on the same part before the final hour.')}
                                    </div>
                                </div>
                            </div>

                            {/* Hour 23 cutoff */}
                            <div className="flex gap-3">
                                <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0">
                                    <ShieldCheck size={16} />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-white mb-0.5">{isAr ? 'موعد الإغلاق (ساعة 23)' : 'Cutoff Time (Hour 23)'}</div>
                                    <div className="text-[10px] text-white/40 leading-relaxed">
                                        {exploreOfferT?.governance?.cutoff ||
                                            (isAr
                                                ? 'يتوقف النظام عن استقبال العروض والتعديل والحذف والانسحاب قبل ساعة من نهاية جمع العروض.'
                                                : 'Submission, edit, delete, and withdraw stop 1 hour before collection ends.')}
                                    </div>
                                </div>
                            </div>

                            {/* Monthly 50 deletion quota */}
                            <div className="mt-4 pt-4 border-t border-white/5">
                                <div className="flex items-center justify-between text-[10px] mb-2">
                                    <span className="text-white/40 uppercase font-bold">{isAr ? 'حذف هذا الشهر' : 'Deletions this month'}</span>
                                    <span
                                        className={`font-bold ${monthlyDeletionMetrics.nearLimit ? 'text-red-400' : 'text-gold-400'}`}
                                    >
                                        {monthlyDeletionMetrics.count} / {monthlyDeletionMetrics.limit}
                                    </span>
                                </div>
                                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden relative">
                                    <div className="absolute inset-y-0 left-[70%] w-px bg-orange-500/50 -translate-x-px z-10" title="35 warn" />
                                    <motion.div
                                        key={`monthly-${monthlyDeletionMetrics.count}`}
                                        initial={{ width: 0 }}
                                        animate={{ width: `${monthlyDeletionMetrics.barPercent}%` }}
                                        transition={{ duration: 0.6, ease: 'easeOut' }}
                                        className={`h-full transition-colors ${monthlyDeletionMetrics.atLimit ? 'bg-red-500' : monthlyDeletionMetrics.nearLimit ? 'bg-orange-500' : 'bg-gold-500/40'}`}
                                    />
                                </div>
                                <p className="text-[9px] text-white/30 mt-2">
                                    {isAr
                                        ? `عند 35 تحذير · عند 50 تقييد تقديم عروض 5 أيام. متبقي ${monthlyDeletionMetrics.remaining}.`
                                        : `Warn at 35 · restrict bidding 5 days at 50. ${monthlyDeletionMetrics.remaining} remaining.`}
                                </p>
                            </div>

                            {/* Rules notes */}
                            <div className="mt-4 pt-4 border-t border-white/5 space-y-2 rounded-xl bg-white/[0.03] p-3 border border-white/5">
                                <div className="text-[10px] font-black text-gold-400/80 uppercase tracking-widest">
                                    {isAr ? 'ملاحظات هامة' : 'Important notes'}
                                </div>
                                <ul className="text-[10px] text-white/45 leading-relaxed space-y-1.5 list-disc pr-4 pl-4">
                                    <li>
                                        {isAr
                                            ? 'خلال نافذة التحكم (حتى ساعة قبل الكشف): «تعديل العرض» يحدّث السعر/المواصفات بدون مخالفة. «إلغاء وحذف» يسجّل مخالفة ويُحسب ضمن الحد الشهري، مع السماح بإعادة التقديم على نفس القطعة.'
                                            : 'During the control window (until 1h before reveal): Edit updates the offer with no violation. Cancel & Delete records a violation, counts toward the monthly limit, and still allows re-bidding on the same part.'}
                                    </li>
                                    <li>
                                        {isAr
                                            ? 'بعد إلغاء العرض يمكنك تقديم عرض جديد على نفس القطعة طالما لم تبدأ الساعة الأخيرة قبل كشف العروض.'
                                            : 'After cancelling an offer you may submit a new offer on the same part until the final hour before reveal.'}
                                    </li>
                                    <li>
                                        {isAr
                                            ? 'كل حذف/انسحاب يُحسب على القطعة (+1) ضمن سقف 50 شهرياً للمتجر، ويتجدد كل شهر.'
                                            : 'Each delete/withdraw counts per part (+1) toward the store’s monthly cap of 50, which resets every month.'}
                                    </li>
                                    <li>
                                        {isAr
                                            ? 'عند 50: تقييد تقديم عروض جديد لمدة 5 أيام (أو أطول من الأدمن). باقي اللوحة والطلبات النشطة تبقى متاحة.'
                                            : 'At 50: new-offer bidding is restricted for 5 days (or longer via admin). The rest of the dashboard and active orders stay available.'}
                                    </li>
                                </ul>
                                {Object.keys(partDeletionCounts).length > 0 && (
                                    <div className="pt-2 border-t border-white/5 space-y-1">
                                        <div className="text-[10px] font-bold text-white/50">
                                            {isAr ? 'حذف على قطع هذا الطلب' : 'Deletions on parts in this order'}
                                        </div>
                                        {(order.parts || []).map((p: any) =>
                                            partDeletionCounts[p.id] ? (
                                                <div key={p.id} className="flex justify-between text-[10px] text-white/40">
                                                    <span className="truncate max-w-[70%]">{p.name || p.id}</span>
                                                    <span className="font-mono text-orange-300">{partDeletionCounts[p.id]}</span>
                                                </div>
                                            ) : null,
                                        )}
                                        {partDeletionCounts.__order__ ? (
                                            <div className="flex justify-between text-[10px] text-white/40">
                                                <span>{isAr ? 'طلب (بدون قطعة)' : 'Order (no part)'}</span>
                                                <span className="font-mono text-orange-300">{partDeletionCounts.__order__}</span>
                                            </div>
                                        ) : null}
                                    </div>
                                )}
                            </div>
                        </div>
                    </GlassCard>
                </div>
            </div>

            {/* LIGHTBOX IMPLEMENTATION */}
            <AnimatePresence>
                {isLightboxOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-sm"
                    >
                        <button
                            onClick={() => setIsLightboxOpen(false)}
                            className="absolute top-6 right-6 w-12 h-12 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                        </button>

                        <div className="w-full max-w-5xl px-4 flex items-center justify-between gap-4">
                            <button
                                onClick={() => setLightboxIndex(Math.max(0, lightboxIndex - 1))}
                                disabled={lightboxIndex === 0}
                                className="w-12 h-12 bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-white/10 rounded-full flex items-center justify-center text-white transition-colors shrink-0"
                            >
                                <ChevronDown size={24} className="rotate-90" />
                            </button>

                            <div className="relative aspect-square md:aspect-video w-full max-h-[80vh] flex items-center justify-center">
                                <img
                                    src={lightboxImages[lightboxIndex]}
                                    alt="Enlarged view"
                                    className="max-w-full max-h-full object-contain rounded-lg"
                                />
                            </div>

                            <button
                                onClick={() => setLightboxIndex(Math.min(lightboxImages.length - 1, lightboxIndex + 1))}
                                disabled={lightboxIndex === lightboxImages.length - 1}
                                className="w-12 h-12 bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:hover:bg-white/10 rounded-full flex items-center justify-center text-white transition-colors shrink-0"
                            >
                                <ChevronDown size={24} className="-rotate-90" />
                            </button>
                        </div>

                        {lightboxImages.length > 1 && (
                            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 bg-black/50 rounded-full backdrop-blur-md">
                                {lightboxImages.map((_, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setLightboxIndex(idx)}
                                        className={`w-2 h-2 rounded-full transition-all ${idx === lightboxIndex ? 'bg-gold-500 w-6' : 'bg-white/30 hover:bg-white/50'}`}
                                    />
                                ))}
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* EDIT OFFER CONFIRMATION DIALOG */}
            <AnimatePresence>
                {isEditConfirmDialogOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 20 }}
                            className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#1A1814] border border-gold-500/30 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl relative"
                        >
                            <div className="absolute top-0 right-0 w-32 h-32 bg-gold-500/10 blur-[50px] rounded-full pointer-events-none" />
                            <div className="flex flex-col items-center text-center space-y-4 relative z-10">
                                <div className="w-16 h-16 rounded-full bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
                                    <Edit3 size={32} />
                                </div>
                                <h3 className="text-xl font-bold text-white">
                                    {exploreOfferT?.editConfirmDialog?.title ||
                                        (isAr ? 'متابعة تعديل العرض؟' : 'Continue editing this offer?')}
                                </h3>
                                <p className="text-sm text-white/50 leading-relaxed px-2 whitespace-pre-line">
                                    {exploreOfferT?.editConfirmDialog?.body ||
                                        (isAr
                                            ? 'يمكنك تعديل عرضك خلال 3 ساعات من وقت تقديمه، أو حتى ساعة قبل كشف العروض (أيهما أقرب).\n\nبعد انتهاء مهلة التعديل لن يكون التعديل متاحًا، ويمكنك الانسحاب الطوعي إن بقي الوقت قبل إيقاف التقديم.\n\nهل ترغب في متابعة تعديل العرض؟'
                                            : 'You can edit your offer within 3 hours of submitting it, or until 1 hour before offer reveal (whichever comes first).\n\nAfter the free edit window ends, editing is no longer available. You may voluntarily withdraw if time remains before bidding stops.\n\nDo you want to continue editing the offer?')}
                                </p>
                            </div>
                            <div className="flex flex-col gap-3 mt-8 relative z-10">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!offerPendingEdit?.id) return;
                                        setEditOfferId(offerPendingEdit.id);
                                        setIsBidding(true);
                                        setIsEditConfirmDialogOpen(false);
                                        setOfferPendingEdit(null);
                                    }}
                                    className="w-full py-3.5 rounded-xl bg-gold-600 hover:bg-gold-500 text-white font-bold transition-all shadow-lg flex items-center justify-center gap-2"
                                >
                                    <Edit3 size={18} />
                                    <span>
                                        {exploreOfferT?.editConfirmDialog?.confirm ||
                                            (isAr ? 'نعم، متابعة التعديل' : 'Yes, continue editing')}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsEditConfirmDialogOpen(false);
                                        setOfferPendingEdit(null);
                                    }}
                                    className="w-full py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white font-bold transition-colors border border-white/5"
                                >
                                    {exploreOfferT?.editConfirmDialog?.cancel ||
                                        (isAr ? 'إلغاء' : 'Cancel')}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* CANCEL OFFER WARNING DIALOG */}
            <AnimatePresence>
                {isCancelDialogOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 20 }}
                            className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#1A1814] border border-red-500/30 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl relative"
                        >
                            <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 blur-[50px] rounded-full pointer-events-none" />

                            <div className="flex flex-col items-center text-center space-y-4 relative z-10">
                                <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 shadow-[0_0_30px_rgba(239,68,68,0.1)]">
                                    <AlertTriangle size={32} />
                                </div>
                                <h3 className="text-xl font-bold text-white">
                                    {exploreOfferT?.cancelConfirmDialog?.title ||
                                        (isAr
                                            ? 'هل أنت متأكد من رغبتك في إلغاء وحذف العرض؟'
                                            : 'Are you sure you want to cancel and delete this offer?')}
                                </h3>
                                <ul className="w-full text-sm text-white/50 leading-relaxed px-2 space-y-2 text-start list-disc list-inside">
                                    {(
                                        exploreOfferT?.cancelConfirmDialog?.bullets ||
                                        (isAr
                                            ? [
                                                  'سيتم تسجيل مخالفة على المتجر بسبب إلغاء العرض.',
                                                  'يمكنك تقديم عرض جديد على نفس القطعة طالما لم تبدأ الساعة الأخيرة قبل كشف العروض.',
                                                  'في الساعة الأخيرة قبل كشف العروض لن يكون بإمكانك حذف أو تعديل العرض.',
                                              ]
                                            : [
                                                  'A violation will be recorded against the store for cancelling the offer.',
                                                  'You may submit a new offer on the same part until the final hour before reveal.',
                                                  'In the final hour before reveal you will no longer be able to edit or delete the offer.',
                                              ])
                                    ).map((line: string, idx: number) => (
                                        <li key={idx}>{line}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="flex flex-col gap-3 mt-8 relative z-10">
                                <button
                                    type="button"
                                    onClick={handleCancelOffer}
                                    disabled={isCancelling}
                                    className="w-full py-3.5 rounded-xl bg-red-500 hover:bg-red-400 text-white font-bold transition-all shadow-lg hover:shadow-red-500/20 active:scale-98 flex items-center justify-center gap-2"
                                >
                                    {isCancelling ? (
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <AlertTriangle size={18} />
                                    )}
                                    <span>
                                        {exploreOfferT?.cancelConfirmDialog?.confirm ||
                                            (isAr ? 'تأكيد إلغاء وحذف العرض' : 'Confirm Cancel & Delete')}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsCancelDialogOpen(false);
                                        setOfferToCancel(null);
                                    }}
                                    disabled={isCancelling}
                                    className="w-full py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white font-bold transition-colors border border-white/5"
                                >
                                    {exploreOfferT?.cancelConfirmDialog?.cancel ||
                                        (isAr ? 'تراجع (الاحتفاظ بالعرض)' : 'Keep Offer')}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* PREPARATION CONFIRMATION DIALOG */}
            <AnimatePresence>
                {isPrepareDialogOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 20 }}
                            className="w-full max-w-md bg-[#1A1814] border border-blue-500/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden"
                        >
                            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-[50px] rounded-full pointer-events-none" />
                            
                            <div className="flex flex-col items-center text-center space-y-4">
                                <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shadow-[0_0_30px_rgba(59,130,246,0.1)]">
                                    <Package size={32} />
                                </div>
                                <h3 className="text-xl font-bold text-white">
                                    {isAr ? 'تأكيد تجهيز القطعة' : 'Confirm part preparation'}
                                </h3>
                                {prepareTarget?.name && (
                                    <p className="text-gold-400 font-bold text-sm break-words">
                                        {prepareTarget.name}
                                    </p>
                                )}
                                <p className="text-sm text-white/50 leading-relaxed px-2">
                                    {isAr
                                        ? 'هل هذه القطعة مغلفة بشكل محكم وجاهزة للتوثيق؟ التوثيق يتم لكل قطعة على حدة في الخطوة التالية.'
                                        : 'Is this part securely packed and ready for verification? Each part is verified separately in the next step.'}
                                </p>
                            </div>

                            <div className="flex flex-col gap-3 mt-8">
                                <button
                                    onClick={handleMarkPrepared}
                                    disabled={isPreparing}
                                    className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold transition-all shadow-lg hover:shadow-blue-500/20 active:scale-98 flex items-center justify-center gap-2"
                                >
                                    {isPreparing ? (
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <CheckCircle2 size={18} />
                                    )}
                                    <span>{isAr ? 'نعم، القطعة جاهزة للتوثيق' : 'Yes, ready for verification'}</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setIsPrepareDialogOpen(false);
                                        setPrepareTarget(null);
                                    }}
                                    disabled={isPreparing}
                                    className="w-full py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white font-bold transition-colors border border-white/5"
                                >
                                    {isAr ? 'إلغاء' : 'Cancel'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* EMBEDDED SUBMIT OFFER MODAL FORM */}
            <SubmitOfferModal
                isOpen={isBidding}
                onClose={() => {
                    setIsBidding(false);
                    setEditOfferId(null);
                }}
                editOfferId={editOfferId}
                blockedPartIds={blockedPartIds}
                requestDetails={
                    order
                        ? {
                              id: order.id,
                              car: order.car,
                              part: order.part,
                              parts: order.parts,
                              vehicle: order.vehicle,
                              vin: order.vin,
                              date: order.date,
                              createdAt: order.createdAt,
                              offers: order.offers,
                              destinationCountry: order.destinationCountry,
                          }
                        : null
                }
                existingOffers={myOffers} // Pass offers back so modal enforces locks
                onSubmit={async () => {
                    setIsBidding(false);
                    setEditOfferId(null);
                    await fetchDashboardStats();
                    await fetchMyOffers();
                }}
            />
        </motion.div>
    );
};
