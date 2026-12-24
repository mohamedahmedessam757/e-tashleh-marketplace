import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GlassCard } from '../ui/GlassCard';
import { Button } from '../ui/Button';
import { Badge, StatusType } from '../ui/Badge';
import { StatusTimeline } from '../ui/StatusTimeline';
import type { FulfillmentSummaryPartHint } from '../ui/StatusTimeline';
import { VerificationPhaseBanner, shouldShowVerificationBanner } from '../ui/VerificationPhaseBanner';
import {
    ReturnDisputePhaseBanner,
    shouldShowReturnDisputeBanner,
} from '../ui/ReturnDisputePhaseBanner';
import { formatOrderDisplayId } from '../../utils/orderDisplayId';
import { resolveWarrantyClaimFromOffer } from '../../utils/resolveCasePartName';
import { OfferCard } from './OfferCard';
import { PartOffersDrawer } from './PartOffersDrawer';
import { ChevronRight, ChevronLeft, Calendar, FileText, Package, Clock, Shield, Truck, Search, MapPin, Star, AlertTriangle, RefreshCcw, CheckCircle2, XCircle, Loader2, Eye, ChevronUp, ExternalLink, Lock, ShoppingBag } from 'lucide-react';
import { CloseIconButton } from '../ui/CloseIconButton';
import { useLanguage } from '../../contexts/LanguageContext';
import { useCheckoutStore } from '../../stores/useCheckoutStore';
import { useChatStore } from '../../stores/useChatStore';
import { useOrderStore, Order, OrderOffer } from '../../stores/useOrderStore';
import { useOrderById } from '../../hooks/useOrderById';
import { useOrderRealtimeSync } from '../../hooks/useOrderRealtimeSync';
import { isAcceptedOfferStatus, isVisibleMarketplaceOffer, isRejectedOfferStatus } from '../../utils/offerStatusHelpers';
import { getOrderExpiryScenario, getExpiredPartsWithoutOffers, getDisplayOrderStatus, ackExpiryModalSeen, isExpiryModalSeen, type OrderExpiryScenario } from '../../utils/orderExpiryHelpers';
import { getOrderPaymentDisplay, getOrderPaymentDisplayClasses } from '../../utils/orderPaymentDisplay';
import { useEnforceExpiredOrderSla } from '../../hooks/useEnforceExpiredOrderSla';
import { writeCreateOrderPrefill, useCreateOrderStore } from '../../stores/useCreateOrderStore';
import { isShippingClass } from '../../utils/shippingClass';
import { getServerNowMs, syncServerClock } from '../../utils/serverClock';
import { PartCorrectionStatus } from './shared/PartCorrectionStatus';
import { useOrderChatStore } from '../../stores/useOrderChatStore';
import { useNotificationStore } from '../../stores/useNotificationStore';
import { TrackingView } from './tracking/TrackingView';
import { ReviewModal } from './reviews/ReviewModal';
import { PolicyChangeBanner } from '../ui/PolicyChangeBanner';
import { ReturnRequestModal } from './resolution/ReturnRequestModal';
import { DisputeModal } from './resolution/DisputeModal';
import { OrderExpiredModal } from './OrderExpiredModal';
import { OrderInvoicesPanel } from './shared/OrderInvoicesPanel';
import { OrderWaybillsPanel } from './shared/OrderWaybillsPanel';
import { shouldShowWaybillTab } from '../../utils/waybillTabVisibility';
import { PartAssemblyCartTimer } from './shared/PartAssemblyCartTimer';
import { ShipmentBatchCard } from './shared/ShipmentBatchCard';
import { useShipmentsStore } from '../../stores/useShipmentsStore';
import { ShipmentTracker } from './shipments/ShipmentTracker';
import { OrderCountdown } from '../ui/OrderCountdown';
import { OrderStatusCountdown } from '../ui/OrderStatusCountdown';
import { WarrantyProtectionCard } from '../ui/WarrantyProtectionCard';
import {
    PartPreparationAlert,
    orderHasPartPreparationTimer,
} from './shared/PartPreparationAlert';
import { useResolutionStore } from '../../stores/useResolutionStore';
import { bumpFulfillmentSummary } from '../../utils/fulfillmentSummarySync';
import { POST_DELIVERY_RETURN_DISPUTE_HOURS } from '../../utils/orderSla';
import { ShippingPaymentCard } from './resolution/ShippingPaymentCard';
import { AdjudicationFeePaymentCard } from './resolution/AdjudicationFeePaymentCard';
import { isOrderChatClosedStatus } from '../../utils/orderChatLock';
import {
    getOrderReview,
    getReviewableOffers,
    getReviewedOfferIds,
    isOfferEligibleForReview,
    resolveReviewTarget,
} from '../../utils/reviewHelpers';
import { parseImageList, resolveMediaSrc, resolvePartPrimaryImage } from '../../utils/partMedia';
import { shippingClassShortLabel } from '../../utils/shippingClass';
import { shippingCountryLabel } from '../../utils/shippingCountries';
import { ordersApi } from '../../services/api/orders';
import {
    getFulfillmentLabel,
    getVerificationDocForOffer,
    merchantOfferNeedsCorrection,
    computeShipmentDeliverySummary,
    allShipmentBatchesDelivered,
    getOrderTimelineStepIndex,
    pickPrimaryOutboundShipment,
    resolveOrderTimelineStatus,
} from '../../utils/offerFulfillmentHelpers';
import { PlatformVideoHelp } from '../ui/PlatformVideoHelp';
import { MerchantHandoverPendingBanner } from './shared/MerchantHandoverPendingBanner';
import { CartShipmentBadge } from './shared/CartShipmentBadge';
import { PartShipmentStatus } from './shared/PartShipmentStatus';
import { PartialShippingProgressCard } from './shared/PartialShippingProgressCard';
import { PartialDeliveryProgressCard } from './shared/PartialDeliveryProgressCard';
import { PartReturnWindowCard, PartReturnWindowOffer } from './shared/PartReturnWindowCard';
import { useOrderFulfillmentSummary } from '../../hooks/useOrderFulfillmentSummary';
import type { EligibleResolutionPart } from './resolution/resolutionTypes';
import {
    areAllPartsReadyForCheckout,
    collectPaidOfferIdsFromOrder,
    getAcceptedOffersFromList,
    hasRemainingPaymentDue,
    isOfferConsideredPaid,
    shouldShowContinuePaymentButton,
    isOrderStatusPayable,
} from '../../utils/checkoutPaymentHelpers';
import { PendingStoreReviewBanner } from './shared/PendingStoreReviewBanner';
import { MultiItemCompletionBadge } from './shared/MultiItemCompletionBadge';
import { MultiItemResolutionProgress } from './shared/MultiItemResolutionProgress';
import { readDashboardDeepLink } from '../../utils/widersDeepLink';
import { isOrderExpired as isOrderPastDeadline } from '../../utils/dateUtils';

interface OrderDetailsProps {
    orderId: string | null;
    onBack: () => void;
    onNavigate: (path: string, id?: any) => void;
}

const REJECT_REASON_OPTIONS: Array<{ value: string; ar: string; en: string }> = [
    { value: 'السعر مرتفع جداً', ar: 'السعر مرتفع جداً', en: 'Price is too high' },
    { value: 'لا يوجد ضمان', ar: 'لا يوجد ضمان', en: 'No warranty' },
    { value: 'وقت التسليم طويل', ar: 'وقت التسليم طويل', en: 'Delivery time is too long' },
    { value: 'القطعة غير متوفرة', ar: 'القطعة غير متوفرة', en: 'Part is not available' },
    { value: 'جودة القطعة غير مناسبة', ar: 'جودة القطعة غير مناسبة', en: 'Part quality is not suitable' },
    { value: 'مشكلة في التواصل مع التاجر', ar: 'مشكلة في التواصل مع التاجر', en: 'Issue communicating with merchant' },
    { value: 'وجدت عرض أفضل', ar: 'وجدت عرض أفضل', en: 'Found a better offer' },
    { value: 'غير مهتم بالعرض', ar: 'غير مهتم بالعرض', en: 'Not interested' },
    { value: 'أسباب أخرى', ar: 'أسباب أخرى', en: 'Other reasons' },
];




export const CountdownTimer = ({ targetDate, label, compact = false, hideExpiredText = false }: { targetDate: string, label?: string, compact?: boolean, hideExpiredText?: boolean }) => {
    const { t } = useLanguage();
    const [timeLeft, setTimeLeft] = useState<{ h: number, m: number, s: number } | null>(null);

    useEffect(() => {
        const tick = () => {
            const now = getServerNowMs();
            const target = new Date(targetDate).getTime();
            const diff = target - now;

            if (diff <= 0) {
                setTimeLeft(null);
            } else {
                const h = Math.floor(diff / (1000 * 60 * 60));
                const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((diff % (1000 * 60)) / 1000);
                setTimeLeft({ h, m, s });
            }
        };
        tick();
        // List cards use compact: still tick every 1s so merchant governance timers stay live
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [targetDate, compact]);

    if (!timeLeft) return hideExpiredText ? null : <span className="text-red-500 font-bold text-xs">{t.dashboard.common?.expired || 'Expired'}</span>;

    return (
        <div className={`flex ${compact ? 'flex-row items-center gap-2' : 'flex-col items-end'}`}>
            {label && <span className={`${compact ? 'text-xs text-white/60' : 'text-[10px] text-white/40 mb-1'}`}>{label}</span>}
            <div className={`flex gap-1 text-gold-400 font-mono font-bold ${compact ? 'text-xs' : 'text-sm'}`}>
                {compact && <Clock size={12} className="text-white/40 mr-1" />}
                <span>{String(timeLeft.h).padStart(2, '0')}</span>:
                <span>{String(timeLeft.m).padStart(2, '0')}</span>:
                <span>{String(timeLeft.s).padStart(2, '0')}</span>
            </div>
        </div>
    );
};

export const WarrantyBadge = ({ endDate, status, onReplace }: { endDate: string, status: string, onReplace?: () => void }) => {
    const { t, language } = useLanguage();
    const isAr = language === 'ar';
    const [timeLeft, setTimeLeft] = useState<{ d: number, h: number, m: number } | null>(null);

    useEffect(() => {
        const calculate = () => {
            const now = getServerNowMs();
            const target = new Date(endDate).getTime();
            const diff = target - now;

            if (diff <= 0) {
                setTimeLeft(null);
            } else {
                const d = Math.floor(diff / (1000 * 60 * 60 * 24));
                const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                setTimeLeft({ d, h, m });
            }
        };
        calculate();
        const interval = setInterval(calculate, 60000); // Update every minute
        return () => clearInterval(interval);
    }, [endDate]);

    const isExpired = !timeLeft || status === 'WARRANTY_EXPIRED';

    return (
        <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`flex items-center gap-3 px-4 py-2 rounded-2xl border backdrop-blur-md shadow-lg transition-all ${
                isExpired 
                ? 'bg-zinc-500/10 border-zinc-500/20 text-zinc-400' 
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-emerald-500/10'
            }`}
        >
            <div className={`relative ${!isExpired && 'animate-pulse'}`}>
                <Shield size={18} className={isExpired ? 'text-zinc-500' : 'text-emerald-400'} />
                {!isExpired && <div className="absolute inset-0 bg-emerald-400 blur-md opacity-30" />}
            </div>
            
            <div className="flex flex-col">
                <span className="text-[10px] font-black uppercase tracking-widest opacity-60">
                    {isAr ? 'حماية الضمان 2026' : '2026 Warranty Protection'}
                </span>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">
                        {isExpired 
                            ? (isAr ? 'الضمان منتهي' : 'Warranty Expired') 
                            : (isAr ? `ينتهي خلال: ${timeLeft.d} يوم و ${timeLeft.h} س` : `Ends in: ${timeLeft.d}d ${timeLeft.h}h`)
                        }
                    </span>
                    {!isExpired && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onReplace?.(); }}
                            className="ms-3 px-3 py-1 bg-emerald-500 text-black text-[10px] font-black rounded-lg hover:bg-emerald-400 transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
                        >
                            {isAr ? 'استبدال القطعة' : 'REPLACE PART'}
                        </button>
                    )}
                </div>
            </div>
        </motion.div>
    );
};

export const OrderDetails: React.FC<OrderDetailsProps> = ({ orderId, onBack, onNavigate }) => {
    const { t, language } = useLanguage();
    const { checkSLA, updateOrderStatus, cancelOrder, canCancelOrder } = useOrderStore();
    const { setSelectedOffer: setSelectedOfferAction } = useCheckoutStore();
    const { fetchChat } = useOrderChatStore();
    const { addNotification } = useNotificationStore();
    const { shipments, fetchShipments } = useShipmentsStore();
    const { cases, fetchCases } = useResolutionStore();
    // UI State
    const [selectedOffer, setSelectedOffer] = useState<string | null>(null);
    const [acceptLoadingOfferId, setAcceptLoadingOfferId] = useState<string | null>(null);
    const [chatLoading, setChatLoading] = useState(false);
    const chatOpeningRef = React.useRef(false);
    const [showTracking, setShowTracking] = useState(false);
    const [isLoadingSupport, setIsLoadingSupport] = useState(false);
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [reviewOfferId, setReviewOfferId] = useState<string | undefined>(undefined);
    const [reviewedOfferIds, setReviewedOfferIds] = useState<Set<string>>(() => new Set());
    const [showReturnModal, setShowReturnModal] = useState(false);
    const [showDisputeModal, setShowDisputeModal] = useState(false);
    const [showExpiredModal, setShowExpiredModal] = useState(false);
    const [expiredModalVariant, setExpiredModalVariant] = useState<OrderExpiryScenario>('no_offers');
    const [expiryTick, setExpiryTick] = useState(0);
    const [isRenewing, setIsRenewing] = useState(false);
    const [selectedReorderPartIds, setSelectedReorderPartIds] = useState<Set<string>>(() => new Set());
    const [lightboxImage, setLightboxImage] = useState<string | null>(null);
    const deepLink = useMemo(() => readDashboardDeepLink(), []);
    const [activeTab, setActiveTab] = useState<'overview' | 'invoices' | 'waybills'>(
        deepLink.tab ?? 'overview',
    );
    const [returnInitialReason, setReturnInitialReason] = useState<string | undefined>(undefined);
    const [resolutionPart, setResolutionPart] = useState<{
        orderPartId?: string;
        partName: string;
        merchantName: string;
    } | null>(null);

    // Rejection State
    const [offerToReject, setOfferToReject] = useState<OrderOffer | null>(null);
    const [rejectReason, setRejectReason] = useState('');
    const [customRejectReason, setCustomRejectReason] = useState('');
    const [isRejecting, setIsRejecting] = useState(false);

    // Part Offers Drawer state
    const [drawerPart, setDrawerPart] = useState<{
        id: string;
        name: string;
        description?: string;
        image?: string;
        index: number;
    } | null>(null);
    const [isConfirmingDelivery, setIsConfirmingDelivery] = useState(false);
    const [deliveryNote, setDeliveryNote] = useState('');
    const [showConfirmDeliveryModal, setShowConfirmDeliveryModal] = useState(false);

    const order = useOrderById(orderId || undefined);

    React.useEffect(() => {
        if (!order) return;
        setReviewedOfferIds(getReviewedOfferIds(order));
    }, [order?.id, order?.reviews, order?.review]);

    const [detailFetchState, setDetailFetchState] = useState<'idle' | 'loading' | 'missing'>(
        orderId && !order ? 'loading' : 'idle',
    );

    useEffect(() => {
        if (!orderId) {
            setDetailFetchState('idle');
            return;
        }
        if (order) {
            setDetailFetchState('idle');
            return;
        }
        let cancelled = false;
        setDetailFetchState('loading');
        void useOrderStore
            .getState()
            .fetchOrder(String(orderId))
            .then(() => {
                if (cancelled) return;
                const found = useOrderStore
                    .getState()
                    .orders.find((o) => String(o.id) === String(orderId));
                setDetailFetchState(found ? 'idle' : 'missing');
            })
            .catch(() => {
                if (!cancelled) setDetailFetchState('missing');
            });
        return () => {
            cancelled = true;
        };
    }, [orderId, order]);

    useOrderRealtimeSync(orderId, { includeReviews: true });
    useEnforceExpiredOrderSla(order);
    const displayStatus = order ? getDisplayOrderStatus(order) : '';
    const shipment = pickPrimaryOutboundShipment(shipments, orderId || '');
    const fulfillmentSummary = useOrderFulfillmentSummary(orderId || undefined, order);

    const timelineStatus = useMemo(
        () =>
            resolveOrderTimelineStatus(
                order?.status,
                shipment?.status ?? order?.shipments?.[0]?.status,
            ),
        [order?.status, order?.shipments, shipment?.status],
    );

    const shipmentDeliverySummary = useMemo(
        () => computeShipmentDeliverySummary(order?.shipments, order?.status),
        [order?.shipments, order?.status],
    );

    const canConfirmFullReceipt = useMemo(() => {
        if (!order || order.status !== 'SHIPPED') return false;
        return allShipmentBatchesDelivered(order.shipments);
    }, [order?.status, order?.shipments]);

    const drawerOffers = useMemo(() => {
        if (!drawerPart || !order?.offers) return [];
        return order.offers.filter(
            (o: any) =>
                String(o.orderPartId) === String(drawerPart.id) &&
                isVisibleMarketplaceOffer(o),
        );
    }, [drawerPart, order?.offers]);

    const drawerSelectedOfferId = useMemo(() => {
        if (!drawerPart || !order?.offers) return null;
        return (
            order.offers.find(
                (o: any) =>
                    String(o.orderPartId) === String(drawerPart.id) &&
                    isAcceptedOfferStatus(o.status),
            )?.id ?? null
        );
    }, [drawerPart, order?.offers]);

    // Re-check selection/offer/collection deadlines while customer stays on the page
    useEffect(() => {
        if (!order) return;
        if (!['AWAITING_SELECTION', 'AWAITING_OFFERS', 'CANCELLED', 'COLLECTING_OFFERS'].includes(order.status)) return;
        const id = setInterval(() => setExpiryTick((t) => t + 1), 5000);
        return () => clearInterval(id);
    }, [order?.status]);

    // Show expired modal when pre-payment window closes (no offers or selection timeout)
    useEffect(() => {
        if (!order) return;

                const visible = order.offers?.filter((o: any) => isVisibleMarketplaceOffer(o)) || [];
        const accepted = order.offers?.filter((o: any) => isAcceptedOfferStatus(o.status)) || [];
        const scenario = getOrderExpiryScenario({
            orderId: order.id,
            order: {
                status: order.status,
                createdAt: order.createdAt,
                date: order.date,
                updatedAt: order.updatedAt,
                requestType: order.requestType,
                selectionDeadlineAt: order.selectionDeadlineAt,
                revealOffersAt: order.revealOffersAt,
            },
            offers: order.offers,
            parts: order.parts?.map((p) => ({ id: p.id, name: p.name })) ?? [],
            visibleOffersCount: visible.length,
            acceptedOffersCount: accepted.length,
        });

        if (!scenario) return;

        if (isExpiryModalSeen(order.id, scenario)) return;

        setExpiredModalVariant(scenario);
        const timer = setTimeout(() => setShowExpiredModal(true), 500);
        return () => clearTimeout(timer);
    }, [order, order?.status, order?.offers, expiryTick]);

    // Light refetch while on page so cron cancel / reveal is reflected without full remount
    useEffect(() => {
        if (!order?.id) return;
        if (!['AWAITING_SELECTION', 'AWAITING_OFFERS', 'COLLECTING_OFFERS'].includes(order.status)) return;
        if (expiryTick === 0) return;
        void useOrderStore.getState().fetchOrder(order.id);
    }, [expiryTick, order?.id, order?.status]);

    useEffect(() => {
        if (orderId) {
            fetchCases('customer');
        }
    }, [orderId]);

    const isCustomerShippingDueCase = (c: (typeof cases)[number]) =>
        String(c.orderId) === String(orderId) &&
        c.shippingPaymentStatus === 'PENDING' &&
        !['RESOLVED', 'CLOSED', 'CANCELLED'].includes(c.status);

    const isCustomerAdjudicationFeeCase = (c: (typeof cases)[number]) =>
        String(c.orderId) === String(orderId) &&
        c.adjudicationFeePayee === 'CUSTOMER' &&
        Number(c.adjudicationFeeAmount || 0) > 0 &&
        (c.adjudicationFeePaymentStatus === 'PENDING' || c.adjudicationFeePaymentStatus === 'PAID');

    /** Every customer payment case on this order (one per part on multi-part orders), unpaid first. */
    const customerPaymentCases = useMemo(() => {
        const list = cases.filter(
            (c) => isCustomerShippingDueCase(c) || isCustomerAdjudicationFeeCase(c),
        );
        const isUnpaid = (c: (typeof cases)[number]) =>
            c.shippingPaymentStatus === 'PENDING' || c.adjudicationFeePaymentStatus === 'PENDING';
        return [...list].sort((a, b) => Number(isUnpaid(b)) - Number(isUnpaid(a)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cases, orderId]);

    const openResolutionCase = cases.find(
        (c) =>
            c.orderId === orderId &&
            (c.type === 'return' || c.type === 'dispute') &&
            !['RESOLVED', 'CLOSED', 'CANCELLED', 'REFUNDED'].includes(c.status),
    );

    // موافق = acknowledged: persist the "don't show again" flag for this scenario, always.
    const handleCloseExpiredModal = () => {
        if (order) ackExpiryModalSeen(order.id, expiredModalVariant);
        setShowExpiredModal(false);
    };

    useEffect(() => {
        checkSLA();
        fetchShipments();
    }, [orderId, checkSLA, fetchShipments]);

    // Auto-open drawer for specific part if requested from checkout
    useEffect(() => {
        const { openDrawerForPartId, setOpenDrawerForPartId } = useCheckoutStore.getState();
        if (openDrawerForPartId && order?.parts) {
            const partIdx = order.parts.findIndex(p => p.id === openDrawerForPartId);
            if (partIdx !== -1) {
                const p = order.parts[partIdx];
                const partImgSrc = resolvePartPrimaryImage(p, order.partImages);

                // Small timeout to ensure DOM is ready and modal transitions don't conflict
                setTimeout(() => {
                    setDrawerPart({
                        id: String(p.id),
                        name: p.name,
                        description: p.description,
                        image: partImgSrc,
                        index: partIdx
                    });
                }, 100);
            }
            // Clear it so it doesn't trigger again
            setOpenDrawerForPartId(null);
        }
    }, [order]);

    const expiredReorderPartIdsKey = useMemo(() => {
        if (!order || (order.parts?.length ?? 0) <= 1) return '';
        const ctx = {
            status: order.status,
            createdAt: order.createdAt,
            date: order.date,
            updatedAt: order.updatedAt,
            requestType: order.requestType,
            selectionDeadlineAt: order.selectionDeadlineAt,
            revealOffersAt: order.revealOffersAt,
        };
        const expired = getExpiredPartsWithoutOffers(
            ctx,
            order.offers,
            order.parts?.map((p) => ({ id: p.id, name: p.name })) ?? [],
        );
        return expired
            .map((p) => p.id)
            .sort()
            .join(',');
    }, [order]);

    useEffect(() => {
        if (!expiredReorderPartIdsKey) {
            setSelectedReorderPartIds(new Set());
            return;
        }
        setSelectedReorderPartIds(new Set(expiredReorderPartIdsKey.split(',').filter(Boolean)));
    }, [expiredReorderPartIdsKey]);

    const partResolutionByOfferId = useMemo(() => {
        const map = new Map<string, FulfillmentSummaryPartHint>();
        fulfillmentSummary?.parts?.forEach((p) => {
            if (p.offerId) map.set(p.offerId, p);
        });
        return map;
    }, [fulfillmentSummary]);

    const refreshResolutionUi = () => {
        if (!order?.id) return;
        void fetchCases('customer', true);
        void useOrderStore.getState().fetchOrder(order.id);
        bumpFulfillmentSummary(order.id);
    };

    const partHasOpenResolutionCase = (offerId: string, orderPartId: string) =>
        cases.some(
            (c) =>
                String(c.orderId) === String(orderId) &&
                (c.type === 'return' || c.type === 'dispute') &&
                !['RESOLVED', 'CLOSED', 'CANCELLED', 'REFUNDED'].includes(c.status) &&
                (String(c.offerId || '') === String(offerId) ||
                    String(c.orderPartId || '') === String(orderPartId)),
        );

    const clientReturnEligible = (
        deliveredAt?: string | null,
        resolutionLocked?: boolean,
        hasOpenCase?: boolean,
    ) => {
        if (hasOpenCase || resolutionLocked) return false;
        if (!deliveredAt) return false;
        const ends =
            new Date(deliveredAt).getTime() + POST_DELIVERY_RETURN_DISPUTE_HOURS * 60 * 60 * 1000;
        return Date.now() < ends;
    };

    const eligibleResolutionParts = useMemo((): EligibleResolutionPart[] => {
        if (!order || !fulfillmentSummary?.parts?.length) return [];
        return fulfillmentSummary.parts
            .filter((p) => p.isReturnEligible && p.orderPartId && !p.hasOpenCase)
            .map((p) => {
                const offer = order.offers?.find((o) => String(o.id) === String(p.offerId));
                return {
                    offerId: p.offerId,
                    orderId: order.id,
                    orderPartId: p.orderPartId!,
                    partName: p.partName,
                    merchantName: offer?.merchantName ?? order.merchantName ?? 'Store',
                    orderNumber: order.orderNumber,
                    returnWindowEndsAt: p.returnWindowEndsAt,
                    isReturnEligible: p.isReturnEligible,
                };
            });
    }, [fulfillmentSummary, order]);

    if (!order) {
        if (detailFetchState === 'loading' || (orderId && detailFetchState !== 'missing')) {
            return (
                <div className="text-white text-center py-16 flex flex-col items-center gap-3">
                    <Loader2 className="animate-spin text-gold-500" size={28} />
                    <p className="text-white/50 text-sm">
                        {language === 'ar' ? 'جاري تحميل الطلب...' : 'Loading order...'}
                    </p>
                </div>
            );
        }
        return (
            <div className="text-white text-center py-10">
                {t.dashboard.common?.notFound || 'Order not found'}
            </div>
        );
    }

    const visibleOffers = order.offers?.filter((o: any) => isVisibleMarketplaceOffer(o)) || [];
    const acceptedOffers = order.offers?.filter((o: any) => isAcceptedOfferStatus(o.status)) || [];
    const orderExpiryContext = {
        status: order.status,
        createdAt: order.createdAt,
        date: order.date,
        updatedAt: order.updatedAt,
        requestType: order.requestType,
        selectionDeadlineAt: order.selectionDeadlineAt,
        revealOffersAt: order.revealOffersAt,
    };
    const expiryScenario = getOrderExpiryScenario({
        orderId: order.id,
        order: orderExpiryContext,
        offers: order.offers,
        parts: order.parts?.map((p) => ({ id: p.id, name: p.name })) ?? [],
        visibleOffersCount: visibleOffers.length,
        acceptedOffersCount: acceptedOffers.length,
    });
    const firstAcceptedOffer = acceptedOffers[0];
    const isMultiPartOrder = (order.parts?.length ?? 0) > 1;
    const isDeliveredLike = ['DELIVERED', 'PARTIALLY_DELIVERED', 'DELIVERED_TO_CUSTOMER'].includes(
        order.status,
    );

    const BackIcon = language === 'ar' ? ChevronRight : ChevronLeft;

    const openReturnForPart = (
        offer: PartReturnWindowOffer,
        opts?: { initialReason?: string },
    ) => {
        setResolutionPart({
            orderPartId: offer.orderPartId || undefined,
            partName: offer.partName,
            merchantName: offer.merchantName,
        });
        setReturnInitialReason(opts?.initialReason);
        setShowReturnModal(true);
    };

    const openDisputeForPart = (offer: PartReturnWindowOffer) => {
        setResolutionPart({
            orderPartId: offer.orderPartId || undefined,
            partName: offer.partName,
            merchantName: offer.merchantName,
        });
        setShowDisputeModal(true);
    };

    const modalPartName = resolutionPart?.partName ?? order?.part ?? 'Part';
    const modalMerchantName = resolutionPart?.merchantName ?? order?.merchantName ?? 'Store';
    const modalOrderPartId = isMultiPartOrder ? resolutionPart?.orderPartId : undefined;

    const expiredPartsWithoutOffers = isMultiPartOrder
        ? getExpiredPartsWithoutOffers(
              orderExpiryContext,
              order.offers,
              order.parts?.map((p) => ({ id: p.id, name: p.name })) ?? [],
          )
        : [];
    const expiredPartIdsWithoutOffers = new Set(expiredPartsWithoutOffers.map((p) => p.id));
    const paidOfferIdsForBanner = collectPaidOfferIdsFromOrder(order);

    const handleReorderSelectedParts = async (explicitPartIds?: string[]) => {
        const make = order.vehicle?.make || (order as { vehicleMake?: string }).vehicleMake;
        const model = order.vehicle?.model || (order as { vehicleModel?: string }).vehicleModel;
        const yearRaw = order.vehicle?.year ?? (order as { vehicleYear?: number | string }).vehicleYear;
        if (!make || !model || !order.parts?.length) {
            useNotificationStore.getState().addNotification({
                type: 'SYSTEM',
                titleAr: 'تنبيه',
                titleEn: 'Notice',
                messageAr: 'تعذر تجهيز إعادة الطلب: بيانات المركبة غير مكتملة.',
                messageEn: 'Cannot start reorder: vehicle details are incomplete.',
                recipientRole: 'CUSTOMER',
            });
            return;
        }

        const ids =
            explicitPartIds?.length
                ? explicitPartIds
                : Array.from(selectedReorderPartIds);
        if (!ids.length) {
            useNotificationStore.getState().addNotification({
                type: 'SYSTEM',
                titleAr: 'تنبيه',
                titleEn: 'Notice',
                messageAr:
                    (t.dashboard.orders as any)?.partNoOffers?.noneSelected ||
                    'حدد قطعة واحدة على الأقل',
                messageEn:
                    (t.dashboard.orders as any)?.partNoOffers?.noneSelected ||
                    'Select at least one part',
                recipientRole: 'CUSTOMER',
            });
            return;
        }

        const selectedParts = order.parts.filter((p) => ids.includes(p.id));
        if (!selectedParts.length) return;

        const asMultiple = selectedParts.length >= 2;
        const rules = t.dashboard.createOrder.rules;
        const formatRemaining = (ms: number) => {
            if (ms <= 0) return '00:00:00';
            const totalSec = Math.floor(ms / 1000);
            const h = Math.floor(totalSec / 3600);
            const m = Math.floor((totalSec % 3600) / 60);
            const s = totalSec % 60;
            return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
        };

        try {
            await syncServerClock(true);
            const quota = await ordersApi.getCreateQuota();
            const now = getServerNowMs();
            const unlockLabel = rules?.unlockIn || (language === 'ar' ? 'يفتح بعد' : 'Unlocks in');

            if (asMultiple) {
                const blockingId = quota.multiple.blockingOrderId;
                const exemptSameSource = blockingId && blockingId === order.id;
                if (!quota.multiple.canCreate && !exemptSameSource) {
                    const unlockMs = quota.multiple.unlockAt
                        ? Math.max(0, new Date(quota.multiple.unlockAt).getTime() - now)
                        : 0;
                    const wait =
                        unlockMs > 0
                            ? `\n${unlockLabel} ${formatRemaining(unlockMs)}`
                            : '';
                    useNotificationStore.getState().addNotification({
                        type: 'SYSTEM',
                        titleAr: 'الطلب المجمع غير متاح الآن',
                        titleEn: 'Multiple request unavailable now',
                        messageAr:
                            (rules?.multipleCooldown ||
                                'لا يمكنك تقديم طلب مجمع آخر إلا بعد مرور المدة على طلبك المجمع السابق.') +
                            wait,
                        messageEn:
                            (rules?.multipleCooldown ||
                                'You cannot submit another multiple request until the previous window ends.') +
                            wait,
                        recipientRole: 'CUSTOMER',
                    });
                    return;
                }
            }
            // Single-part reorder from this multi order is quota-exempt on the server
            // (assertCanCreate + reorderExempt). No client block here.
        } catch {
            // Soft-fail: backend still enforces on submit; continue with prefill.
        }

        const toHttpUrls = (images: unknown): string[] => {
            const list = Array.isArray(images)
                ? images
                : typeof images === 'string'
                  ? (() => {
                        try {
                            const parsed = JSON.parse(images);
                            return Array.isArray(parsed) ? parsed : [images];
                        } catch {
                            return [images];
                        }
                    })()
                  : [];
            return list
                .filter((u): u is string => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
                .map((u) => u.trim());
        };

        const payload = {
            make: String(make),
            model: String(model),
            year: yearRaw != null && String(yearRaw).trim() ? String(yearRaw) : undefined,
            sourceOrderId: order.id,
            sourcePartIds: selectedParts.map((p) => p.id),
            conditionPref:
                order.conditionPref === 'new' || order.conditionPref === 'used'
                    ? order.conditionPref
                    : null,
            shippingType:
                order.shippingType === 'separate' || order.shippingType === 'combined'
                    ? order.shippingType
                    : 'combined',
            destinationCountry: order.destinationCountry || 'SA',
            parts: selectedParts.map((p) => ({
                name: p.name,
                description: p.description || '',
                notes: p.notes || undefined,
                images: toHttpUrls(p.images),
                video: typeof p.video === 'string' && /^https?:\/\//i.test(p.video) ? p.video : null,
                shippingClass: isShippingClass(p.shippingClass) ? p.shippingClass : null,
            })),
        };

        // Apply into the store before navigation so Strict Mode remount cannot wipe sessionStorage-only prefill.
        writeCreateOrderPrefill(payload);
        useCreateOrderStore.getState().applyReorderPrefill(payload);
        onNavigate('create-order');
    };

    const toggleReorderPart = (partId: string) => {
        setSelectedReorderPartIds((prev) => {
            const next = new Set(prev);
            if (next.has(partId)) next.delete(partId);
            else next.add(partId);
            return next;
        });
    };

    const openCheckout = (accOffer?: typeof firstAcceptedOffer, opts?: { freshSession?: boolean }) => {
        // Hard stop: cancelled / closed orders must never enter checkout
        if (!isOrderStatusPayable(order.status)) {
            useNotificationStore.getState().addNotification({
                type: 'SYSTEM',
                titleAr: 'الطلب غير قابل للدفع',
                titleEn: 'Order not payable',
                messageAr: 'لا يمكن متابعة الدفع لأن حالة هذا الطلب لا تسمح بذلك (مثلاً ملغى أو مغلق).',
                messageEn: 'Checkout is blocked because this order status does not allow payment (e.g. cancelled or closed).',
                recipientRole: 'CUSTOMER',
            });
            return;
        }

        const checkout = useCheckoutStore.getState();

        const paidIds = collectPaidOfferIdsFromOrder(order);
        const acceptedForPay = getAcceptedOffersFromList(order.offers);
        const hasPartialPayment =
            paidIds.length > 0 && hasRemainingPaymentDue(order);
        const firstUnpaid =
            acceptedForPay.find((o) => !isOfferConsideredPaid(o, paidIds)) ??
            firstAcceptedOffer;

        const defaultStep = isMultiPartOrder
            ? hasPartialPayment
                ? 3
                : 0
            : hasPartialPayment
              ? 3
              : 1;

        checkout.initCheckoutForOrder(order.id, {
            defaultStep,
            freshSession: opts?.freshSession === true,
        });
        if (!opts?.freshSession) {
            checkout.hydrateShippingFromOrder(order);
        }

        if (paidIds.length > 0) {
            useCheckoutStore.setState((s) => ({
                paidOfferIds: [
                    ...new Set([...s.paidOfferIds.map(String), ...paidIds]),
                ],
            }));
            checkout.persistCheckoutSession();
        }

        if (hasPartialPayment && useCheckoutStore.getState().step < 3) {
            checkout.setStep(3);
        }

        const target = accOffer ?? firstUnpaid ?? firstAcceptedOffer;
        if (target) {
            setSelectedOfferAction({
                id: target.id,
                merchantName: target.merchantName,
                price: target.price,
                partName: order.part,
            });
        }

        void checkout.syncPaidOffersForOrder(
            acceptedForPay.map((o) => String(o.id)),
        );
        onNavigate('checkout');
    };

    const showContinuePayment = shouldShowContinuePaymentButton(order);
    const partsReadyForCheckout = areAllPartsReadyForCheckout(order);
    const continuePaymentLabel =
        order.status === 'PARTIALLY_PAID' || hasRemainingPaymentDue(order)
            ? language === 'ar'
                ? 'إكمال دفع باقي القطع'
                : 'Pay Remaining Parts'
            : language === 'ar'
              ? 'إكمال تفاصيل الدفع'
              : 'Continue Checkout';
    const selectAllOffersHint =
        t.dashboard.checkout?.common?.selectAllOffersBeforeContinue ||
        (language === 'ar'
            ? 'يجب قبول عرض لكل قطعة ما زال عليها عرض متاح قبل المتابعة'
            : 'Accept an offer for every part that still has an available offer before continuing');

    const handleAcceptOffer = async (offer: any) => {
        setAcceptLoadingOfferId(String(offer.id));

        try {
            const partId = offer.orderPartId || (order.parts && order.parts[0]?.id) || 'main';
            if (!offer.orderPartId && isMultiPartOrder) {
                console.warn('Accepting a general offer on a multi-part order is not supported.');
            }

            await useOrderStore.getState().acceptOffer(order.id, partId, offer.id);

            if (isMultiPartOrder) {
                // Keep offers drawer open so success feedback stays on offers context
                useNotificationStore.getState().addNotification({
                    type: 'SYSTEM',
                    titleAr: 'تم قبول العرض',
                    titleEn: 'Offer accepted',
                    messageAr: 'يمكنك قبول عروض باقي القطع ثم المتابعة للدفع.',
                    messageEn: 'You can accept offers for other parts, then continue to checkout.',
                    recipientRole: 'CUSTOMER',
                });
            } else {
                openCheckout(offer, { freshSession: true });
            }
        } catch (error) {
            console.error('Failed to accept offer:', error);
            useNotificationStore.getState().addNotification({
                type: 'SYSTEM',
                titleAr: 'فشل قبول العرض',
                titleEn: 'Failed to accept offer',
                messageAr: 'حدث خطأ أثناء معالجة طلبك.',
                messageEn: 'An error occurred while processing your request.',
                recipientRole: 'CUSTOMER',
            });
        } finally {
            setAcceptLoadingOfferId(null);
        }
    };

    const handleChat = async (offer: any) => {
        if (chatOpeningRef.current) return;
        if (isOrderChatClosedStatus(order.status) || String(offer?.fulfillmentStatus || '').toUpperCase() === 'CANCELLED') {
            useNotificationStore.getState().addNotification({
                type: 'SYSTEM',
                titleAr: 'المحادثة مغلقة',
                titleEn: 'Chat Closed',
                messageAr:
                    String(offer?.fulfillmentStatus || '').toUpperCase() === 'CANCELLED'
                        ? 'لا يمكن فتح المحادثة لأن هذه القطعة ملغاة.'
                        : 'لا يمكن فتح المحادثة لأن الطلب ملغى أو مكتمل أو في فترة الضمان.',
                messageEn:
                    String(offer?.fulfillmentStatus || '').toUpperCase() === 'CANCELLED'
                        ? 'Chat is unavailable because this part was cancelled.'
                        : 'Chat is unavailable because this order is cancelled, completed, or in the warranty period.',
                recipientRole: 'CUSTOMER'
            });
            return;
        }
        chatOpeningRef.current = true;
        setChatLoading(true);
        try {
            // Resolve the vendor/store ID from multiple potential fields
            const vendorId = offer.storeId || offer.vendorId || offer.store_id || offer.merchantId;
            
            if (!vendorId) {
                console.error('Chat Initiation Failed: Missing vendor ID', offer);
                throw new Error(language === 'ar' ? 'معرف التاجر مفقود' : 'Merchant ID is missing');
            }

            // Use the REAL backend API — creates/gets chat in order_chats table
            const orderPartId = offer.orderPartId || offer.order_part_id || null;
            const newChat = await fetchChat(String(order.id), String(vendorId), orderPartId ? String(orderPartId) : null);
            
            if (newChat && newChat.id) {
                onNavigate('chats', newChat.id); // Explicitly pass the chat ID
            } else {
                throw new Error('Chat was initialized but no ID was returned.');
            }
        } catch (e: any) {
            const apiMessage = e?.response?.data?.message;
            console.error('Failed to init chat:', e);
            
            useNotificationStore.getState().addNotification({
                type: 'SYSTEM',
                titleAr: 'فشل فتح المحادثة',
                titleEn: 'Failed to Open Chat',
                messageAr: apiMessage || (language === 'ar' ? 'حدث خطأ أثناء محاولة بدء المحادثة.' : 'An error occurred while trying to initialize the chat.'),
                messageEn: apiMessage || 'An error occurred while trying to initialize the chat.',
                recipientRole: 'CUSTOMER'
            });
        } finally {
            chatOpeningRef.current = false;
            setChatLoading(false);
        }
    };

    const handleSupportClick = async () => {
        setIsLoadingSupport(true);
        try {
            const subject = `${language === 'ar' ? 'طلب رقم' : 'Order'} #${order.id}`;

            // We simulate API call
            await new Promise(res => setTimeout(res, 500));
            onNavigate('support', { subject });
        } catch (e) {
            console.error('Failed to open support ticket dialog', e);
        } finally {
            setIsLoadingSupport(false);
        }
    };

    const submitRejectOffer = async () => {
        if (!offerToReject || !orderId) return;
        setIsRejecting(true);
        try {
            await useOrderStore.getState().rejectOffer(
                orderId,
                offerToReject.id,
                rejectReason,
                rejectReason === 'أسباب أخرى' ? customRejectReason : undefined
            );

            // Rejection successful
            addNotification({
                type: 'success',
                titleAr: 'تم رفض العرض',
                titleEn: 'Offer Rejected',
                messageAr: 'تم رفض العرض بنجاح',
                messageEn: 'The offer was successfully rejected'
            });

            setOfferToReject(null);
            setRejectReason('');
            setCustomRejectReason('');

            // If the drawer is open and there are no more offers, close it
            if (drawerPart) {
                const freshOffers = useOrderStore.getState().getOrder(String(orderId))?.offers || order.offers || [];
                const remainingOffers = freshOffers.filter((o: any) => String(o.orderPartId) === String(drawerPart.id) && String(o.id) !== String(offerToReject.id) && isVisibleMarketplaceOffer(o));
                if (remainingOffers.length === 0) {
                    setDrawerPart(null);
                }
            }
        } catch (error) {
            addNotification({
                type: 'error',
                titleAr: 'خطأ',
                titleEn: 'Error',
                messageAr: 'تعذر إرسال الرفض',
                messageEn: 'Could not submit rejection'
            });
        } finally {
            setIsRejecting(false);
        }
    };

    // Helper to calculate deadlines
    const getOfferDeadline = () => {
        const d = new Date(order.createdAt || order.date); // Fallback to date if createdAt missing
        d.setHours(d.getHours() + 24);
        return d.toISOString();
    };

    const isOrderExpired = () => {
        if (order.status === 'CANCELLED') return true;
        const nowMs = getServerNowMs();

        // 1. Awaiting Offers Expiry (Legacy/Single-Part)
        if (order.status === 'AWAITING_OFFERS') {
            const d = new Date(order.createdAt || order.date);
            d.setHours(d.getHours() + 24);
            return nowMs > d.getTime();
        }

        // 2. Awaiting Selection Expiry (2026/Multi-Part Reveal Logic)
        if (order.status === 'AWAITING_SELECTION') {
            if (order.selectionDeadlineAt) {
                return nowMs > new Date(order.selectionDeadlineAt).getTime();
            }
            // Fallback: 48h from creation (24h collecting + 24h selection)
            const d = new Date(order.createdAt || order.date);
            d.setHours(d.getHours() + 48);
            return nowMs > d.getTime();
        }

        return false;
    };

    const isExpired = isOrderExpired();

    const handleCancelOrder = async () => {
        if (!order?.id) return;
        const msg =
            (t.dashboard.orders as { cancelConfirm?: string }).cancelConfirm ||
            (language === 'ar' ? 'هل أنت متأكد من إلغاء هذا الطلب؟' : 'Are you sure you want to cancel this order?');
        if (window.confirm(msg)) {
            const ok = await cancelOrder(order.id);
            if (ok) {
                if (!isExpiryModalSeen(order.id, 'customer_cancelled')) {
                    setExpiredModalVariant('customer_cancelled');
                    setShowExpiredModal(true);
                }
            }
        }
    };

    const showCancelButton = canCancelOrder(order.id) && !isOrderPastDeadline(order);

    const getExpiryBannerCopy = () => {
        if (expiryScenario === 'customer_cancelled') {
            const modal = (t.dashboard.orders as any)?.customerCancelledModal;
            return {
                title: modal?.title || (language === 'ar' ? 'تم إلغاء الطلب' : 'Order Cancelled'),
                desc:
                    modal?.desc
                        ?.replace('#{orderNumber}', order.orderNumber || order.id)
                        ?.replace('({partName})', order.part ? `(${order.part})` : '')
                        ?.replace(' ( )', '') ||
                    (language === 'ar'
                        ? 'تم الغاء الطلب من قبلكم. يمكنك إعادة إرسال الطلب خلال أيام العمل من الاثنين إلى الخميس.'
                        : 'Your order was cancelled by you. You may resubmit during business days (Monday–Thursday).'),
            };
        }
        if (expiryScenario === 'selection_expired') {
            const modal = (t.dashboard.orders as any)?.selectionExpiredModal;
            return {
                title:
                    modal?.title ||
                    (language === 'ar' ? 'انتهت مهلة اختيار العرض' : 'Selection Period Expired'),
                desc:
                    modal?.desc
                        ?.replace('#{orderNumber}', order.orderNumber || order.id)
                        ?.replace('({partName})', order.part ? `(${order.part})` : '')
                        ?.replace(' ( )', '') ||
                    (language === 'ar'
                        ? 'انتهت المهلة المتاحة لاختيار عرض وتم إغلاق الطلب تلقائياً.'
                        : 'The deadline to select an offer has passed and the request was closed.'),
            };
        }
        return {
            title:
                language === 'ar' ? 'نعتذر منك لعدم توفر عروض حالياً' : 'We apologize for the lack of offers',
            desc:
                language === 'ar'
                    ? 'يمكنك اعادة أرسال الطلب خلال أيام العمل من الاثنين الى الخميس'
                    : 'You can resubmit the order during working days from Monday to Thursday',
        };
    };

    const expiryBannerCopy = getExpiryBannerCopy();

    const getPaymentDeadline = () => {
        if (order.paymentDeadlineAt) return order.paymentDeadlineAt;
        const baseDate = order.offerAcceptedAt || order.updatedAt;
        if (!baseDate) return '';
        const d = new Date(baseDate);
        d.setHours(d.getHours() + 24);
        return d.toISOString();
    };

    const getPreparationDeadline = () => {
        const paymentDates = order.payments?.map((p: any) => new Date(p.createdAt || p.paidAt).getTime()).filter(Boolean) || [];
        const paidAt = paymentDates.length > 0 ? new Date(Math.min(...paymentDates)).toISOString() : null;
        const baseDate = paidAt || order.updatedAt; // timestamp of switching to PREPARATION node
        if (!baseDate) return '';
        const d = new Date(baseDate);
        d.setHours(d.getHours() + 48);
        return d.toISOString();
    };

    const timelineStep = getOrderTimelineStepIndex(String(timelineStatus || order.status));
    const partStep = (fulfillmentSummary?.parts ?? []).reduce(
        (max, part) => Math.max(max, getOrderTimelineStepIndex(part.fulfillmentStatus)),
        0,
    );
    const reachedStep = Math.max(timelineStep, partStep);
    const showMatchingVideo = reachedStep >= 4;
    const showShippingVideo = reachedStep >= 5;
    const showReturnsVideo = isMultiPartOrder
        ? (fulfillmentSummary?.parts ?? []).some((part) => part.isReturnEligible === true)
        : firstAcceptedOffer?.isReturnEligible === true ||
          (firstAcceptedOffer?.isReturnEligible == null &&
              clientReturnEligible(
                  firstAcceptedOffer?.deliveredAt ?? order.deliveredAt ?? null,
                  Boolean(firstAcceptedOffer?.resolutionLocked),
                  Boolean(firstAcceptedOffer?.hasOpenCase),
              ));
    const orderJourneyVideos =
        showMatchingVideo || showShippingVideo || showReturnsVideo ? (
            <div className="flex flex-wrap items-start justify-center gap-4 sm:gap-6 mb-4 sm:mb-6">
                {showMatchingVideo ? <PlatformVideoHelp videoKey="matching" /> : null}
                {showShippingVideo ? <PlatformVideoHelp videoKey="shipping" /> : null}
                {showReturnsVideo ? <PlatformVideoHelp videoKey="returns" /> : null}
            </div>
        ) : null;

    const handleConfirmDelivery = async () => {
        setIsConfirmingDelivery(true);
        try {
            const success = await useOrderStore.getState().confirmOrderReceived(order.id, deliveryNote);
            if (success) {
                setShowConfirmDeliveryModal(false);
                setDeliveryNote('');
                addNotification({
                    type: 'success',
                    titleAr: 'تم استلام الطلب',
                    titleEn: 'Order Received',
                    messageAr: 'شكراً لك! تم تحديث حالة الطلب إلى "تم التوصيل". يمكنك الآن تقييم التاجر.',
                    messageEn: 'Thank you! Order status updated to "Delivered". You can now review the merchant.'
                });
            }
        } catch (error) {
            console.error('Delivery confirmation error:', error);
        } finally {
            setIsConfirmingDelivery(false);
        }
    };

    return (
        <div className="space-y-5 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 relative min-w-0 overflow-x-clip">

            <PolicyChangeBanner audience="CUSTOMER" />

            {/* Chat Initiation Loading Overlay */}
            {chatLoading && (
                <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
                    <div className="w-12 h-12 border-3 border-gold-500/30 border-t-gold-500 rounded-full animate-spin" />
                    <p className="text-white font-bold text-lg animate-pulse">
                        {language === 'ar' ? 'جاري فتح المحادثة...' : 'Opening chat...'}
                    </p>
                </div>
            )}

            {(() => {
                const reviewTarget = resolveReviewTarget(order, reviewOfferId);
                return (
                    <ReviewModal
                        isOpen={showReviewModal}
                        onClose={() => {
                            setShowReviewModal(false);
                            setReviewOfferId(undefined);
                        }}
                        orderId={order.id}
                        storeId={reviewTarget?.storeId}
                        merchantName={reviewTarget?.merchantName}
                        partName={reviewTarget?.partName}
                        offerId={reviewTarget?.offerId}
                        onSuccess={(review) => {
                            if (!orderId) return;
                            if (reviewTarget?.offerId) {
                                setReviewedOfferIds((prev) => new Set(prev).add(reviewTarget.offerId!));
                            }
                            useOrderStore.getState().patchOrderReview(orderId, {
                                id: review.id,
                                rating: review.rating,
                                comment: review.comment,
                                adminStatus: review.adminStatus,
                                createdAt: review.createdAt,
                                offerId: reviewTarget?.offerId ?? null,
                            });
                        }}
                    />
                );
            })()}

            <OrderExpiredModal
                isOpen={showExpiredModal}
                orderId={order.id}
                orderNumber={order.orderNumber}
                partName={order.part}
                variant={expiredModalVariant}
                onClose={handleCloseExpiredModal}
            />

            <PendingStoreReviewBanner order={order} onNavigate={onNavigate} className="mb-6" />

            {shouldShowReturnDisputeBanner(order.status, openResolutionCase?.type) && (
                <ReturnDisputePhaseBanner
                    className="mb-6"
                    status={order.status}
                    caseType={openResolutionCase?.type}
                    caseReference={openResolutionCase?.caseReference}
                    partName={openResolutionCase?.partName}
                    role="customer"
                />
            )}

            {isMultiPartOrder && (fulfillmentSummary?.parts?.length ?? 0) > 1 && (
                <motion.div
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-6"
                >
                    <GlassCard className="p-4 border-amber-500/20 bg-amber-500/[0.04] flex flex-col sm:flex-row sm:items-center gap-3">
                        <MultiItemCompletionBadge
                            completedCount={
                                fulfillmentSummary?.parts?.filter((p) => p.fulfillmentStatus === 'COMPLETED').length ?? 0
                            }
                            totalCount={fulfillmentSummary?.parts?.length ?? order.parts?.length ?? 0}
                        />
                        <p className="text-sm text-white/60 leading-relaxed">
                            {language === 'ar'
                                ? 'كل قطعة لها نافذة إرجاع/نزاع مستقلة لمدة 24 ساعة بعد التسليم.'
                                : 'Each part has its own independent 24-hour return/dispute window after delivery.'}
                        </p>
                    </GlassCard>
                </motion.div>
            )}

            {/* Premium Warranty Protection Hub (2026) — single-item only; multi uses per-part cards */}
            {!isMultiPartOrder &&
                order.warranty_end_at &&
                (order.status === 'WARRANTY_ACTIVE' ||
                    order.status === 'COMPLETED') && (
                <motion.div 
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-8"
                >
                    <WarrantyProtectionCard 
                        order={order} 
                        onClaim={(offerId) => {
                            const resolved = resolveWarrantyClaimFromOffer(
                                order,
                                String(offerId || ''),
                                isMultiPartOrder,
                            );
                            if (!resolved) return;
                            setResolutionPart(resolved);
                            setReturnInitialReason('warranty_claim');
                            setShowReturnModal(true);
                        }} 
                    />
                </motion.div>
            )}

            {/* Lightbox Viewer */}
            <AnimatePresence>
                {lightboxImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setLightboxImage(null)}
                        className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
                    >
                        <CloseIconButton
                            onClick={() => setLightboxImage(null)}
                            className="absolute top-6 right-6"
                            size="lg"
                            aria-label="Close"
                        />
                        <motion.img
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            src={lightboxImage}
                            alt="Preview"
                            className="max-w-full max-h-[90vh] object-contain rounded-xl border border-white/10 shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Lightbox Viewer */}
            <AnimatePresence>
                {lightboxImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setLightboxImage(null)}
                        className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
                    >
                        <CloseIconButton
                            onClick={() => setLightboxImage(null)}
                            className="absolute top-6 right-6"
                            size="lg"
                            aria-label="Close"
                        />
                        <motion.img
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            src={lightboxImage}
                            alt="Preview"
                            className="max-w-full max-h-[90vh] object-contain rounded-xl border border-white/10 shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* 1. Header & Timeline Section (Full Width) */}
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-2 min-w-0">
                    <button
                        onClick={onBack}
                        className="flex items-center gap-2 text-white/50 hover:text-white transition-colors group min-h-[44px]"
                    >
                        <BackIcon size={18} className="group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" />
                        <span className="text-sm font-medium">{t.dashboard.orders.backToList}</span>
                    </button>

                    {['AWAITING_OFFERS', 'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'AWAITING_PAYMENT', 'PARTIALLY_PAID', 'PREPARATION', 'DELAYED_PREPARATION', 'NON_MATCHING', 'CORRECTION_PERIOD'].includes(order.status) &&
                        !expiryScenario &&
                        !(order.status === 'AWAITING_SELECTION' && visibleOffers.length === 0) &&
                        !orderHasPartPreparationTimer(order) && (
                        <OrderStatusCountdown order={order} variant="card" className="max-w-full sm:max-w-md w-full sm:w-auto min-w-0" />
                    )}
                    {!isMultiPartOrder &&
                        ['DELIVERED', 'PARTIALLY_DELIVERED', 'DELIVERED_TO_CUSTOMER'].includes(order.status) && (
                        <OrderStatusCountdown order={order} variant="card" className="max-w-full sm:max-w-md w-full sm:w-auto min-w-0" />
                    )}
                </div>

                <MerchantHandoverPendingBanner
                    order={order}
                    role="customer"
                    isAr={language === 'ar'}
                    className="mb-4"
                />

                {String(order.status).toUpperCase() === 'REFUNDED' && (
                    <div className="mb-4 rounded-2xl border border-indigo-500/40 bg-indigo-500/10 px-5 py-4 flex items-start gap-3">
                        <RefreshCcw className="text-indigo-300 shrink-0 mt-0.5" size={20} />
                        <div>
                            <p className="text-sm font-black text-indigo-200 uppercase tracking-wider">
                                {language === 'ar' ? 'تم استرداد أموال هذا الطلب' : 'This order has been refunded'}
                            </p>
                            <p className="text-xs text-white/50 font-bold mt-1 leading-relaxed">
                                {language === 'ar'
                                    ? 'تم إرجاع المبلغ المستحق للعميل وفق قرار الحكم (صافي بعد رسوم المنصة إن وُجدت). الفواتير والبوليصة تعكس حالة الاسترداد.'
                                    : 'The eligible amount was returned to the customer per the verdict (net after platform fees when applicable). Invoices and waybills reflect the refunded state.'}
                            </p>
                        </div>
                    </div>
                )}

                <GlassCard className="p-0 overflow-hidden bg-[#1A1814] border-white/5">
                    <div className="p-4 sm:p-6 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-1">
                                <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug break-words">
                                    {(order.parts && order.parts.length > 1)
                                        ? (language === 'ar' ? `طلبية متعددة (${order.parts.length} قطع)` : `Multi-Part Order (${order.parts.length} items)`)
                                        : order.part}
                                </h1>
                                <Badge status={displayStatus as StatusType} />
                                {order.warranty_end_at && (
                                    <WarrantyProtectionCard 
                                        order={order} 
                                        variant="compact"
                                        onClaim={(offerId) => {
                                            const resolved = resolveWarrantyClaimFromOffer(
                                                order,
                                                String(offerId || ''),
                                                isMultiPartOrder,
                                            );
                                            if (!resolved) return;
                                            setReturnInitialReason('warranty_claim');
                                            setResolutionPart(resolved);
                                            setShowReturnModal(true);
                                        }} 
                                    />
                                )}
                                {shipment && !['CANCELLED', 'AWAITING_OFFERS', 'AWAITING_PAYMENT'].includes(order.status) && (
                                    <Badge status={shipment.status as StatusType} className="animate-in fade-in zoom-in duration-500" />
                                )}
                            </div>
                            <div className="text-white/60 text-sm flex flex-wrap items-center gap-x-2 gap-y-1 break-all">
                                <span>{(t.dashboard.orders as any).orderId} {formatOrderDisplayId(order)}</span>
                                <span className="text-white/30">•</span>
                                <span>{order.car}</span>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">

                            {showCancelButton && (
                                <button
                                    type="button"
                                    onClick={handleCancelOrder}
                                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25 hover:text-red-200 transition-colors text-sm font-bold shrink-0"
                                >
                                    <XCircle size={18} />
                                    {language === 'ar' ? 'إلغاء الطلب' : 'Cancel Order'}
                                </button>
                            )}

                            {/* Simulation buttons removed for production/customer view */}

                            {/* Continue Checkout / partial payment */}
                            {showContinuePayment && (
                                <div className="hidden md:flex flex-col items-end gap-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!partsReadyForCheckout) return;
                                            openCheckout();
                                        }}
                                        disabled={!partsReadyForCheckout}
                                        title={!partsReadyForCheckout ? selectAllOffersHint : undefined}
                                        className={`flex items-center gap-2 px-6 py-2 rounded-lg transition-all font-bold text-sm ${
                                            partsReadyForCheckout
                                                ? 'bg-gradient-to-r from-gold-500 to-gold-600 hover:from-gold-400 hover:to-gold-500 text-black shadow-[0_0_15px_rgba(212,175,55,0.3)] hover:shadow-[0_0_20px_rgba(212,175,55,0.5)]'
                                                : 'bg-white/10 text-white/40 cursor-not-allowed opacity-60'
                                        }`}
                                    >
                                        <CheckCircle2 size={16} />
                                        {continuePaymentLabel}
                                    </button>
                                    {!partsReadyForCheckout && (
                                        <span className="text-[10px] text-amber-400/90 max-w-[220px] text-end leading-snug">
                                            {selectAllOffersHint}
                                        </span>
                                    )}
                                </div>
                            )}

                            {canConfirmFullReceipt && (
                                <button
                                    onClick={() => setShowConfirmDeliveryModal(true)}
                                    className="flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-6 py-2 bg-gradient-to-r from-gold-500 to-gold-600 hover:from-gold-400 hover:to-gold-500 text-black rounded-lg transition-all shadow-[0_0_15px_rgba(212,175,55,0.3)] font-black text-sm"
                                >
                                    <Truck size={16} />
                                    {language === 'ar' ? 'تأكيد الاستلام' : 'Confirm Receipt'}
                                </button>
                            )}

                            {/* Warranty Badge Removed (Replaced by Hub above or Compact Badge in header) */}

                            {/* Review: write CTA or submitted badge — gated by return window */}
                            {!isMultiPartOrder && (() => {
                                const existingReview = getOrderReview(order);
                                if (existingReview) {
                                    return (
                                        <div className="flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                                            <div className="flex gap-0.5">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <Star
                                                        key={star}
                                                        size={14}
                                                        className={star <= (existingReview.rating ?? 0) ? 'text-gold-500' : 'text-white/15'}
                                                        fill={star <= (existingReview.rating ?? 0) ? 'currentColor' : 'none'}
                                                    />
                                                ))}
                                            </div>
                                            <span className="text-emerald-400 font-bold text-sm">
                                                {language === 'ar'
                                                    ? (existingReview.adminStatus === 'PUBLISHED' ? 'تم نشر تقييمك' : 'تم إرسال تقييمك')
                                                    : (existingReview.adminStatus === 'PUBLISHED' ? 'Review published' : 'Review submitted')}
                                            </span>
                                        </div>
                                    );
                                }
                                if (getReviewableOffers(order).length === 0) return null;
                                return (
                                    <button
                                        onClick={() => setShowReviewModal(true)}
                                        className="flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-4 py-2 bg-gold-500/10 hover:bg-gold-500 text-gold-400 hover:text-white border border-gold-500/30 rounded-lg transition-all font-bold text-sm"
                                    >
                                        <Star size={16} />
                                        {t.dashboard.reviews.writeTitle}
                                    </button>
                                );
                            })()}

                            {/* Return / Dispute — single-item orders only (multi-part uses PartReturnWindowCard) */}
                            {!isMultiPartOrder && isDeliveredLike && (
                                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full sm:w-auto">
                                    <button
                                        onClick={() => {
                                            setResolutionPart(null);
                                            setReturnInitialReason(undefined);
                                            setShowReturnModal(true);
                                        }}
                                        className="flex items-center justify-center gap-2 px-5 py-3 bg-cyan-500/15 hover:bg-cyan-500 text-cyan-300 hover:text-white border border-cyan-400/50 rounded-xl transition-all font-bold text-sm shadow-[0_0_18px_rgba(34,211,238,0.35)] w-full sm:w-auto"
                                    >
                                        <RefreshCcw size={18} />
                                        {t.dashboard.resolution.newReturn}
                                    </button>
                                    <button
                                        onClick={() => {
                                            setResolutionPart(null);
                                            setShowDisputeModal(true);
                                        }}
                                        className="flex items-center justify-center gap-2 px-5 py-3 bg-red-500/15 hover:bg-red-600 text-red-300 hover:text-white border border-red-400/50 rounded-xl transition-all font-bold text-sm shadow-[0_0_18px_rgba(239,68,68,0.4)] w-full sm:w-auto"
                                    >
                                        <AlertTriangle size={18} />
                                        {t.dashboard.resolution.newDispute}
                                    </button>
                                </div>
                            )}

                            {/* Dynamic Phase Timer (COLLECTING_OFFERS / AWAITING_SELECTION with offers) */}
                            {((order.status === 'COLLECTING_OFFERS') ||
                                (order.status === 'AWAITING_SELECTION' && visibleOffers.length > 0)) &&
                                !expiryScenario && (
                                <div className="text-end hidden md:block border-s border-white/10 ps-4 ms-2">
                                    <div className="text-xs text-gold-500/60 font-bold uppercase tracking-widest mb-1">
                                        {order.status === 'COLLECTING_OFFERS' 
                                            ? (language === 'ar' ? 'كشف العروض خلال' : 'Revealing In')
                                            : (language === 'ar' ? 'انتهاء مهلة الاختيار' : 'Selection Ends')}
                                    </div>
                                    <CountdownTimer 
                                        targetDate={order.status === 'COLLECTING_OFFERS' ? order.revealOffersAt : order.selectionDeadlineAt} 
                                        compact 
                                    />
                                </div>
                            )}

                            <div className="text-end hidden md:block border-s border-white/10 ps-4 ms-2">
                                <div className="text-xs text-white/40 mb-1">{(t.dashboard.orders as any).requestDate}</div>
                                <div className="flex items-center gap-2 text-white/80 font-mono text-sm">
                                    <Calendar size={14} />
                                    {order.date}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Extended Tracking View Trigger */}
                    {!['AWAITING_OFFERS', 'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'AWAITING_PAYMENT', 'CANCELLED'].includes(order.status) ? (
                        <div className="p-4 sm:p-6">
                            {shouldShowVerificationBanner(order.status) && (
                                <VerificationPhaseBanner className="mb-4 sm:mb-6" status={order.status} />
                            )}
                            {orderJourneyVideos}
                            <div className="flex justify-between items-center mb-4 sm:mb-6 min-w-0 overflow-hidden">
                                <StatusTimeline
                                    currentStatus={(timelineStatus || order.status) as any}
                                    fulfillmentSummary={fulfillmentSummary}
                                    shipmentDeliverySummary={shipmentDeliverySummary}
                                />
                            </div>

                            <AnimatePresence>
                                {showTracking && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden border-t border-white/5 pt-6 mt-6"
                                    >
                                        {shipment ? (
                                            <div className="space-y-6">
                                                {/* Meta Info */}
                                                <div className="flex flex-wrap gap-4 items-center justify-between bg-white/5 p-4 rounded-xl border border-white/10 min-w-0">
                                                    <div className="min-w-0">
                                                        <p className="text-sm text-white/50">{language === 'ar' ? 'رقم التتبع' : 'Tracking Num'}</p>
                                                        <p className="font-mono font-bold text-lg text-gold-400 break-all">{shipment.trackingNumber || 'PENDING'}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm text-white/50">{language === 'ar' ? 'الشركة الناقلة' : 'Carrier'}</p>
                                                        <p className="font-bold text-white flex items-center gap-2">
                                                            <Truck size={16} />
                                                            {shipment.carrier || (language === 'ar' ? 'تشليح السريعة' : 'Tashleh Express')}
                                                        </p>
                                                    </div>
                                                    {shipment.trackingLink && (
                                                        <a 
                                                            href={shipment.trackingLink} 
                                                            target="_blank" 
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-2 px-4 py-2 bg-gold-500 text-black rounded-lg font-bold text-sm hover:bg-gold-400 transition-all shadow-[0_0_10px_rgba(212,175,55,0.3)] animate-in zoom-in duration-300"
                                                        >
                                                            <ExternalLink size={16} />
                                                            {language === 'ar' ? 'تتبع الشحنة مباشرة' : 'Track Directly'}
                                                        </a>
                                                    )}
                                                </div>

                                                {/* 14-Step Tracker */}
                                                <ShipmentTracker status={shipment.status} />
                                            </div>
                                        ) : (
                                            <div className="text-center py-8">
                                                <Truck size={48} className="mx-auto text-white/10 mb-4" />
                                                <p className="text-white/50 mb-2">{language === 'ar' ? 'جاري تجهيز بيانات الشحن...' : 'Preparing shipping details...'}</p>
                                                <p className="text-sm text-gold-400">{language === 'ar' ? 'سيتم تحديث التتبع قريباً' : 'Tracking will be updated soon'}</p>
                                            </div>
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <div className="flex justify-center mt-2">
                                <button
                                    onClick={() => setShowTracking(!showTracking)}
                                    className="flex items-center gap-2 text-gold-400 font-bold hover:text-gold-300 transition-colors text-sm"
                                >
                                    <MapPin size={16} />
                                    {showTracking ? (t.dashboard.orders as any).hideTracking : (t.dashboard.orders as any).viewTracking}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="p-4 sm:p-6 min-w-0 overflow-hidden">
                        {orderJourneyVideos}
                        <StatusTimeline
                            currentStatus={(timelineStatus || order.status) as any}
                            fulfillmentSummary={fulfillmentSummary}
                            shipmentDeliverySummary={shipmentDeliverySummary}
                        />
                        </div>
                    )}
                </GlassCard>
            </div>

            {/* 2. Main Grid: Actions/Offers (Left) vs Summary (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-8 min-w-0">

                {/* Main Content Area (Offers, Tracking, etc) - Spans 2 cols */}
                <div className="lg:col-span-2 space-y-6 min-w-0">
                    {customerPaymentCases.map((c) => {
                        const partName =
                            order.parts?.find((p: any) => String(p.id) === String(c.orderPartId))?.name ||
                            (c.orderPartId ? c.partName : undefined);
                        return (
                            <div key={`${c.type}-${c.id}`} className="space-y-2">
                                {customerPaymentCases.length > 1 && partName && (
                                    <p className="text-xs font-black text-gold-500/80 px-1">
                                        {language === 'ar' ? `القطعة: ${partName}` : `Part: ${partName}`}
                                    </p>
                                )}
                                {isCustomerShippingDueCase(c) && (
                                    <ShippingPaymentCard
                                        caseRecord={c}
                                        role="CUSTOMER"
                                        onSuccess={() => fetchCases('customer')}
                                    />
                                )}
                                {isCustomerAdjudicationFeeCase(c) && (
                                    <AdjudicationFeePaymentCard
                                        caseRecord={c}
                                        role="CUSTOMER"
                                        onSuccess={() => fetchCases('customer')}
                                    />
                                )}
                            </div>
                        );
                    })}

                    {/* Tab Navigation */}
                    <div className="flex gap-2 sm:gap-4 border-b border-white/10 pb-2 overflow-x-auto hide-scrollbar min-w-0">
                        <button
                            onClick={() => setActiveTab('overview')}
                            className={`min-h-[44px] px-4 py-2 text-sm font-bold uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap ${
                                activeTab === 'overview' ? 'bg-gold-500 text-black' : 'text-white/50 hover:bg-white/5 hover:text-white'
                            }`}
                        >
                            {language === 'ar' ? 'نظرة عامة' : 'Overview'}
                        </button>
                        <button
                            onClick={() => setActiveTab('invoices')}
                            className={`min-h-[44px] px-4 py-2 text-sm font-bold uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
                                activeTab === 'invoices' ? 'bg-gold-500 text-black' : 'text-white/50 hover:bg-white/5 hover:text-white'
                            }`}
                        >
                            <FileText size={16} />
                            {language === 'ar' ? 'الفواتير' : 'Invoices'}
                        </button>
                        {shouldShowWaybillTab(order as any) && (
                            <button
                                onClick={() => setActiveTab('waybills')}
                                className={`min-h-[44px] px-4 py-2 text-sm font-bold uppercase tracking-wider rounded-lg transition-colors whitespace-nowrap flex items-center gap-2 ${
                                    activeTab === 'waybills' ? 'bg-gold-500 text-black' : 'text-white/50 hover:bg-white/5 hover:text-white'
                                }`}
                            >
                                <Truck size={16} />
                                {language === 'ar' ? 'البوليصة' : 'Waybills'}
                            </button>
                        )}
                    </div>

                    {/* Panels */}
                    <div className={activeTab === 'invoices' ? 'block' : 'hidden'}>
                        <OrderInvoicesPanel 
                            orderId={order.id} 
                            role="CUSTOMER" 
                            initialData={order.invoices}
                            highlightOfferId={deepLink.offerId}
                        />
                    </div>
                    <div className={activeTab === 'waybills' ? 'block' : 'hidden'}>
                        {shouldShowWaybillTab(order as any) && (
                            <OrderWaybillsPanel 
                                orderId={order.id} 
                                orderStatus={order.status} 
                                role="CUSTOMER" 
                                initialData={order.shippingWaybills}
                                requestType={order.requestType}
                                orderNumber={order.orderNumber}
                                offers={order.offers}
                                shipmentBatches={order.shipmentBatches}
                            />
                        )}
                    </div>

                    {/* OVERVIEW CONTENT */}
                    <div className={activeTab === 'overview' ? 'space-y-6' : 'hidden'}>

                    <PartialShippingProgressCard
                        order={order}
                        isAr={language === 'ar'}
                    />

                    <PartialDeliveryProgressCard
                        shipments={order.shipments}
                        shipmentBatches={order.shipmentBatches}
                        orderStatus={order.status}
                        isAr={language === 'ar'}
                    />

                    {order.shipmentBatches?.length > 0 && (
                        <div className="space-y-3">
                            <h4 className="text-sm font-bold text-white/60 uppercase tracking-wider px-1">
                                {language === 'ar' ? 'دفعات الشحن' : 'Shipment batches'}
                            </h4>
                            {order.shipmentBatches.map((batch: any) => (
                                <ShipmentBatchCard
                                    key={batch.shipmentId}
                                    batch={batch}
                                    orderNumber={order.orderNumber}
                                    isAr={language === 'ar'}
                                />
                            ))}
                        </div>
                    )}

                    {/* STATE: COLLECTING OFFERS (2026 Reveal Buffer) */}
                    {order.status === 'COLLECTING_OFFERS' && (
                        <GlassCard className="flex flex-col items-center justify-center text-center py-16 border-dashed border-gold-500/20 bg-gold-500/5">
                            <div className="w-20 h-20 bg-[#1A1814] rounded-full flex items-center justify-center mb-6 relative">
                                <div className="absolute inset-0 bg-gold-500 rounded-full opacity-20 animate-pulse" />
                                <Lock size={32} className="text-gold-400 relative z-10" />
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">
                                {language === 'ar' ? 'جاري جمع عروض التجار' : 'Collecting Merchant Offers'}
                            </h3>
                            <p className="text-white/50 max-w-md mx-auto mb-4">
                                {language === 'ar' 
                                    ? 'يتم حالياً جمع أفضل العروض من التجار الموثوقين. سيتم الكشف عنها جميعاً فور انتهاء المهلة لضمان الشفافية والعدالة.'
                                    : 'We are collecting the best offers from trusted merchants. They will all be revealed once the deadline expires to ensure transparency and fairness.'}
                            </p>
                            {order.revealOffersAt && (
                                <div className="flex items-center gap-2 px-6 py-3 bg-white/5 rounded-2xl border border-white/10">
                                    <Clock size={16} className="text-gold-400" />
                                    <span className="text-sm text-white font-mono">
                                        {language === 'ar' ? 'الوقت المتبقي للكشف:' : 'Reveal In:'}
                                    </span>
                                    <CountdownTimer targetDate={order.revealOffersAt} compact hideExpiredText />
                                </div>
                            )}
                        </GlassCard>
                    )}

                    {/* STATE: AWAITING OFFERS - Only show if NO offers yet */}
                    {order.status === 'AWAITING_OFFERS' && !isExpired && visibleOffers.length === 0 && (
                        <GlassCard className="flex flex-col items-center justify-center text-center py-16 border-dashed border-white/10 bg-white/5">
                            <div className="w-20 h-20 bg-[#1A1814] rounded-full flex items-center justify-center mb-6 relative">
                                <div className="absolute inset-0 bg-gold-500 rounded-full opacity-20 animate-ping" />
                                <Search size={32} className="text-gold-400 relative z-10" />
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">{(t.dashboard.orders as any).searching}</h3>
                            <p className="text-white/50 max-w-md mx-auto mb-8">
                                {(t.dashboard.orders as any).searchingDesc}
                            </p>
                        </GlassCard>
                    )}

                    {/* STATE: EXPIRED — no offers or selection deadline passed */}
                    {expiryScenario && (
                        <GlassCard className="flex flex-col items-center justify-center text-center py-16 border-dashed border-red-500/20 bg-red-500/5">
                            <div className="w-20 h-20 bg-red-950/20 rounded-full flex items-center justify-center mb-6 relative border border-red-500/10">
                                <div className="absolute inset-0 bg-red-500 rounded-full opacity-10 animate-pulse" />
                                <AlertTriangle size={32} className="text-red-400 relative z-10" />
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">
                                {expiryBannerCopy.title}
                            </h3>
                            <p className="text-white/60 max-w-md mx-auto mb-4 text-sm">
                                {expiryBannerCopy.desc}
                            </p>
                            {!isMultiPartOrder && expiryScenario === 'no_offers' && (
                                <div className="flex flex-col items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={isRenewing}
                                        title={(t.dashboard.orders as any).renewOrderHint}
                                        onClick={async () => {
                                            setIsRenewing(true);
                                            try {
                                                const ok = await useOrderStore.getState().renewOrder(order.id);
                                                if (ok) {
                                                    await useOrderStore.getState().fetchOrder(order.id);
                                                    addNotification({
                                                        titleAr: (t.dashboard.orders as any).renewOrderSuccess,
                                                        titleEn: (t.dashboard.orders as any).renewOrderSuccess,
                                                        messageAr: (t.dashboard.orders as any).renewOrderHint,
                                                        messageEn: (t.dashboard.orders as any).renewOrderHint,
                                                        type: 'SYSTEM',
                                                    });
                                                } else {
                                                    addNotification({
                                                        titleAr: (t.dashboard.orders as any).renewOrderError,
                                                        titleEn: (t.dashboard.orders as any).renewOrderError,
                                                        messageAr: '',
                                                        messageEn: '',
                                                        type: 'SYSTEM',
                                                    });
                                                }
                                            } finally {
                                                setIsRenewing(false);
                                            }
                                        }}
                                        className="inline-flex items-center gap-2 px-6 py-2.5 bg-gold-500 hover:bg-gold-400 disabled:opacity-50 text-black rounded-xl font-bold text-sm transition-all"
                                    >
                                        {isRenewing ? (
                                            <Loader2 size={16} className="animate-spin" />
                                        ) : (
                                            <RefreshCcw size={16} />
                                        )}
                                        {(t.dashboard.orders as any).renewOrder}
                                    </button>
                                    <p className="text-white/40 text-xs max-w-sm">
                                        {(t.dashboard.orders as any).renewOrderHint}
                                    </p>
                                </div>
                            )}
                        </GlassCard>
                    )}



                    {/* Requested Parts List + View Offers Button */}
                    {(order.parts && order.parts.length > 0) && (
                        <div className="space-y-6">
                            <h3 className="text-white font-bold flex items-center gap-2">
                                <span className="w-1.5 h-6 bg-gold-500 rounded-full" />
                                {language === 'ar' ? 'القطع المطلوبة والعروض' : 'Requested Parts & Offers'}
                            </h3>

                            <div className="space-y-4">
                                {order.parts.map((p, idx) => {
                                    const partOffers = order.offers
                                        .filter((o: any) => (o.orderPartId === p.id || (!o.orderPartId && order.parts.length === 1)) && isVisibleMarketplaceOffer(o))
                                        .slice(0, 10); // Hard cap: max 10

                                    const rejectedOffersForPart = (order.offers || []).filter(
                                        (o: any) =>
                                            (o.orderPartId === p.id || (!o.orderPartId && order.parts.length === 1)) &&
                                            isRejectedOfferStatus(o.status),
                                    );
                                    const wasRejectedByCustomer = rejectedOffersForPart.length > 0;
                                    const noOffersMessage = wasRejectedByCustomer
                                        ? (
                                            ((t.dashboard.orders as any)?.partNoOffers?.rejectedByYou as string | undefined) ||
                                            (language === 'ar'
                                                ? 'تم إلغاء الطلب من قبلكم على الطلب رقم (#{orderNumber}) لقطعة ({partName}). يمكنك إعادة إرسال الطلب خلال أيام العمل من الاثنين إلى الخميس.'
                                                : 'Your order (#{orderNumber}) for part ({partName}) was cancelled by you. You may resubmit during business days (Monday–Thursday).')
                                          )
                                            .replace('#{orderNumber}', order.orderNumber || order.id)
                                            .replace('{partName}', p.name || '')
                                        : ((t.dashboard.orders as any)?.partNoOffers?.message ||
                                            (language === 'ar'
                                                ? 'نعتذر منك لعدم توفر عروض يرجى اعاده الطلب مره أخرى'
                                                : 'We apologize — no offers were available. Please submit a new request.'));

                                    const hasOffers = partOffers.length > 0;
                                    const partHasAcceptedOffer = partOffers.some((o: any) =>
                                        isAcceptedOfferStatus(o.status),
                                    );
                                    const acceptedPartOffer = partOffers.find((o: any) =>
                                        isAcceptedOfferStatus(o.status),
                                    );
                                    const fulfillmentStatus = String(acceptedPartOffer?.fulfillmentStatus || '').toUpperCase();
                                    const leftShippingCart =
                                        Boolean(acceptedPartOffer?.shippedFromCart) ||
                                        ['SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'RETURNED'].includes(fulfillmentStatus);
                                    const showPaidShippingCartBanner =
                                        order.requestType === 'multiple' &&
                                        !!acceptedPartOffer &&
                                        order.status !== 'CANCELLED' &&
                                        !leftShippingCart &&
                                        isOfferConsideredPaid(acceptedPartOffer, paidOfferIdsForBanner);
                                    const partImgSrc = resolvePartPrimaryImage(p, order.partImages);
                                    const thumbImages = parseImageList(p.images).length
                                        ? parseImageList(p.images)
                                        : parseImageList(order.partImages);

                                    return (
                                        <GlassCard key={p.id || idx} className="p-0 overflow-hidden border-white/5 bg-[#1A1814] min-w-0">
                                            {/* Part Row */}
                                            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4 min-w-0">
                                                {/* Part Info */}
                                                <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                                                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white/5 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                                        {partImgSrc ? (
                                                            <img src={partImgSrc} alt={p.name} className="w-full h-full object-cover" loading="lazy" />
                                                        ) : (
                                                            <Package size={24} className="text-white/20" />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="font-bold text-white text-base sm:text-lg truncate">{p.name}</h4>
                                                        {p.description && <p className="text-white/60 text-sm line-clamp-1">{p.description}</p>}
                                                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                            <span className="text-[10px] font-mono text-gold-500/50 uppercase tracking-wider">
                                                                {language === 'ar' ? `قطعة ${idx + 1}` : `Part ${idx + 1}`}
                                                            </span>
                                                            {p.shippingClass && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-gold-500/30 bg-gold-500/10 text-gold-300 text-[10px] font-bold">
                                                                    <Truck size={10} className="shrink-0" />
                                                                    <span className="text-white/40 font-bold me-0.5">
                                                                        {language === 'ar' ? 'نوع الشحن:' : 'Ship:'}
                                                                    </span>
                                                                    {shippingClassShortLabel(p.shippingClass, language === 'ar')}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Actions */}
                                                <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full sm:w-auto min-w-0">
                                                    {/* Offer Count Badge */}
                                                    <div className="flex flex-col items-center shrink-0">
                                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg mb-1 ${hasOffers ? 'bg-gold-500/20 text-gold-400 border border-gold-500/30' : 'bg-white/5 text-white/20 border border-white/5'}`}>
                                                            {partOffers.length}
                                                        </div>
                                                        <span className="text-[10px] text-white/40 uppercase tracking-tighter">
                                                            {language === 'ar' ? 'عرض' : partOffers.length === 1 ? 'Offer' : 'Offers'}
                                                        </span>
                                                        {partHasAcceptedOffer && (
                                                            <span className={`text-[9px] font-bold mt-1 flex items-center gap-0.5 ${
                                                                fulfillmentStatus === 'CANCELLED'
                                                                    ? 'text-red-400'
                                                                    : 'text-green-400'
                                                            }`}>
                                                                <CheckCircle2 size={10} />
                                                                {fulfillmentStatus === 'CANCELLED'
                                                                    ? (language === 'ar' ? 'ملغى' : 'Cancelled')
                                                                    : (language === 'ar' ? 'مقبول' : 'Accepted')}
                                                            </span>
                                                        )}
                                                        {acceptedPartOffer?.fulfillmentStatus && !['AWAITING_OFFERS', 'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'AWAITING_PAYMENT'].includes(order.status) && (
                                                            <span className="text-[9px] text-gold-400/90 font-bold mt-1 block text-center">
                                                                {merchantOfferNeedsCorrection(
                                                                    acceptedPartOffer.fulfillmentStatus,
                                                                    getVerificationDocForOffer(
                                                                        order.verificationDocuments,
                                                                        acceptedPartOffer.id,
                                                                    ),
                                                                    order.status,
                                                                )
                                                                    ? (language === 'ar'
                                                                        ? 'رفض مطابقة — تصحيح'
                                                                        : 'Non-matching — correction')
                                                                    : getFulfillmentLabel(acceptedPartOffer.fulfillmentStatus, language === 'ar')}
                                                            </span>
                                                        )}
                                                        {acceptedPartOffer &&
                                                            order.requestType === 'multiple' &&
                                                            fulfillmentStatus !== 'CANCELLED' && (
                                                            <div className="mt-1.5">
                                                                <CartShipmentBadge
                                                                    offer={acceptedPartOffer}
                                                                    order={order}
                                                                    allOffers={order.offers || []}
                                                                    inAssemblyCart={!acceptedPartOffer.shippedFromCart}
                                                                    isAr={language === 'ar'}
                                                                />
                                                            </div>
                                                        )}
                                                        {acceptedPartOffer && order.requestType === 'multiple' && (
                                                            <PartShipmentStatus
                                                                className="mt-1.5"
                                                                shipments={order.shipments as any}
                                                                orderPartId={acceptedPartOffer.orderPartId || p.id}
                                                                cartShipmentId={acceptedPartOffer.cartShipmentId}
                                                                fulfillmentStatus={acceptedPartOffer.fulfillmentStatus}
                                                                isAr={language === 'ar'}
                                                            />
                                                        )}
                                                    </div>

                                                    {/* Image preview circles */}
                                                    {thumbImages.length > 0 && (
                                                        <div className="flex -space-x-3 rtl:space-x-reverse overflow-hidden shrink-0">
                                                            {thumbImages.slice(0, 3).map((img: string, i: number) => {
                                                                const src = resolveMediaSrc(img);
                                                                if (!src) return null;
                                                                return (
                                                                    <button key={`${p.id}-img-${i}`} onClick={() => setLightboxImage(src)}
                                                                        className="w-10 h-10 rounded-full border-2 border-[#1A1814] overflow-hidden hover:scale-110 transition-transform">
                                                                        <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    )}

                                                    {/* ★ KEY: View Offers Button → opens PartOffersDrawer */}
                                                    <button
                                                        onClick={() => setDrawerPart({ id: p.id, name: p.name, description: p.description, image: partImgSrc, index: idx })}
                                                        disabled={!hasOffers}
                                                        className={`flex items-center justify-center gap-2 flex-1 sm:flex-none min-h-[44px] px-5 py-3 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${hasOffers
                                                            ? 'bg-gold-500 text-black border border-gold-400 shadow-[0_0_18px_rgba(196,169,92,0.45)] hover:bg-gold-400 hover:shadow-[0_0_24px_rgba(196,169,92,0.55)]'
                                                            : 'bg-white/3 text-white/15 border border-white/5 cursor-not-allowed'
                                                            }`}
                                                    >
                                                        <Eye size={16} />
                                                        <span>{language === 'ar' ? 'عرض التفاصيل' : 'View Offers'}</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {acceptedPartOffer && (
                                                <div className="px-4 sm:px-5 pb-3 space-y-2">
                                                    <PartPreparationAlert
                                                        order={order}
                                                        fulfillmentStatus={acceptedPartOffer.fulfillmentStatus}
                                                        offer={acceptedPartOffer as any}
                                                        isAr={language === 'ar'}
                                                    />
                                                    <PartCorrectionStatus
                                                        isAr={language === 'ar'}
                                                        compact
                                                        fulfillmentStatus={acceptedPartOffer.fulfillmentStatus}
                                                        orderStatus={order.status}
                                                        verificationDocuments={order.verificationDocuments}
                                                        offerId={acceptedPartOffer.id}
                                                        orderCorrectionDeadlineAt={order.correctionDeadlineAt}
                                                    />
                                                    <PartAssemblyCartTimer
                                                        role="customer"
                                                        isAr={language === 'ar'}
                                                        deadlineAt={
                                                            partResolutionByOfferId.get(acceptedPartOffer.id)
                                                                ?.assemblyCartExpiresAt
                                                        }
                                                    />
                                                </div>
                                            )}

                                            {showPaidShippingCartBanner && (
                                                <div className="mx-5 mb-4 px-4 py-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 text-sm font-medium leading-relaxed flex items-start gap-2">
                                                    <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-400" />
                                                    <span>
                                                        {(t.dashboard.orders as any)?.paidShippingCartBanner ||
                                                            (language === 'ar'
                                                                ? 'تم الدفع بنجاح والقطعة الآن في سلة الشحن'
                                                                : 'Payment successful — this part is now in the shipping cart')}
                                                    </span>
                                                </div>
                                            )}

                                            {/* No offers hint / expired part reorder */}
                                            {!hasOffers && (
                                                expiredPartIdsWithoutOffers.has(p.id) ? (
                                                    <div className="border-t border-red-500/20 px-5 py-4 bg-red-500/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                                        <label className="flex items-start gap-3 cursor-pointer min-w-0 flex-1">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedReorderPartIds.has(p.id)}
                                                                onChange={() => toggleReorderPart(p.id)}
                                                                className="mt-1 h-5 w-5 shrink-0 rounded border-gold-500/50 bg-black/40 text-gold-500 focus:ring-gold-500/40 accent-[#C4A95C]"
                                                            />
                                                            <span className="text-sm text-red-300/90 font-medium leading-relaxed">
                                                                {noOffersMessage}
                                                            </span>
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleReorderSelectedParts([p.id])}
                                                            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-gold-500/15 hover:bg-gold-500/25 text-gold-400 border border-gold-500/30 transition-all whitespace-nowrap shrink-0 min-h-[44px]"
                                                        >
                                                            <RefreshCcw size={15} />
                                                            {(t.dashboard.orders as any)?.partNoOffers?.reorderBtn ||
                                                                (language === 'ar' ? 'إعادة الطلب' : 'Reorder')}
                                                        </button>
                                                    </div>
                                                ) : wasRejectedByCustomer ? (
                                                    <div className="border-t border-red-500/20 px-5 py-3 bg-red-500/5 text-sm text-red-300/90 font-medium leading-relaxed">
                                                        {noOffersMessage}
                                                    </div>
                                                ) : (
                                                    <div className="border-t border-white/5 px-5 py-3 text-xs text-white/25 flex items-center gap-2">
                                                        <Search size={11} />
                                                        <span>
                                                            {(t.dashboard.orders as any)?.partNoOffers?.waiting ||
                                                                (language === 'ar'
                                                                    ? 'لا توجد عروض لهذه القطعة بعد'
                                                                    : 'No offers yet for this part')}
                                                        </span>
                                                    </div>
                                                )
                                            )}

                                            {acceptedPartOffer && isMultiPartOrder && (() => {
                                                const meta = partResolutionByOfferId.get(acceptedPartOffer.id);
                                                const openCase = partHasOpenResolutionCase(
                                                    acceptedPartOffer.id,
                                                    String(p.id),
                                                );
                                                const deliveredAt =
                                                    meta?.deliveredAt ??
                                                    acceptedPartOffer.deliveredAt ??
                                                    null;
                                                const resolutionLocked = Boolean(
                                                    meta?.resolutionLocked ??
                                                        acceptedPartOffer.resolutionLocked,
                                                );
                                                const hasOpenCase = Boolean(
                                                    meta?.hasOpenCase ?? openCase,
                                                );
                                                const isReturnEligible =
                                                    typeof meta?.isReturnEligible === 'boolean'
                                                        ? meta.isReturnEligible
                                                        : clientReturnEligible(
                                                              deliveredAt,
                                                              resolutionLocked,
                                                              hasOpenCase,
                                                          );
                                                const isWarrantyEligible = Boolean(
                                                    (meta as { isWarrantyEligible?: boolean } | undefined)
                                                        ?.isWarrantyEligible,
                                                );
                                                const warrantyEndAt =
                                                    (typeof meta?.warrantyEndAt === 'string'
                                                        ? meta.warrantyEndAt
                                                        : null) ||
                                                    (acceptedPartOffer as { warrantyEndAt?: string })
                                                        .warrantyEndAt ||
                                                    null;
                                                const cardOffer: PartReturnWindowOffer = {
                                                    offerId: acceptedPartOffer.id,
                                                    orderPartId: p.id,
                                                    partName: p.name,
                                                    merchantName:
                                                        (acceptedPartOffer as { store?: { name?: string } }).store?.name ||
                                                        order.merchantName ||
                                                        'Store',
                                                    fulfillmentStatus: acceptedPartOffer.fulfillmentStatus,
                                                    deliveredAt,
                                                    completedAt: meta?.completedAt ?? acceptedPartOffer.completedAt ?? null,
                                                    returnWindowEndsAt: meta?.returnWindowEndsAt ?? null,
                                                    isReturnEligible,
                                                    isWarrantyEligible,
                                                    resolutionLocked,
                                                    hasOpenCase,
                                                    warrantyEndAt,
                                                };
                                                return (
                                                    <div className="border-t border-white/5 px-5 py-4 space-y-3">
                                                        <PartReturnWindowCard
                                                            offer={cardOffer}
                                                            isAr={language === 'ar'}
                                                            onReturn={openReturnForPart}
                                                            onDispute={openDisputeForPart}
                                                        />
                                                        {warrantyEndAt &&
                                                            (isWarrantyEligible || !isReturnEligible) && (
                                                            <WarrantyProtectionCard
                                                                order={order}
                                                                role="customer"
                                                                focusOfferId={acceptedPartOffer.id}
                                                                warrantyEndAtOverride={warrantyEndAt}
                                                                partLabel={p.name}
                                                                onClaim={(offerId) => {
                                                                    openReturnForPart(
                                                                        {
                                                                            ...cardOffer,
                                                                            offerId: String(
                                                                                offerId || acceptedPartOffer.id,
                                                                            ),
                                                                        },
                                                                        { initialReason: 'warranty_claim' },
                                                                    );
                                                                }}
                                                            />
                                                        )}
                                                        {(() => {
                                                            const offerForReview: typeof cardOffer = {
                                                                ...cardOffer,
                                                                hasOpenCase:
                                                                    typeof meta?.hasOpenCase === 'boolean'
                                                                        ? meta.hasOpenCase
                                                                        : cardOffer.hasOpenCase,
                                                                returnWindowEndsAt:
                                                                    (typeof meta?.returnWindowEndsAt === 'string'
                                                                        ? meta.returnWindowEndsAt
                                                                        : cardOffer.returnWindowEndsAt) || undefined,
                                                                deliveredAt:
                                                                    (typeof meta?.deliveredAt === 'string'
                                                                        ? meta.deliveredAt
                                                                        : cardOffer.deliveredAt) || undefined,
                                                            };
                                                            if (
                                                                reviewedOfferIds.has(acceptedPartOffer.id) ||
                                                                !isOfferEligibleForReview(offerForReview, order)
                                                            ) {
                                                                return null;
                                                            }
                                                            return (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setReviewOfferId(acceptedPartOffer.id);
                                                                    setShowReviewModal(true);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 bg-gold-500/10 hover:bg-gold-500/20 text-gold-400 border border-gold-500/30 rounded-lg transition-all font-bold text-xs"
                                                            >
                                                                <Star size={14} />
                                                                {language === 'ar' ? 'قيّم هذا المتجر' : 'Review this store'}
                                                            </button>
                                                            );
                                                        })()}
                                                    </div>
                                                );
                                            })()}
                                        </GlassCard>
                                    );
                                })}
                            </div>

                            {expiredPartsWithoutOffers.length > 0 && (
                                <div className="sticky bottom-3 z-20 rounded-2xl border border-gold-500/30 bg-[#1A1814]/95 backdrop-blur-md p-4 shadow-[0_8px_30px_rgba(0,0,0,0.45)] flex flex-col sm:flex-row sm:items-center gap-3">
                                    <p className="text-sm text-gold-200/90 flex-1 leading-relaxed">
                                        {(t.dashboard.orders as any)?.partNoOffers?.reorderSelectedHint ||
                                            (language === 'ar'
                                                ? 'سيتم فتح نموذج طلب جديد ببيانات القطع المحددة للمراجعة والتأكيد'
                                                : 'Opens a new order form prefilled with the selected parts for review and confirm')}
                                    </p>
                                    <button
                                        type="button"
                                        disabled={selectedReorderPartIds.size === 0}
                                        onClick={() => handleReorderSelectedParts()}
                                        className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-gold-600 to-gold-400 text-black border border-gold-400/40 shadow-[0_0_18px_rgba(196,169,92,0.35)] hover:from-gold-500 hover:to-gold-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                                    >
                                        <RefreshCcw size={16} />
                                        {(t.dashboard.orders as any)?.partNoOffers?.reorderSelected ||
                                            (language === 'ar'
                                                ? 'اطلب عروضًا للقطع المحددة'
                                                : 'Request offers for selected parts')}
                                        {selectedReorderPartIds.size > 0
                                            ? ` (${selectedReorderPartIds.size})`
                                            : ''}
                                    </button>
                                </div>
                            )}

                            {/* ★ PartOffersDrawer — full-screen slide-over */}
                            {drawerPart && (
                                <PartOffersDrawer
                                    isOpen={!!drawerPart}
                                    onClose={() => setDrawerPart(null)}
                                    partName={drawerPart.name}
                                    partDescription={drawerPart.description}
                                    partImage={drawerPart.image}
                                    partIndex={drawerPart.index}
                                    offers={drawerOffers}
                                    selectedOffer={drawerSelectedOfferId}
                                    onAcceptOffer={handleAcceptOffer}
                                    onChat={handleChat}
                                    onRejectOffer={(offer) => setOfferToReject(offer)}
                                    orderStatus={order.status}
                                    disabled={
                                        isExpired ||
                                        isOrderChatClosedStatus(order.status) ||
                                        ['CANCELLED', 'COMPLETED', 'REJECTED', 'WARRANTY_ACTIVE', 'WARRANTY_EXPIRED'].includes(order.status)
                                    }
                                />
                            )}
                        </div>
                    )}

                    {/* General Offers (Unlinked) */}
                    {order.offers.filter(o => !o.orderPartId && isVisibleMarketplaceOffer(o)).length > 0 && (
                        <div className="space-y-4">
                            <h3 className="text-white font-bold flex items-center gap-2">
                                <span className="w-1.5 h-6 bg-gold-500 rounded-full" />
                                {language === 'ar' ? 'عروض عامة' : 'General Offers'}
                            </h3>
                            <div className="space-y-4">
                                {order.offers
                                    .filter(o => !o.orderPartId && isVisibleMarketplaceOffer(o))
                                    .slice(0, 10)
                                    .map(offer => (
                                        <div key={offer.id} className="relative">
                                                <OfferCard
                                                    {...offer}
                                                    storeName={offer.merchantName}
                                                    rating={offer.storeRating || 0}
                                                    reviewCount={offer.storeReviewCount || 0}
                                                    unitPrice={offer.unitPrice || offer.price}
                                                    isSelected={String(selectedOffer) === String(offer.id)}
                                                    onAccept={() => handleAcceptOffer(offer)}
                                                    onChat={() => handleChat(offer)}
                                                    onReject={() => setOfferToReject(offer)}
                                                    orderStatus={order.status}
                                                    acceptLoading={
                                                        acceptLoadingOfferId !== null &&
                                                        acceptLoadingOfferId === String(offer.id)
                                                    }
                                                    disabled={
                                                        isExpired ||
                                                        isOrderChatClosedStatus(order.status) ||
                                                        ['CANCELLED', 'COMPLETED', 'REJECTED', 'WARRANTY_ACTIVE', 'WARRANTY_EXPIRED'].includes(order.status) ||
                                                        acceptLoadingOfferId !== null
                                                    }
                                                />
                                            {/* Disable Cover during loading */}
                                            {acceptLoadingOfferId !== null && acceptLoadingOfferId !== offer.id && (
                                                <div className="absolute inset-0 bg-black/20 z-10 rounded-2xl pointer-events-none backdrop-blur-[1px]" />
                                            )}
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                    )}
                    </div>{/* end overview */}
                </div>

                {/* Sidebar Summary - Spans 1 col */}
                <div className="space-y-6 min-w-0">
                    {isMultiPartOrder && (
                        <MultiItemResolutionProgress fulfillmentSummary={fulfillmentSummary} />
                    )}
                    <GlassCard className="bg-[#1A1814] border-white/5 p-4 sm:p-6 min-w-0">
                        <h3 className="text-sm font-bold text-white/50 uppercase tracking-wider mb-6 pb-2 border-b border-white/10">
                            {language === 'ar' ? 'تفاصيل الطلب' : 'Order Details'}
                        </h3>

                        <div className="space-y-6">
                            <div className="flex gap-4">
                                <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-white/30 shrink-0">
                                    <Package size={20} />
                                </div>
                                <div>
                                    <div className="text-xs text-white/40 mb-1">{language === 'ar' ? 'القطع المطلوبة' : 'Requested Parts'}</div>
                                    <div className="text-white font-medium">
                                        {(order.parts && order.parts.length > 1)
                                            ? (language === 'ar' ? `طلبية متعددة (${order.parts.length} قطع)` : `Multi-Part Order (${order.parts.length} items)`)
                                            : order.part}
                                    </div>
                                    <div className="text-xs text-white/40 mt-1">
                                        {language === 'ar' ? 'الحالة: ' : 'Condition: '}
                                        <span className="text-white border px-1.5 py-0.5 rounded border-white/10 ml-1">
                                            {order.preferences?.condition === 'new'
                                                ? (language === 'ar' ? 'جديد' : 'New')
                                                : (language === 'ar' ? 'مستعمل' : 'Used')}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-4">
                                <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-white/30 shrink-0">
                                    <FileText size={20} />
                                </div>
                                <div>
                                    <div className="text-xs text-white/40 mb-1">{language === 'ar' ? 'المركبة المعنية' : 'Target Vehicle'}</div>
                                    <div className="text-white font-medium">{order.car}</div>
                                    <div className="text-xs text-white/30 font-mono mt-1">VIN: {order.vin || 'N/A'}</div>
                                </div>
                            </div>

                            <div className="flex gap-4">
                                <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-white/30 shrink-0">
                                    <Truck size={20} />
                                </div>
                                <div>
                                    <div className="text-xs text-white/40 mb-1">{language === 'ar' ? 'التسليم والدفع' : 'Delivery & Payment'}</div>
                                    <div className="text-white text-sm">
                                        {language === 'ar' ? 'الطلب: ' : 'Request: '}
                                        <span className="font-bold text-gold-400">
                                            {order.requestType === 'multiple' ? (language === 'ar' ? 'عدة قطع' : 'Multiple Parts') : (language === 'ar' ? 'قطعة واحدة' : 'Single Part')}
                                        </span>
                                    </div>
                                    <div className="text-white/60 text-xs mt-1 mb-2">
                                        {language === 'ar' ? 'الشحن: ' : 'Shipping: '}
                                        <span>
                                            {order.shippingType === 'combined'
                                                ? (language === 'ar' ? '(عدة قطع) تجميع الطلبات' : '(Multiple) Combined Delivery')
                                                : (order.requestType === 'multiple'
                                                    ? (language === 'ar' ? '(عدة قطع) كل طلب فى شحنه لوحده' : '(Multiple) Separate Delivery')
                                                    : (language === 'ar' ? '(قطعة واحدة) شحن كل قطعة لوحدها' : '(Single) Direct Delivery')
                                                )
                                            }
                                        </span>
                                    </div>
                                    <div className="text-white/60 text-xs mb-2">
                                        {language === 'ar' ? 'دولة التوصيل: ' : 'Delivery country: '}
                                        <span className="text-gold-400 font-bold">{shippingCountryLabel(order.destinationCountry, language === 'ar')}</span>
                                    </div>
                                    <div className="pt-2 border-t border-white/10 flex items-center gap-2">
                                        {(() => {
                                            const paymentDisplay = getOrderPaymentDisplay(order.status);
                                            const paymentClasses = getOrderPaymentDisplayClasses(paymentDisplay);
                                            const paymentLabels = (t.dashboard.orders as any).paymentStatusLabels || {};
                                            const paymentLabel =
                                                paymentLabels[paymentDisplay]
                                                ?? (paymentDisplay === 'partial'
                                                    ? (language === 'ar' ? 'دفع جزئي — باقي القطع معلّقة' : 'Partial payment — parts pending')
                                                    : paymentDisplay === 'paid'
                                                      ? (language === 'ar' ? 'تم الدفع بنجاح' : 'Paid Successfully')
                                                      : paymentDisplay === 'cancelled'
                                                        ? (language === 'ar' ? 'ملغى — لم يتم الدفع' : 'Cancelled — not paid')
                                                        : (language === 'ar' ? 'لم يتم الدفع' : 'Not Paid'));
                                            return (
                                                <>
                                                    <div className={`w-2 h-2 rounded-full ${paymentClasses.dot}`} />
                                                    <span className={`text-xs font-bold ${paymentClasses.text}`}>
                                                        {paymentLabel}
                                                    </span>
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </GlassCard>

                    <button
                        onClick={handleSupportClick}
                        disabled={isLoadingSupport}
                        className="w-full text-start bg-gradient-to-br from-[#1A1814] to-gold-900/10 border border-white/5 rounded-2xl p-5 flex items-center gap-4 hover:border-gold-500/50 hover:bg-gold-500/5 transition-all group disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/60 group-hover:bg-gold-500/20 group-hover:text-gold-400 transition-colors">
                            {isLoadingSupport ? <Loader2 size={20} className="animate-spin" /> : <Shield size={20} />}
                        </div>
                        <div>
                            <div className="font-bold text-white text-sm group-hover:text-gold-400 transition-colors">{(t.dashboard.orders as any).supportTitle}</div>
                            <div className="text-xs text-white/40">{(t.dashboard.orders as any).supportDesc}</div>
                        </div>
                    </button>

                    {/* Mobile/Sidebar Continue payment */}
                    {showContinuePayment && (
                        <div className="w-full mb-4 space-y-2">
                            <button
                                type="button"
                                onClick={() => {
                                    if (!partsReadyForCheckout) return;
                                    openCheckout();
                                }}
                                disabled={!partsReadyForCheckout}
                                title={!partsReadyForCheckout ? selectAllOffersHint : undefined}
                                className={`w-full flex items-center justify-center gap-2 px-6 py-4 rounded-2xl transition-all font-bold text-lg ${
                                    partsReadyForCheckout
                                        ? 'bg-gradient-to-r from-gold-500 to-gold-600 hover:from-gold-400 hover:to-gold-500 text-black shadow-[0_0_15px_rgba(212,175,55,0.3)]'
                                        : 'bg-white/10 text-white/40 cursor-not-allowed opacity-60'
                                }`}
                            >
                                <CheckCircle2 size={24} />
                                {continuePaymentLabel}
                            </button>
                            {!partsReadyForCheckout && (
                                <p className="text-[11px] text-amber-400/90 text-center leading-snug">
                                    {selectAllOffersHint}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Reject Offer Modal */}
            <AnimatePresence>
                {offerToReject && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 20 }}
                            className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
                            dir={language === 'ar' ? 'rtl' : 'ltr'}
                        >
                            {/* Header */}
                            <div className="p-4 flex items-center justify-between border-b border-gray-100">
                                <h3 className="text-lg font-bold text-gray-800">
                                    {language === 'ar' ? 'سبب رفض العرض' : 'Reason for Rejection'}
                                </h3>
                                <CloseIconButton
                                    onClick={() => {
                                        setOfferToReject(null);
                                        setRejectReason('');
                                        setCustomRejectReason('');
                                    }}
                                    size="md"
                                    aria-label={language === 'ar' ? 'إغلاق' : 'Close'}
                                />
                            </div>

                            {/* Body */}
                            <div className="p-6 space-y-6">
                                {/* Offer Details Summary */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-3">
                                    <h4 className="text-sm font-bold text-gray-700 mb-2">
                                        {language === 'ar' ? 'تفاصيل العرض' : 'Offer Details'}
                                    </h4>

                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500">{language === 'ar' ? 'رقم العرض:' : 'Offer No:'}</span>
                                        <span className="font-mono text-gold-600 font-bold">{offerToReject.offerNumber || 'N/A'}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500">{language === 'ar' ? 'السعر:' : 'Price:'}</span>
                                        <span className="font-bold text-gray-900 flex items-center gap-1">
                                            {offerToReject.price.toLocaleString()} <span className="text-xs">AED</span>
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500">{language === 'ar' ? 'القطعة:' : 'Part:'}</span>
                                        <span className="font-medium text-gray-800">{offerToReject.partName || order.part}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500">{language === 'ar' ? 'التاجر:' : 'Merchant:'}</span>
                                        <span className="font-mono text-gray-600">{offerToReject.storeCode || 'N/A'}</span>
                                    </div>
                                </div>

                                {/* Form */}
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            {language === 'ar' ? 'اختر سبب الرفض *' : 'Select Rejection Reason *'}
                                        </label>
                                        <div className="space-y-2" role="listbox" aria-label={language === 'ar' ? 'سبب الرفض' : 'Rejection reason'}>
                                            {REJECT_REASON_OPTIONS.map((reason) => {
                                                const selected = rejectReason === reason.value;
                                                return (
                                                    <button
                                                        key={reason.value}
                                                        type="button"
                                                        role="option"
                                                        aria-selected={selected}
                                                        onClick={() => setRejectReason(reason.value)}
                                                        className={`w-full min-h-[44px] text-start rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                                                            selected
                                                                ? 'border-red-500 bg-red-50 text-red-700'
                                                                : 'border-gray-200 bg-white text-gray-800 hover:border-red-200 hover:bg-red-50/40'
                                                        }`}
                                                    >
                                                        {language === 'ar' ? reason.ar : reason.en}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Custom Reason Area */}
                                    <AnimatePresence>
                                        {rejectReason === 'أسباب أخرى' && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="overflow-hidden"
                                            >
                                                <label className="block text-sm font-medium text-gray-700 mb-2 mt-4">
                                                    {language === 'ar' ? 'اكتب سبب الرفض *' : 'Write Rejection Reason *'}
                                                </label>
                                                <textarea
                                                    value={customRejectReason}
                                                    onChange={(e) => setCustomRejectReason(e.target.value)}
                                                    placeholder={language === 'ar' ? 'يرجى كتابة التفاصيل هنا (بحد أقصى 500 حرف)...' : 'Please provide details here (max 500 chars)...'}
                                                    maxLength={500}
                                                    rows={4}
                                                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 resize-none transition-all placeholder:text-gray-400"
                                                />
                                                <div className="flex justify-end mt-1">
                                                    <span className={`text-xs ${customRejectReason.length >= 500 ? 'text-red-500' : 'text-gray-400'}`}>
                                                        {customRejectReason.length} / 500
                                                    </span>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </div>

                            {/* Footer Actions */}
                            <div className="p-4 border-t border-gray-100 flex gap-3 bg-gray-50/50">
                                <button
                                    onClick={() => {
                                        setOfferToReject(null);
                                        setRejectReason('');
                                        setCustomRejectReason('');
                                    }}
                                    disabled={isRejecting}
                                    className="flex-1 py-3 px-4 rounded-xl border border-gray-200 text-gray-700 font-bold hover:bg-gray-100 transition-colors bg-white disabled:opacity-50"
                                >
                                    {language === 'ar' ? 'إلغاء' : 'Cancel'}
                                </button>
                                <button
                                    onClick={submitRejectOffer}
                                    disabled={!rejectReason || (rejectReason === 'أسباب أخرى' && !customRejectReason.trim()) || isRejecting}
                                    className="flex-1 py-3 px-4 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold shadow hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {isRejecting && <Loader2 className="w-4 h-4 animate-spin" />}
                                    {language === 'ar' ? 'رفض العرض' : 'Reject Offer'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Confirm Delivery Modal */}
            <AnimatePresence>
                {showConfirmDeliveryModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            className="bg-[#1A1814] border border-white/10 rounded-3xl w-full max-w-md p-8 relative overflow-hidden shadow-2xl"
                        >
                            <div className="absolute top-0 right-0 p-32 bg-gold-500/5 rounded-full blur-3xl -mr-16 -mt-16" />
                            
                            <div className="flex justify-between items-center mb-6 relative z-10">
                                <div>
                                    <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                                        <Truck size={24} className="text-gold-500" />
                                        {language === 'ar' ? 'تأكيد استلام الطلب' : 'Confirm Receipt'}
                                    </h3>
                                    <p className="text-white/40 text-xs mt-1">
                                        {language === 'ar' ? 'هل استلمت جميع القطع وبحالة سليمة؟' : 'Have you received all items in good condition?'}
                                    </p>
                                </div>
                                <CloseIconButton
                                    onClick={() => setShowConfirmDeliveryModal(false)}
                                    size="lg"
                                    aria-label={language === 'ar' ? 'إغلاق' : 'Close'}
                                />
                            </div>

                            <div className="space-y-6 relative z-10">
                                <div className="bg-white/5 border border-white/5 p-4 rounded-2xl">
                                     <p className="text-white/40 text-[10px] uppercase font-bold tracking-widest mb-1">{language === 'ar' ? 'الطلب رقم' : 'ORDER NO'}</p>
                                     <h4 className="text-white font-mono font-bold">#{order.orderNumber}</h4>
                                </div>

                                <div className="group">
                                    <label className="block text-[10px] font-black text-white/30 uppercase tracking-widest mb-2 group-focus-within:text-gold-500 transition-colors">
                                        {language === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes (Optional)'}
                                    </label>
                                    <textarea 
                                        value={deliveryNote}
                                        onChange={(e) => setDeliveryNote(e.target.value)}
                                        className="w-full bg-[#24221F] border border-white/5 rounded-2xl p-4 text-white focus:border-gold-500/50 focus:bg-black/40 outline-none resize-none h-24 placeholder-white/10 text-sm transition-all"
                                        placeholder={language === 'ar' ? 'اكتب أي ملاحظات عن الاستلام...' : 'Any notes about the delivery...'}
                                    />
                                </div>

                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setShowConfirmDeliveryModal(false)}
                                        className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl font-bold text-sm transition-all"
                                    >
                                        {language === 'ar' ? 'إلغاء' : 'Cancel'}
                                    </button>
                                    <button 
                                        onClick={handleConfirmDelivery}
                                        disabled={isConfirmingDelivery}
                                        className="flex-[2] py-4 bg-gradient-to-r from-gold-600 to-gold-400 text-white rounded-2xl font-black uppercase tracking-tighter text-sm flex items-center justify-center gap-2 shadow-xl shadow-gold-500/10 disabled:opacity-50"
                                    >
                                        {isConfirmingDelivery ? <Loader2 className="animate-spin" size={18} /> : null}
                                        {language === 'ar' ? 'تأكيد الاستلام' : 'Confirm Delivery'}
                                    </button>
                                </div>

                                <p className="text-[10px] text-white/20 text-center px-4">
                                    {language === 'ar'
                                        ? `بتأكيد الاستلام، فإنك تقر بأن الطلب قد وصلك تماماً. تبدأ فترة ${POST_DELIVERY_RETURN_DISPUTE_HOURS} ساعة لطلب الإرجاع أو فتح النزاع (ثم يُكتمل الطلب تلقائياً).`
                                        : `By confirming receipt, you acknowledge delivery. Your ${POST_DELIVERY_RETURN_DISPUTE_HOURS}-hour window opens for returns or disputes (after which the order completes automatically).`}
                                </p>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Resolution Modals (bottom — shared with part-level actions) */}
            <ReturnRequestModal 
                isOpen={showReturnModal}
                onClose={() => {
                    setShowReturnModal(false);
                    setResolutionPart(null);
                    setReturnInitialReason(undefined);
                }}
                orderId={order.id}
                orderPartId={modalOrderPartId}
                eligibleParts={isMultiPartOrder ? eligibleResolutionParts : undefined}
                initialReason={returnInitialReason}
                lockReason={returnInitialReason === 'warranty_claim'}
                merchantName={modalMerchantName}
                partName={modalPartName}
                onSuccess={refreshResolutionUi}
            />

            <DisputeModal 
                isOpen={showDisputeModal}
                onClose={() => {
                    setShowDisputeModal(false);
                    setResolutionPart(null);
                }}
                orderId={order.id}
                orderPartId={modalOrderPartId}
                eligibleParts={isMultiPartOrder ? eligibleResolutionParts : undefined}
                merchantName={modalMerchantName}
                partName={modalPartName}
                onSuccess={refreshResolutionUi}
            />
        </div >
    );
};