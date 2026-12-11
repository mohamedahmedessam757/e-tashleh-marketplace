import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GlassCard } from '../../ui/GlassCard';
import { Badge, StatusType } from '../../ui/Badge';
import { TrendingUp, Package, DollarSign, Clock, CheckCircle2, Box, RefreshCcw, Activity, Zap, Star, AlertTriangle, ShieldAlert, Car, ChevronRight, ChevronLeft, ArrowRight, ArrowLeft, MessageSquare, ListChecks, FileText, Sparkles } from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useOrderStore } from '../../../stores/useOrderStore';
import { useVendorStore } from '../../../stores/useVendorStore';
import { useNotificationStore } from '../../../stores/useNotificationStore';
import { useReviewStore } from '../../../stores/useReviewStore';
import { isFeaturedMerchantByRules } from '../../../utils/ratingImpactPolicy';
import { useResolutionStore } from '../../../stores/useResolutionStore';
import { MerchantShippingPayAlert } from './MerchantShippingPayAlert';
import { LicenseExpiryBanner } from './LicenseExpiryBanner';
import { StripeActivationBanner } from './StripeActivationBanner';
import { PolicyChangeBanner } from '../../ui/PolicyChangeBanner';
import { EmailVerificationNotice } from '../../ui/EmailVerificationNotice';
import { formatOrderDisplayId } from '../../../utils/orderDisplayId';
import {
    belongsToMerchantStore,
    getMerchantOrderProgress,
    getMerchantStatusLabel,
    isEligibleMerchantIncomingOrder,
    isMerchantCompleted,
    isMerchantInProgress,
    isMerchantMarketplaceOpen,
    isMerchantNegotiating,
    MERCHANT_LIVE_TRACKING_STATUSES,
    MERCHANT_TERMINAL_STATUSES,
} from '../../../utils/merchantOrderBuckets';
import { getMerchantOfferCoverage } from '../../../utils/merchantOfferCoverage';
import { MerchantActiveOrderCard } from './MerchantActiveOrderCard';

interface MerchantHomeProps {
    onNavigate: (path: string, id?: string | number) => void;
}

export const MerchantHome: React.FC<MerchantHomeProps> = ({ onNavigate }) => {
    const { t, language } = useLanguage();
    const { orders, fetchOrders, silentFetch } = useOrderStore();
    const { performance, documents, vendorStatus, storeId: myStoreId, storeInfo, withdrawalsFrozen, offerLimit, dailyOfferCount, visibilityRestricted, visibilityRate, restrictionAlertMessage } = useVendorStore();
    const monthlyDeletions = performance?.monthlyOfferDeletionCount ?? 0;
    const biddingRestrictedUntil = performance?.offerBiddingRestrictedUntil
        ? new Date(performance.offerBiddingRestrictedUntil)
        : null;
    const isBiddingRestricted = !!(biddingRestrictedUntil && biddingRestrictedUntil.getTime() > Date.now());
    const nearDeletionLimit = monthlyDeletions >= (performance?.monthlyDeletionWarnAt ?? 35);
    const { addNotification, notifications } = useNotificationStore();
    const isAr = language === 'ar';
    const ChevronIcon = isAr ? ChevronLeft : ChevronRight;
    const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
    const [homeFilter, setHomeFilter] = useState<
        'ALL' | 'NEW' | 'NEGOTIATING' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED'
    >('ALL');

    // Fetch Dashboard Stats on Mount
    const { fetchDashboardStats, fetchVendorProfile } = useVendorStore();
    const { fetchImpactRules, fetchMerchantStats, impactRules, merchantStats } = useReviewStore();
    const { cases: resolutionCases, fetchMerchantCases } = useResolutionStore();
    const fetchLock = useRef(false);

    useEffect(() => {
        if (fetchLock.current) return;
        fetchLock.current = true;
        Promise.all([
            fetchDashboardStats(),
            fetchVendorProfile(),
            fetchImpactRules(),
            fetchMerchantStats(),
            fetchMerchantCases(true),
            fetchOrders({ page: 1, limit: 100 }),
        ]).finally(() => fetchLock.current = false);
    }, [fetchDashboardStats, fetchVendorProfile, fetchImpactRules, fetchMerchantStats, fetchMerchantCases, fetchOrders]);

    // Refresh orders when tab becomes visible so banner appears/hides without hard reload
    useEffect(() => {
        const onVis = () => {
            if (document.visibilityState === 'visible') {
                void silentFetch();
            }
        };
        document.addEventListener('visibilitychange', onVis);
        return () => document.removeEventListener('visibilitychange', onVis);
    }, [silentFetch]);

    // Live Stripe sync when Connect gate is open (do not rely on wallet return alone).
    useEffect(() => {
        if (vendorStatus !== 'PENDING_STRIPE' && vendorStatus !== 'STRIPE_RESTRICTED') return;
        let cancelled = false;
        (async () => {
            try {
                const { useMerchantWalletStore } = await import('../../../stores/useMerchantWalletStore');
                if (cancelled) return;
                await useMerchantWalletStore.getState().refreshStripeStatus();
            } catch (e) {
                console.warn('MerchantHome Stripe live sync failed', e);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [vendorStatus]);

    // --- LOGIC: Alerts ---
    // License expiry is shown via LicenseExpiryBanner (contract + document date).
    const activeAlerts = [];

    // 1. Review Queued Alert (2026 Governance)
    const hasPendingDocs = Object.values(documents).some((d: any) => d?.status === 'pending');
    const hasActiveOrders = (performance?.activeOrdersCount || 0) > 0;
    
    if (hasPendingDocs && hasActiveOrders && vendorStatus === 'ACTIVE') {
        activeAlerts.push({
            type: 'warning',
            title: isAr ? 'المراجعة الإدارية مجدولة' : 'Administrative Review Queued',
            msg: isAr 
                ? 'لقد قمت بتحديث مستنداتك. ستبدأ المراجعة الرسمية فور اكتمال طلباتك النشطة لضمان عدم توقف عملك.'
                : 'Documents updated. Formal review will begin automatically once your active orders are completed to ensure business continuity.',
            icon: Clock,
            onClick: () => onNavigate('profile')
        });
    }

    // 2. Re-upload Requests (2026 UX)
    Object.entries(documents).filter(([_, d]: any) => d?.status === 'reupload_requested').forEach(([key, d]: any) => {
        activeAlerts.push({
            type: 'error',
            title: isAr ? 'مطلوب إعادة رفع مستند!' : 'Document Re-upload Required!',
            msg: isAr 
                ? `المستند (${key.toUpperCase()}) يحتاج إلى تصحيح: ${d.reuploadMessage || (isAr ? 'يرجى مراجعة بيانات المستند.' : 'Please review document details.')}` 
                : `Document (${key.toUpperCase()}) needs correction: ${d.reuploadMessage || 'Please review document details.'}`,
            icon: ShieldAlert,
            onClick: () => onNavigate('profile')
        });
    });

    // --- LOGIC: Stats & Categories ---
    const myOrders = orders.filter(o => belongsToMerchantStore(o, myStoreId));

    // 1. Open marketplace orders matching this store (open bidding only — never AWAITING_SELECTION)
    const openEligibleOrders = useMemo(() => {
        return orders.filter((o) => {
            if (!isEligibleMerchantIncomingOrder(o)) return false;

            const make = (o.vehicle?.make || o.car || '').toLowerCase();
            const model = (o.vehicle?.model || '').toLowerCase();

            const selectedMakesLower = (storeInfo?.selectedMakes || []).map((m: string) => m.toLowerCase());
            const selectedModelsLower = (storeInfo?.selectedModels || []).map((m: string) => m.toLowerCase());

            const hasMakes = selectedMakesLower.length > 0;
            const hasModels = selectedModelsLower.length > 0;

            const matchesSpecialization = !hasMakes || selectedMakesLower.some((m: string) => make.includes(m));
            const matchesModel = !hasModels || selectedModelsLower.some((m: string) => model.includes(m));

            return matchesSpecialization && matchesModel;
        });
    }, [orders, storeInfo?.selectedMakes, storeInfo?.selectedModels]);

    // New requests = open orders this store has not offered on yet
    const newRequestOrders = useMemo(
        () => openEligibleOrders.filter((o) => !getMerchantOfferCoverage(o, myStoreId).hasAnyOffer),
        [openEligibleOrders, myStoreId],
    );
    const newRequests = newRequestOrders.length;

    const { offeredPartsTotal, remainingPartsTotal, partialOrdersCount } = useMemo(() => {
        let offered = 0;
        let remaining = 0;
        let partial = 0;
        for (const o of openEligibleOrders) {
            const c = getMerchantOfferCoverage(o, myStoreId);
            offered += c.offeredParts;
            remaining += c.remainingParts;
            if (c.hasAnyOffer && c.remainingParts > 0) partial += 1;
        }
        return { offeredPartsTotal: offered, remainingPartsTotal: remaining, partialOrdersCount: partial };
    }, [openEligibleOrders, myStoreId]);
    
    // 3. Orders Awaiting Verification Alert
    const preparedOrders = myOrders.filter(o => o.status === 'PREPARED');
    preparedOrders.forEach(o => {
        activeAlerts.push({
            type: 'error', // Made red and glowing
            title: isAr ? 'توثيق حالة القطعة إلزامي!' : 'Part Verification Required!',
            msg: isAr 
                ? `طلب #${o.id} (${o.car}) تم تجهيزه. يرجى رفع التوثيق لتتمكن من تسليمه.` 
                : `Order #${o.id} (${o.car}) is prepared. Please upload verification to proceed with delivery.`,
            icon: FileText,
            onClick: () => onNavigate('explore-offer', o.id)
        });
    });

    const negotiating = myOrders.filter(o => isMerchantNegotiating(o.status)).length;
    const inProgress = myOrders.filter(o => isMerchantInProgress(o.status)).length;
    const completedCount = myOrders.filter(o => isMerchantCompleted(o.status)).length;
    
    const rejectedOrders = useMemo(
        () =>
            orders.filter((o) => {
                const merchantOffers = o.offers?.filter((off) => off.storeId === myStoreId) || [];
                return (
                    merchantOffers.length > 0 &&
                    merchantOffers.every((off) => off.status?.toLowerCase() === 'rejected')
                );
            }),
        [orders, myStoreId],
    );
    const rejectedCount = rejectedOrders.length;

    const statsCards = [
        { key: 'NEW' as const, label: t.dashboard.merchant.kpi.newRequests, value: newRequests, icon: Box, color: 'text-blue-400', bg: 'bg-blue-500/10' },
        { key: 'NEGOTIATING' as const, label: t.dashboard.merchant.kpi.negotiating, value: negotiating, icon: MessageSquare, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
        { key: 'IN_PROGRESS' as const, label: t.dashboard.merchant.kpi.executing, value: inProgress, icon: Zap, color: 'text-orange-400', bg: 'bg-orange-500/10' },
        { key: 'COMPLETED' as const, label: t.dashboard.merchant.kpi.done, value: completedCount, icon: CheckCircle2, color: 'text-green-400', bg: 'bg-green-500/10' },
        { key: 'REJECTED' as const, label: t.dashboard.merchant.kpi.rejected, value: rejectedCount, icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10' },
    ];

    const filterChips = [
        { key: 'ALL' as const, label: isAr ? 'الكل' : 'All', count: new Set([...myOrders, ...newRequestOrders].map((o) => o.id)).size },
        { key: 'NEW' as const, label: isAr ? 'طلبات جديدة' : 'New requests', count: newRequests },
        { key: 'NEGOTIATING' as const, label: t.dashboard.merchant.kpi.negotiating, count: negotiating },
        { key: 'IN_PROGRESS' as const, label: t.dashboard.merchant.kpi.executing, count: inProgress },
        { key: 'COMPLETED' as const, label: t.dashboard.merchant.kpi.done, count: completedCount },
        { key: 'REJECTED' as const, label: t.dashboard.merchant.kpi.rejected, count: rejectedCount },
    ];

    const filteredActivityOrders = useMemo(() => {
        if (homeFilter === 'ALL') {
            return myOrders.filter((o) => !MERCHANT_TERMINAL_STATUSES.includes(o.status as any));
        }
        if (homeFilter === 'NEW') return newRequestOrders;
        if (homeFilter === 'NEGOTIATING') return myOrders.filter((o) => isMerchantNegotiating(o.status));
        if (homeFilter === 'IN_PROGRESS') return myOrders.filter((o) => isMerchantInProgress(o.status));
        if (homeFilter === 'COMPLETED') return myOrders.filter((o) => isMerchantCompleted(o.status));
        if (homeFilter === 'REJECTED') return rejectedOrders;
        return myOrders;
    }, [homeFilter, myOrders, newRequestOrders, rejectedOrders]);

    const filteredLiveOrder = useMemo(() => {
        if (homeFilter === 'NEW') return newRequestOrders[0] || null;
        const pool = filteredActivityOrders;
        return (
            MERCHANT_LIVE_TRACKING_STATUSES.map((status) => pool.find((o) => o.status === status)).find(Boolean) ||
            pool.find((o) => !MERCHANT_TERMINAL_STATUSES.includes(o.status as any)) ||
            pool[0] ||
            null
        );
    }, [homeFilter, filteredActivityOrders, newRequestOrders]);

    // --- Logic for Offers Summary (KPIs area) ---
    const offersSent = orders.reduce((acc, o) => acc + (o.offers?.filter(off => off.storeId === myStoreId).length || 0), 0);
    const offersAccepted = orders.reduce((acc, o) => acc + (o.offers?.filter(off => off.storeId === myStoreId && (off.status === 'accepted' || off.status === 'ACCEPTED')).length || 0), 0);
    const offersRejectedTotal = orders.reduce((acc, o) => acc + (o.offers?.filter(off => off.storeId === myStoreId && (off.status === 'rejected' || off.status === 'REJECTED')).length || 0), 0);

    const summaryCards = [
        { label: t.dashboard.merchant.kpi.offersSent, value: offersSent, icon: FileText, color: 'text-blue-400' },
        { label: t.dashboard.merchant.kpi.offersAccepted, value: offersAccepted, icon: CheckCircle2, color: 'text-green-400' },
        { label: t.dashboard.merchant.kpi.offersRejected, value: offersRejectedTotal, icon: AlertTriangle, color: 'text-red-400' }
    ];

    const liveOrder = filteredLiveOrder;

    const activeListOrders = useMemo(() => {
        const pool = homeFilter === 'NEW' ? newRequestOrders : filteredActivityOrders;
        const rank = (status: string) => {
            const idx = (MERCHANT_LIVE_TRACKING_STATUSES as readonly string[]).indexOf(status);
            return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
        };
        const ts = (o: any) => new Date(o.updatedAt || o.createdAt || o.date || 0).getTime() || 0;
        return [...pool].sort((a, b) => rank(a.status) - rank(b.status) || ts(b) - ts(a));
    }, [homeFilter, newRequestOrders, filteredActivityOrders]);

    const [visibleCount, setVisibleCount] = useState(10);
    useEffect(() => {
        setVisibleCount(10);
    }, [homeFilter]);

    return (
        <div className="space-y-5 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12 min-w-0 overflow-x-clip">

            <EmailVerificationNotice />
            <PolicyChangeBanner audience="VENDOR" />
            <StripeActivationBanner onNavigate={onNavigate} />
            <LicenseExpiryBanner onNavigate={onNavigate} />

            <AnimatePresence>
                {(newRequests > 0 || remainingPartsTotal > 0) && (
                    <motion.button
                        key="new-requests-banner"
                        type="button"
                        initial={{ opacity: 0, y: -8, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -8, height: 0 }}
                        transition={{ duration: 0.25 }}
                        onClick={() => onNavigate('marketplace')}
                        className="w-full text-start relative overflow-hidden rounded-2xl border border-gold-500/30 bg-gradient-to-r from-gold-500/10 via-[#1A1814] to-gold-500/5 p-5 shadow-[0_0_30px_rgba(212,175,55,0.08)] hover:border-gold-400/50 transition-all"
                    >
                        <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                            <div className="w-12 h-12 rounded-2xl bg-gold-500/20 border border-gold-500/30 flex items-center justify-center shrink-0">
                                <Sparkles className="text-gold-400" size={22} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-gold-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">
                                    {newRequests > 0
                                        ? (isAr ? 'طلبات جديدة متاحة' : 'New requests available')
                                        : (isAr ? 'قطع متبقية في السوق' : 'Parts still open')}
                                </p>
                                <h3 className="text-white font-black text-lg leading-tight">
                                    {newRequests > 0
                                        ? (isAr
                                            ? `${newRequests} طلب جديد يمكنك التقديم عليه`
                                            : `${newRequests} new request${newRequests > 1 ? 's' : ''} you can bid on`)
                                        : (isAr
                                            ? `متبقي ${remainingPartsTotal} قطعة لم تقدّم عليها بعد${partialOrdersCount > 0 ? ` في ${partialOrdersCount} طلب` : ''}`
                                            : `${remainingPartsTotal} part${remainingPartsTotal > 1 ? 's' : ''} you haven't offered on yet${partialOrdersCount > 0 ? ` across ${partialOrdersCount} order${partialOrdersCount > 1 ? 's' : ''}` : ''}`)}
                                </h3>
                                <p className="text-white/50 text-sm mt-1">
                                    {offeredPartsTotal > 0
                                        ? (isAr
                                            ? `قدّمت عروضاً على ${offeredPartsTotal} قطعة — متبقي ${remainingPartsTotal} قطعة في السوق`
                                            : `You offered on ${offeredPartsTotal} part${offeredPartsTotal > 1 ? 's' : ''} — ${remainingPartsTotal} part${remainingPartsTotal === 1 ? '' : 's'} still open`)
                                        : (isAr ? 'اضغط للانتقال إلى السوق وتقديم عرضك' : 'Tap to open the marketplace and submit your offer')}
                                </p>
                            </div>
                            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 text-black font-black text-sm shrink-0">
                                {isAr ? 'افتح السوق' : 'Open marketplace'}
                                <ArrowIcon size={16} />
                            </span>
                        </div>
                    </motion.button>
                )}
                {newRequests === 0 && remainingPartsTotal === 0 && offeredPartsTotal > 0 && (
                    <motion.div
                        key="all-offered-banner"
                        initial={{ opacity: 0, y: -8, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -8, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="w-full relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5"
                    >
                        <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                                <CheckCircle2 className="text-emerald-400" size={22} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-white font-black text-lg leading-tight">
                                    {isAr ? 'تم تقديم عروضك على جميع القطع المتاحة حالياً' : 'You have offered on all available parts'}
                                </h3>
                                <p className="text-white/50 text-sm mt-1">
                                    {isAr
                                        ? `قدّمت عروضاً على ${offeredPartsTotal} قطعة`
                                        : `You offered on ${offeredPartsTotal} part${offeredPartsTotal > 1 ? 's' : ''}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setHomeFilter('NEGOTIATING')}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-black font-black text-sm shrink-0 hover:bg-emerald-400 transition-colors"
                            >
                                {isAr ? 'متابعة عروضي' : 'Track my offers'}
                                <ArrowIcon size={16} />
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {isBiddingRestricted && (
                <GlassCard className="bg-red-500/10 border-red-500/30 p-4 flex items-start gap-3">
                    <ShieldAlert size={20} className="text-red-400 shrink-0 mt-0.5" />
                    <div className="text-sm text-red-100/90">
                        <p className="font-bold mb-1">{isAr ? 'تقييد تقديم العروض نشط' : 'Offer bidding restricted'}</p>
                        <p className="text-red-200/70 text-xs">
                            {isAr
                                ? `لا يمكنك تقديم عروض جديدة حتى ${biddingRestrictedUntil?.toLocaleString('ar-EG')}. باقي اللوحة تعمل.`
                                : `Cannot submit new offers until ${biddingRestrictedUntil?.toISOString()}. Rest of dashboard works.`}
                        </p>
                    </div>
                </GlassCard>
            )}

            {nearDeletionLimit && !isBiddingRestricted && (
                <GlassCard className="bg-orange-500/10 border-orange-500/30 p-4 flex items-start gap-3">
                    <AlertTriangle size={20} className="text-orange-400 shrink-0 mt-0.5" />
                    <p className="text-sm text-orange-100/90">
                        {isAr
                            ? `تحذير حوكمة: ${monthlyDeletions}/50 حذف/انسحاب هذا الشهر. عند 50 سيتم تقييد التقديم 5 أيام.`
                            : `Governance warning: ${monthlyDeletions}/50 deletions this month. At 50, bidding is restricted for 5 days.`}
                    </p>
                </GlassCard>
            )}

            {/* Header / Welcome */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1A1814] via-[#24211B] to-[#151310] border border-white/5 shadow-2xl p-4 sm:p-6 md:p-8 transition-all hover:shadow-gold-500/5 group">
                <div className="absolute top-0 right-0 w-64 h-64 bg-gold-500/5 rounded-full blur-3xl -mr-20 -mt-20 group-hover:bg-gold-500/10 transition-all duration-700" />
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-6">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0" />
                            <span className="text-xs font-bold text-green-400/80 uppercase tracking-widest">{t.dashboard.merchant.home.online}</span>
                        </div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2">{t.dashboard.merchant.home.welcome}</h1>
                        <p className="text-white/40 text-sm max-w-md leading-relaxed">{t.dashboard.merchant.home.welcomeSub}</p>
                        
                        {/* NEW: Administrative Restriction Highlights (2026 UX) */}
                                                {(withdrawalsFrozen || (offerLimit !== -1) || visibilityRestricted || restrictionAlertMessage || isBiddingRestricted) && (
                            <div className="flex flex-wrap gap-3 mt-6">
                                {isBiddingRestricted && (
                                    <button 
                                        onClick={() => onNavigate('marketplace')}
                                        className="px-4 py-2 bg-red-500/20 border border-red-500/30 rounded-xl flex items-center gap-2 animate-pulse hover:bg-red-500/30 transition-all cursor-pointer group/pill"
                                    >
                                        <ShieldAlert size={14} className="text-red-500 group-hover/pill:scale-110 transition-transform" />
                                        <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">{isAr ? 'تقديم العروض مقيّد' : 'Bidding Restricted'}</span>
                                    </button>
                                )}
                                {withdrawalsFrozen && (
                                    <button 
                                        onClick={() => onNavigate('wallet')}
                                        className="px-4 py-2 bg-red-500/20 border border-red-500/30 rounded-xl flex items-center gap-2 animate-pulse hover:bg-red-500/30 transition-all cursor-pointer group/pill"
                                    >
                                        <ShieldAlert size={14} className="text-red-500 group-hover/pill:scale-110 transition-transform" />
                                        <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">{isAr ? 'السحب مجمد إدارياً' : 'Payouts Frozen by Admin'}</span>
                                    </button>
                                )}
                                {offerLimit !== -1 && (
                                    <button 
                                        onClick={() => onNavigate('marketplace')}
                                        className="px-4 py-2 bg-amber-500/20 border border-amber-500/30 rounded-xl flex items-center gap-2 hover:bg-amber-500/30 transition-all cursor-pointer group/pill"
                                    >
                                        <Package size={14} className="text-amber-500 group-hover/pill:scale-110 transition-transform" />
                                        <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">
                                            {isAr ? `حد العروض: ${dailyOfferCount}/${offerLimit}` : `Offer Limit: ${dailyOfferCount}/${offerLimit}`}
                                        </span>
                                    </button>
                                )}
                                {visibilityRestricted && (
                                    <button 
                                        onClick={() => onNavigate('marketplace')}
                                        className="px-4 py-2 bg-blue-500/20 border border-blue-500/30 rounded-xl flex items-center gap-2 hover:bg-blue-500/30 transition-all cursor-pointer group/pill"
                                    >
                                        <Zap size={14} className="text-blue-500 group-hover/pill:scale-110 transition-transform" />
                                        <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">
                                            {isAr ? `الظهور: ${visibilityRate}%` : `Visibility: ${visibilityRate}%`}
                                        </span>
                                    </button>
                                )}

                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Featured Badge Logic */}
            {(() => {
                const storeRating = performance?.rating || 0;
                const totalReviews = merchantStats?.totalReviews ?? 0;
                const isFeatured = isFeaturedMerchantByRules(impactRules, storeRating, totalReviews);
                
                if (!isFeatured) return null;

                return (
                    <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center gap-3 px-6 py-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl w-fit"
                    >
                        <Star size={18} className="text-emerald-400" fill="currentColor" />
                        <span className="text-xs font-black text-emerald-400 uppercase tracking-widest">{t.dashboard.merchant.reviews.featuredStore}</span>
                    </motion.div>
                );
            })()}

            {/* Reputation & Performance Overview [NEW 2026] */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 min-w-0">
                <GlassCard 
                    onClick={() => onNavigate('reviews')}
                    className="lg:col-span-1 p-6 bg-gradient-to-br from-gold-500/10 to-transparent border-gold-500/20 flex flex-col items-center justify-center text-center cursor-pointer group hover:border-gold-500/40 transition-all"
                >
                    <div className="text-[10px] font-black text-gold-500/60 uppercase tracking-[0.2em] mb-3 group-hover:text-gold-500 transition-colors">
                        {isAr ? 'سمعة المتجر' : 'STORE REPUTATION'}
                    </div>
                    <div className="flex items-end gap-1 mb-2">
                        <span className="text-2xl sm:text-3xl md:text-4xl font-black text-white leading-none">{(performance?.rating || 0).toFixed(1)}</span>
                        <span className="text-white/20 font-bold mb-1">/ 5.0</span>
                    </div>
                    <div className="flex gap-0.5 mb-4">
                        {[1, 2, 3, 4, 5].map(s => (
                            <Star 
                                key={s} 
                                size={14} 
                                fill={s <= Math.round(performance?.rating || 0) ? "currentColor" : "none"} 
                                className={s <= Math.round(performance?.rating || 0) ? "text-gold-500 drop-shadow-[0_0_8px_rgba(234,179,8,0.4)]" : "text-white/10"} 
                            />
                        ))}
                    </div>
                    <div className="px-4 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/20 text-[10px] font-black text-gold-500 uppercase tracking-widest group-hover:bg-gold-500 group-hover:text-black transition-all">
                        {isAr ? 'عرض كل التقييمات' : 'VIEW ALL REVIEWS'}
                    </div>
                </GlassCard>

                <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
                    {statsCards.map((stat) => (
                        <GlassCard
                            key={stat.key}
                            onClick={() => setHomeFilter(stat.key)}
                            className={`p-5 flex flex-col justify-between h-32 hover:border-gold-500/30 transition-all group cursor-pointer ${
                                homeFilter === stat.key ? 'border-gold-500/40 ring-1 ring-gold-500/20' : ''
                            }`}
                        >
                            <div className="flex justify-between items-start">
                                <div className={`p-2.5 rounded-xl ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform duration-300`}>
                                    <stat.icon size={20} />
                                </div>
                            </div>
                            <div>
                                <div className="text-2xl font-bold text-white mb-1">{stat.value}</div>
                                <div className="text-[11px] text-white/40 font-medium uppercase tracking-wider">{stat.label}</div>
                            </div>
                        </GlassCard>
                    ))}
                </div>
            </div>

            {/* Status filter chips */}
            <div className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                    <span className="text-xs font-bold text-white/40 uppercase tracking-wider">
                        {isAr ? 'حسب الحالة' : 'By status'}
                    </span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar px-1">
                    {filterChips.map((chip) => (
                        <button
                            key={chip.key}
                            type="button"
                            onClick={() => setHomeFilter(chip.key)}
                            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all whitespace-nowrap ${
                                homeFilter === chip.key
                                    ? 'bg-gold-500 text-black border-gold-400 shadow-[0_0_14px_rgba(196,169,92,0.45)]'
                                    : 'bg-white/5 text-white/70 border-white/10 hover:border-gold-500/40 hover:text-gold-300'
                            }`}
                        >
                            {chip.label} ({chip.count})
                        </button>
                    ))}
                </div>
            </div>

            <MerchantShippingPayAlert
                cases={resolutionCases}
                onNavigate={(path, id) => onNavigate(path as any, id as any)}
            />

            {/* System Notifications / Alerts (Conditional) */}
            {activeAlerts.length > 0 && (
                <div className="space-y-4">
                    <h3 className="text-white font-bold flex items-center gap-2 text-sm uppercase tracking-widest px-1">
                        <ShieldAlert size={16} className="text-red-500" />
                        {t.dashboard.merchant.alerts.urgent}
                    </h3>
                    <div className="grid md:grid-cols-2 gap-4">
                        {activeAlerts.map((alert, idx) => (
                            <motion.div 
                                key={idx}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                onClick={alert.onClick}
                                className={`p-4 rounded-2xl border flex items-start gap-4 hover:-translate-y-0.5 transition-all duration-300 ${
                                    alert.onClick ? 'cursor-pointer' : ''
                                } ${
                                    alert.type === 'error' 
                                        ? 'bg-red-500/5 border-red-500/30 shadow-[0_0_30px_rgba(239,68,68,0.15)] hover:border-red-500/50 hover:bg-red-500/10' 
                                        : 'bg-yellow-500/5 border-yellow-500/30 shadow-[0_0_30px_rgba(234,179,8,0.1)] hover:border-yellow-500/50 hover:bg-yellow-500/10'
                                }`}
                            >
                                <div className={`p-2 rounded-xl ${alert.type === 'error' ? 'bg-red-500/10 text-red-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                                    <alert.icon size={20} />
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-bold text-sm text-white mb-1">{alert.title}</h4>
                                    <p className="text-xs text-white/50 leading-relaxed">{alert.msg}</p>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            )}

            {/* Main Content Grid: Live Tracking & Offers Summary */}
            <div className="grid lg:grid-cols-3 gap-8">
                
                {/* Left Side: Live Tracking (Col Span 2) */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-lg font-bold text-white flex items-center gap-3">
                            <span className="w-1.5 h-6 bg-gold-500 rounded-full" />
                            {t.dashboard.merchant.marketplace.activeOffers}
                        </h3>
                    </div>

                    {activeListOrders.length > 0 ? (
                        <div className="max-h-[min(70vh,760px)] overflow-y-auto overscroll-contain custom-scrollbar space-y-4 pe-1">
                            {activeListOrders.slice(0, visibleCount).map((order) => (
                                <MerchantActiveOrderCard
                                    key={order.id}
                                    order={order}
                                    isAr={isAr}
                                    onNavigate={onNavigate}
                                    t={t}
                                />
                            ))}
                            {activeListOrders.length > visibleCount && (
                                <button
                                    type="button"
                                    onClick={() => setVisibleCount((c) => c + 10)}
                                    className="w-full py-3 rounded-xl bg-gold-500/10 text-gold-500 font-bold text-sm hover:bg-gold-500 hover:text-black transition-all border border-gold-500/20"
                                >
                                    {isAr
                                        ? `عرض المزيد (${activeListOrders.length - visibleCount})`
                                        : `Show more (${activeListOrders.length - visibleCount})`}
                                </button>
                            )}
                        </div>
                    ) : (
                        <GlassCard className="p-6 sm:p-12 flex flex-col items-center justify-center text-center opacity-50 grayscale">
                            <ListChecks size={48} className="text-white/10 mb-4" />
                            <p className="text-white/60 font-medium">{t.dashboard.merchant.marketplace.noActiveOffers}</p>
                        </GlassCard>
                    )}

                    {/* Offers Summary (KPIs Row Replacement) */}
                    <div className="space-y-4 pt-4">
                        <h3 className="text-sm font-bold text-white/40 uppercase tracking-[0.2em] px-1">{t.dashboard.merchant.kpi.offersSummary}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {summaryCards.map((card, idx) => (
                                <GlassCard key={idx} className="p-6 bg-white/[0.02] border-white/5 hover:border-gold-500/20 transition-all group">
                                    <div className="flex items-center gap-4">
                                        <div className={`p-3 rounded-2xl bg-white/5 ${card.color} group-hover:scale-110 transition-transform`}>
                                            <card.icon size={24} />
                                        </div>
                                        <div>
                                            <div className="text-2xl font-bold text-white mb-0.5">{card.value}</div>
                                            <div className="text-[10px] text-white/40 font-bold uppercase tracking-wider">{card.label}</div>
                                        </div>
                                    </div>
                                </GlassCard>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Side: Recent Activity (Right Sidebar pattern) */}
                <div className="space-y-6">
                    <GlassCard className="h-full flex flex-col min-h-[500px] border-white/5 shadow-2xl">
                        <div className="p-6 border-b border-white/5 flex justify-between items-center">
                            <h3 className="font-bold text-white flex items-center gap-2">
                                <Activity size={18} className="text-gold-500" />
                                {t.dashboard.dashboardHome.headers.recentActivity}
                            </h3>
                            <button onClick={() => onNavigate('active-orders')} className="text-xs text-gold-500 hover:text-gold-400 transition-colors">
                                {t.common.viewAll}
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                            {filteredActivityOrders.length === 0 ? (
                                <div className="flex flex-col items-center justify-center text-white/10 space-y-3 py-20">
                                    <Activity size={40} />
                                    <span className="text-sm font-medium">{t.common.noData}</span>
                                </div>
                            ) : (
                                filteredActivityOrders
                                    .slice(0, 8)
                                    .map((order, i) => {
                                        const getStatusLabel = (status: string) => getMerchantStatusLabel(status, isAr);

                                        const getStatusColor = (status: string) => {
                                            if (isMerchantNegotiating(status)) return 'bg-yellow-500';
                                            if (isMerchantInProgress(status)) return 'bg-orange-500';
                                            if (isMerchantCompleted(status)) return 'bg-green-500';
                                            if (isMerchantMarketplaceOpen(status)) return 'bg-gold-500';
                                            return 'bg-gray-500';
                                        };

                                        return (
                                            <motion.div 
                                                key={order.id || i}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: i * 0.1 }}
                                                onClick={() => onNavigate('explore-offer', order.id)}
                                                className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-gold-500/20 transition-all cursor-pointer group/item relative overflow-hidden"
                                            >
                                                <div className="flex justify-between items-start mb-3">
                                                    <div className="min-w-0">
                                                        <h5 className="text-sm font-bold text-white truncate group-hover/item:text-gold-500 transition-colors uppercase tracking-tight">{order.car}</h5>
                                                        <p className="text-[10px] text-white/40 truncate mt-0.5">{order.part}</p>
                                                    </div>
                                                    <span className="text-[9px] font-mono text-white/20">{order.date}</span>
                                                </div>

                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${getStatusColor(order.status)}`} />
                                                        <span className="text-[11px] font-bold text-white/60">
                                                            {getStatusLabel(order.status)}
                                                        </span>
                                                    </div>
                                                    <div className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-bold text-white/40 border border-white/5">
                                                        {order.offersCount && order.offersCount > 0 ? order.offersCount : order.offers?.length || 0} {language === 'ar' ? 'عروض' : 'Offers'}
                                                    </div>
                                                </div>
                                            </motion.div>
                                        );
                                    })
                            )}
                        </div>

                        <div className="p-6 bg-white/[0.02] border-t border-white/5">
                            <button 
                                onClick={() => onNavigate('my-offers')}
                                className="w-full py-3 rounded-xl bg-gold-500/10 text-gold-500 font-bold text-sm hover:bg-gold-500 hover:text-black transition-all border border-gold-500/20 shadow-lg"
                            >
                                {t.dashboard.merchant.marketplace.viewOffersHistory}
                            </button>
                        </div>
                    </GlassCard>
                </div>

            </div>
        </div>
    );
};
