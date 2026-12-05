import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { waybillsApi } from './../../../services/api/waybills';
import { useLanguage } from './../../../contexts/LanguageContext';
import { Printer, ChevronDown, ChevronUp, Truck, ShieldAlert, Download, Plus, X, Loader2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { excelApi } from './../../../services/api/excel';
import { GlassCard } from './../../ui/GlassCard';
import { supabase } from '../../../services/supabase';
import { ShipmentBatchCard, type ShipmentBatchSummary } from './ShipmentBatchCard';

interface OrderWaybillsPanelProps {
    orderId: string;
    orderStatus: string;
    role: 'ADMIN' | 'SUPER_ADMIN' | 'MERCHANT' | 'CUSTOMER';
    initialData?: any[];
    requestType?: string;
    orderNumber?: string;
    offers?: Array<{ id: string; orderPartId?: string; partName?: string; fulfillmentStatus?: string; status?: string }>;
    shipmentBatches?: ShipmentBatchSummary[];
    onRefreshOrder?: () => void | Promise<void>;
}

export const OrderWaybillsPanel: React.FC<OrderWaybillsPanelProps> = ({
    orderId,
    orderStatus,
    role,
    initialData,
    requestType,
    orderNumber,
    offers = [],
    shipmentBatches = [],
    onRefreshOrder,
}) => {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const isRTL = isAr;
    const [waybills, setWaybills] = useState<any[]>(initialData && initialData.length > 0 ? initialData : []);
    const [isLoading, setIsLoading] = useState(true);

    const [isPrinting, setIsPrinting] = useState(false);
    const [activeWaybill, setActiveWaybill] = useState<any | null>(null);
    const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
    const [error, setError] = useState<string | null>(null);
    const [isExporting, setIsExporting] = useState<string | null>(null);
    const [issueOpen, setIssueOpen] = useState(false);
    const [issueMode, setIssueMode] = useState<'per_part' | 'single_batch'>('single_batch');
    const [selectedOfferIds, setSelectedOfferIds] = useState<string[]>([]);
    const [issuing, setIssuing] = useState(false);

    const isGrouped = String(requestType || '').toLowerCase() === 'multiple';
    const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
    const isMerchantView = ['MERCHANT', 'VENDOR'].includes(String(role || '').toUpperCase());

    const eligibleOffers = useMemo(
        () =>
            offers.filter(
                (o) =>
                    String(o.status || '').toLowerCase() === 'accepted' &&
                    ['VERIFICATION_SUCCESS', 'READY_FOR_SHIPPING', 'SHIPPED'].includes(
                        String(o.fulfillmentStatus || '').toUpperCase(),
                    ),
            ),
        [offers],
    );

    const fetchWaybills = async () => {
        try {
            const res = await waybillsApi.getByOrder(orderId);
            const list = Array.isArray(res.waybills) ? res.waybills : [];
            setWaybills(list);
            setError(null);
        } catch (err: any) {
            console.error('Failed to fetch waybills:', err);
            setError(err.response?.data?.message || 'Failed to load waybills');
        } finally {
            setIsLoading(false);
        }
    };

    const toggleCollapse = (id: string) => {
        setCollapsedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    useEffect(() => {
        // Always fetch fresh data from backend to ensure accuracy.
        // initialData is only used as an optimistic pre-fill.
        fetchWaybills();

        // Subscribe to realtime insert events for this order's waybills
        const channel = supabase
            .channel(`waybills:order:${orderId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'shipping_waybills',
                    filter: `order_id=eq.${orderId}`
                },
                () => {
                    // Refetch when a new waybill arrives
                    fetchWaybills();
                }
            )
            .subscribe();

        const onShipmentUpdated = (e: Event) => {
            const detail = (e as CustomEvent<{ orderId?: string }>).detail;
            if (detail?.orderId && String(detail.orderId) === String(orderId)) {
                fetchWaybills();
            }
        };
        window.addEventListener('shipment-updated', onShipmentUpdated);

        return () => {
            supabase.removeChannel(channel);
            window.removeEventListener('shipment-updated', onShipmentUpdated);
        };
    }, [orderId]);

    const handlePrint = (wb: any) => {
        setActiveWaybill(wb);
        setIsPrinting(true);
        setTimeout(() => {
            window.print();
            setIsPrinting(false);
            setActiveWaybill(null);
        }, 300);
    };

    const handleIssueWaybills = async () => {
        setIssuing(true);
        setError(null);
        try {
            const ids =
                selectedOfferIds.length > 0
                    ? selectedOfferIds
                    : eligibleOffers.map((o) => o.id);
            await waybillsApi.issueForOrder(orderId, {
                mode: issueMode,
                offerIds: ids,
            });
            setIssueOpen(false);
            setSelectedOfferIds([]);
            await fetchWaybills();
            await onRefreshOrder?.();
        } catch (err: any) {
            const raw = err?.response?.data?.message;
            setError(Array.isArray(raw) ? raw.join(' · ') : raw || err.message);
        } finally {
            setIssuing(false);
        }
    };

    const handleExportExcel = async (wb: any) => {
        try {
            setIsExporting(wb.id);
            // We pass the orderId to export all waybills for this order, or we could customize backend for single waybill.
            // For now, exporting waybills for the order is consistent with the backend logic created.
            await excelApi.downloadWaybills(orderId);
        } catch (err) {
            console.error('Export failed:', err);
        } finally {
            setIsExporting(null);
        }
    };

    if (isLoading) {
        return <div className="text-white/50 text-center py-8">{isAr ? 'جاري التحميل...' : 'Loading...'}</div>;
    }

    // Shared Visual Content for Screen/Print
    const WaybillVisualContent: React.FC<{ wb: any, isPrint?: boolean }> = ({ wb, isPrint = false }) => {
        const isReturn = wb.waybillNumber?.startsWith('RTN');
        const qrData = `E-Tashleh|WB|${wb.waybillNumber}|Order:${wb.orderId}`;
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrData)}`;

        // 2026 Dynamic Color Palette (Blue for Returns, Gold for Shipping)
        const themeColor = isReturn ? 'cyan' : 'amber';
        const themeHex = isReturn ? '#06b6d4' : '#f59e0b';
        const sellerCompany =
            String(wb.storeCommercialName || wb.storeName || '').trim() ||
            (isAr ? 'متجر غير محدد' : 'Unknown store');
        const sellerLicense = String(wb.storeLicenseNumber || '').trim();
        const sellerStoreId = String(wb.storeCode || '').trim();
        const resolvedOrderNumber = String(wb.orderNumber || orderNumber || '').trim();
        const waybillFooterAr =
            `هذه الشحنة تخص عملية بيع تمت من التاجر ${sellerCompany}، وتم تنسيق الطلب عبر E-TASHLEH`;
        const waybillFooterEn =
            `This shipment belongs to a sale completed by merchant ${sellerCompany}; the order was coordinated through E-TASHLEH`;

        return (
            <div className={`${isPrint ? 'bg-white text-black p-8' : 'bg-white/5 text-white p-4 sm:p-6 md:p-8'} relative overflow-hidden transition-all duration-500 min-w-0`}>
                <div className={`flex flex-col sm:flex-row justify-between items-start gap-4 sm:gap-6 mb-6 sm:mb-8 border-b ${isPrint ? 'border-gray-200' : 'border-white/10'} pb-4 sm:pb-6 relative z-10`}>
                    <div className="min-w-0">
                        <h2 className={`text-lg sm:text-2xl font-black tracking-tighter uppercase leading-tight ${isPrint ? 'text-black' : 'text-white'}`}>
                            {isAr ? (isReturn ? 'بوليصة إرجاع' : 'بوليصة شحن') : (isReturn ? 'RETURN WAYBILL' : 'SHIPPING WAYBILL')}
                        </h2>
                        {!isReturn && (
                            <p className={`${isPrint ? 'text-gray-600' : 'text-amber-500/80'} text-[11px] sm:text-xs font-black mt-1 tracking-wide break-words`}>
                                {isAr ? `شركة ${sellerCompany}` : `Company: ${sellerCompany}`}
                            </p>
                        )}
                    </div>
                    <div className="text-center sm:text-end shrink-0 self-center sm:self-start">
                        <img src={qrUrl} alt="QR Code" className={`w-20 h-20 sm:w-24 sm:h-24 border ${isPrint ? 'border-gray-200' : 'border-white/10'} p-1 bg-white mx-auto`} />
                        <div className={`font-mono text-[10px] font-black mt-2 text-center break-all max-w-[7rem] sm:max-w-none ${isPrint ? 'text-gray-800' : (isReturn ? 'text-cyan-500' : 'text-amber-500/70')}`}>{wb.waybillNumber}</div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-12 mb-6 sm:mb-8 relative z-10">
                    <div className="space-y-4 min-w-0">
                        <div>
                            <h3 className={`text-[10px] font-black uppercase tracking-[0.2em] mb-3 ${isPrint ? 'text-gray-400 border-gray-100' : `text-${themeColor}-500/40 border-${themeColor}-500/10`} border-b pb-1`}>
                                {isAr ? 'المرسِل (From)' : 'Sender (From)'}
                            </h3>

                            {isReturn ? (
                                <div className={`font-black text-lg sm:text-xl tracking-tighter break-words ${isPrint ? 'text-black' : 'text-white'}`}>
                                    {wb.senderName || 'Customer'}
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    <div className={`font-black text-lg sm:text-xl tracking-tighter break-words ${isPrint ? 'text-black' : 'text-white'}`}>
                                        {isAr ? `شركة ${sellerCompany}` : sellerCompany}
                                    </div>
                                    {sellerLicense && (
                                        <div className={`text-sm font-semibold break-words ${isPrint ? 'text-gray-700' : 'text-white/70'}`}>
                                            {isAr ? 'رخصة تجارية:' : 'Commercial License:'}{' '}
                                            <span className={`font-mono ${isPrint ? '' : 'text-amber-500'}`}>{sellerLicense}</span>
                                        </div>
                                    )}
                                    {sellerStoreId && (
                                        <div className={`text-sm font-semibold break-all ${isPrint ? 'text-gray-700' : 'text-white/70'}`}>
                                            {isAr ? 'المعرّف بالمنصة:' : 'Platform Store ID:'}{' '}
                                            <span className="font-mono">#{sellerStoreId}</span>
                                        </div>
                                    )}
                                    {resolvedOrderNumber && (
                                        <div className={`text-sm font-semibold break-all ${isPrint ? 'text-gray-700' : 'text-white/70'}`}>
                                            {isAr ? 'رقم الطلب:' : 'Order #:'}{' '}
                                            <span className="font-mono">{resolvedOrderNumber}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Detailed Logistics Metadata (2026 Schema) */}
                            {(wb.senderPhone || wb.senderCity) && (
                                <>
                                    <div className={`text-sm font-bold mt-2 break-all ${isPrint ? 'text-gray-700' : 'text-white/70'}`}>
                                        {wb.senderPhone}
                                    </div>
                                    <div className={`text-xs font-black mt-1 uppercase tracking-wider break-words ${isPrint ? 'text-gray-800' : `text-${themeColor}-500`}`}>
                                        {wb.senderCity}{wb.senderCity && wb.senderCountry ? ', ' : ''}{wb.senderCountry}
                                    </div>
                                    <div className={`text-xs mt-2 leading-relaxed max-w-xs break-words ${isPrint ? 'text-gray-600' : 'text-white/40'}`}>
                                        {wb.senderAddress}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                    
                    <div className="space-y-4 text-start md:text-end min-w-0">
                        <div>
                            <h3 className={`text-[10px] font-black uppercase tracking-[0.2em] mb-3 ${isPrint ? 'text-gray-400 border-gray-100' : `text-${themeColor}-500/40 border-${themeColor}-500/10`} border-b pb-1`}>
                                {isAr ? 'المرسَل إليه (To)' : 'Recipient (To)'}
                            </h3>
                            
                            {/* Platform Branding for Return Journey */}
                            {isReturn && (
                                <div className={`text-[10px] font-black text-gold-500/80 uppercase tracking-[0.3em] mb-2`}>
                                    E-TASHLEH.NET MARKETPLACE
                                </div>
                            )}

                            <div className={`font-black text-lg sm:text-xl tracking-tighter break-words ${isPrint ? 'text-black' : 'text-white'}`}>
                                {wb.recipientName || (isAr ? 'عميل منصة إي-تشليح' : 'E-Tashleh Customer')}
                            </div>
                            {isMerchantView && !isReturn ? (
                                <div className={`text-xs mt-2 leading-relaxed md:ms-auto max-w-xs break-words ${isPrint ? 'text-gray-600' : 'text-white/40'}`}>
                                    {isAr
                                        ? 'بيانات التواصل والعنوان محمية من المنصة'
                                        : 'Contact details and address are protected by the platform'}
                                </div>
                            ) : (
                                <>
                                    {wb.recipientPhone && (
                                        <div className={`text-sm font-bold mt-1 font-mono break-all ${isPrint ? 'text-gray-700' : 'text-white/60'}`}>
                                            {wb.recipientPhone}
                                        </div>
                                    )}
                                    {(wb.recipientCity || wb.recipientCountry) && (
                                        <div className={`text-xs font-black mt-1 uppercase tracking-wider break-words ${isPrint ? 'text-gray-800' : `text-${themeColor}-500`}`}>
                                            {[wb.recipientCity, wb.recipientCountry].filter(Boolean).join(', ')}
                                        </div>
                                    )}
                                    {wb.recipientAddress && (
                                        <div className={`text-xs mt-2 leading-relaxed md:ms-auto max-w-xs break-words ${isPrint ? 'text-gray-600' : 'text-white/40'}`}>
                                            {wb.recipientAddress}
                                        </div>
                                    )}
                                </>
                            )}
                            <div className="flex flex-wrap gap-2 mt-4 md:justify-end">
                                {wb.customerCode && (
                                    <div className={`text-[10px] uppercase font-black px-3 py-1 rounded-lg break-all ${isPrint ? 'bg-gray-100 text-gray-700' : 'bg-white/5 text-white/30 border border-white/5'}`}>
                                        {isAr ? 'معرف العميل' : 'Client Node ID'}: {wb.customerCode}
                                    </div>
                                )}
                                {isReturn && wb.storeCode && (
                                    <div className={`text-[10px] uppercase font-black px-3 py-1 rounded-lg break-all ${isPrint ? 'bg-gray-100 text-gray-700' : 'bg-gold-500/10 text-gold-500/70 border border-gold-500/20'}`}>
                                        {isAr ? 'كود المتجر' : 'Store Code'}: {wb.storeCode}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className={`border rounded-xl overflow-hidden relative z-10 ${isPrint ? 'border-gray-200' : 'border-white/10 shadow-2xl'}`}>
                    <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[280px]">
                        <thead className={isPrint ? 'bg-gray-50 border-b border-gray-200' : 'bg-white/5 border-b border-white/10'}>
                            <tr>
                                <th className={`py-3 px-3 sm:px-4 text-[10px] font-black uppercase tracking-widest ${isPrint ? 'text-gray-500' : 'text-white/40'} ${isAr ? 'text-right' : 'text-left'}`}>
                                {isAr ? 'الصنف والتفاصيل' : 'Item Description'}
                                </th>
                                <th className={`py-3 px-3 sm:px-4 text-center text-[10px] font-black uppercase tracking-widest ${isPrint ? 'text-gray-500' : 'text-white/40'}`}>Qty</th>
                                <th className={`py-3 px-3 sm:px-4 ${isAr ? 'text-left' : 'text-right'} text-[10px] font-black uppercase tracking-widest ${isPrint ? 'text-gray-500' : 'text-white/40'}`}>
                                    {isAr ? 'القيمة' : 'Value'} ({wb.currency})
                                </th>
                            </tr>
                        </thead>
                        <tbody className={`divide-y ${isPrint ? 'divide-gray-100' : 'divide-white/5'}`}>
                            <tr>
                                <td className={`py-4 sm:py-5 px-3 sm:px-4 ${isAr ? 'text-right' : 'text-left'}`}>
                                    <div className={`font-black text-sm sm:text-base break-words ${isPrint ? 'text-black' : 'text-white'}`}>{wb.partName}</div>
                                    <div className={`text-xs mt-1 font-medium break-words ${isPrint ? 'text-gray-500' : 'text-white/30'}`}>{wb.partDescription || 'Auto part / قطع غيار'}</div>
                                </td>
                                <td className={`py-4 sm:py-5 px-3 sm:px-4 text-center font-mono font-black ${isPrint ? 'text-gray-700' : 'text-white/50'}`}>1</td>
                                <td className={`py-4 sm:py-5 px-3 sm:px-4 ${isAr ? 'text-left' : 'text-right'} font-mono font-black whitespace-nowrap ${isPrint ? 'text-black' : `text-${themeColor}-500`}`}>
                                    {Number(wb.finalPrice).toLocaleString()}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    </div>

                    {/* 2026 Dedicated Logistics Band: Round-trip Shipping */}
                    {Number(wb.shippingRefund) > 0 && (
                        <div className={`p-3 sm:p-4 border-t border-dashed ${isPrint ? 'border-gray-300 bg-gray-50/50' : 'border-white/10 bg-cyan-500/5'} flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2`}>
                            <div className="flex items-center gap-3 min-w-0">
                                <Truck size={16} className={`shrink-0 ${isPrint ? 'text-gray-600' : 'text-cyan-400'}`} />
                                <div className="min-w-0">
                                    <div className={`text-[11px] font-black uppercase tracking-widest ${isPrint ? 'text-black' : 'text-cyan-400'}`}>
                                        {isAr ? 'الشحن ذهاباً وإياباً' : 'Round-trip Shipping'}
                                    </div>
                                    <div className={`text-[9px] font-medium ${isPrint ? 'text-gray-500' : 'text-white/30'}`}>
                                        {isAr ? 'رسوم لوجستية إضافية متفق عليها' : 'Additional agreed logistics fees'}
                                    </div>
                                </div>
                            </div>
                            <div className={`font-mono font-black text-sm shrink-0 ${isPrint ? 'text-black' : 'text-cyan-400'}`}>
                                {Number(wb.shippingRefund).toLocaleString()} {wb.currency}
                            </div>
                        </div>
                    )}

                    <div className={`p-3 sm:p-4 flex justify-between items-center ${isPrint ? 'bg-gray-50 border-t border-gray-200' : 'bg-white/5 border-t border-white/5'}`}>
                        <div className={`text-[10px] font-bold uppercase tracking-widest ${isPrint ? 'text-gray-400' : 'text-white/20'}`}>
                            {isAr ? 'تاريخ الإصدار' : 'Issue Date'}: {new Date(wb.issuedAt).toLocaleDateString()}
                        </div>
                    </div>
                </div>

                {!isReturn && (
                    <div className={`mt-6 pt-4 border-t relative z-10 text-center ${isPrint ? 'border-gray-200' : 'border-white/10'}`}>
                        <p className={`text-[11px] sm:text-xs leading-relaxed font-medium max-w-2xl mx-auto ${isPrint ? 'text-gray-600' : 'text-white/50'}`}>
                            {isAr ? waybillFooterAr : waybillFooterEn}
                        </p>
                    </div>
                )}

                <div className="mt-6 flex justify-center relative z-10">
                    <img
                        src="/logo.png"
                        alt="E-Tashleh"
                        className={`w-14 h-14 sm:w-16 sm:h-16 object-contain ${isPrint ? 'filter invert' : ''}`}
                    />
                </div>
            </div>
        );
    };

    const WaybillPrintStyles = () => (
        <style dangerouslySetInnerHTML={{ __html: `
            @media print {
                html, body {
                    height: auto !important; 
                    margin: 0 !important; 
                    padding: 0 !important; 
                    background: white !important;
                    overflow: visible !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
                
                /* Hide everything naturally rendered by the app */
                body > *:not(#special-waybill-print-container) {
                    display: none !important;
                }

                #special-waybill-print-container {
                    display: block !important;
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 15mm !important;
                    background: white !important;
                    color: black !important;
                    break-inside: avoid !important;
                    page-break-inside: avoid !important;
                }
                
                @page {
                    size: A4 portrait;
                    margin: 0 !important;
                }
            }
        `}} />
    );

    return (
        <>
            <WaybillPrintStyles />

            {/* Print Container: Only rendered/visible during printing */}
            {isPrinting && activeWaybill && (
                <div id="special-waybill-print-container" className="hidden print:block">
                    <WaybillVisualContent wb={activeWaybill} isPrint={true} />
                </div>
            )}

            {!isPrinting && (
                <div className="space-y-5 sm:space-y-6 animate-in fade-in slide-in-from-bottom-4 min-w-0">
                    {String(orderStatus || '').toUpperCase() === 'REFUNDED' && (
                        <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/10 px-4 sm:px-5 py-3.5 sm:py-4 flex items-start gap-3">
                            <ShieldAlert className="text-indigo-300 shrink-0 mt-0.5" size={18} />
                            <div className="min-w-0">
                                <p className="text-sm font-black text-indigo-200 uppercase tracking-wider">
                                    {isAr ? 'طلب مسترد — تنويه على البوليصة' : 'Refunded order — waybill notice'}
                                </p>
                                <p className="text-xs text-white/50 font-bold mt-1 leading-relaxed">
                                    {isAr
                                        ? 'تم استرداد أموال هذا الطلب. بوليصة الشحن الأصلية تبقى سجلاً تاريخياً مع حالة الطلب «تم الاسترداد».'
                                        : 'Funds for this order were refunded. The original shipping waybill remains a historical record under order status Refunded.'}
                                </p>
                            </div>
                        </div>
                    )}
                    {isGrouped && shipmentBatches.length > 0 && (
                        <div className="space-y-3">
                            <h4 className="text-sm font-bold text-white/60 uppercase tracking-wider">
                                {isAr ? 'دفعات الشحن (حسب اختيار العميل)' : 'Shipment batches (customer selection)'}
                            </h4>
                            {shipmentBatches.map((batch) => (
                                <ShipmentBatchCard
                                    key={batch.shipmentId}
                                    batch={batch}
                                    orderNumber={orderNumber}
                                    isAr={isAr}
                                />
                            ))}
                        </div>
                    )}

                    {isAdmin && isGrouped && eligibleOffers.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setIssueOpen(true);
                                    setSelectedOfferIds(eligibleOffers.map((o) => o.id));
                                    setIssueMode('single_batch');
                                }}
                                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-sm font-bold hover:bg-amber-500/30"
                            >
                                <Plus size={16} />
                                {isAr ? 'إصدار بوليصة مجمعة' : 'Issue grouped waybill'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setIssueOpen(true);
                                    setSelectedOfferIds([]);
                                    setIssueMode('per_part');
                                }}
                                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/20 text-white/70 text-sm font-bold hover:bg-white/10"
                            >
                                <Plus size={16} />
                                {isAr ? 'إصدار لكل قطعة' : 'Issue per part'}
                            </button>
                        </div>
                    )}

                    {issueOpen && isAdmin && (
                        <GlassCard className="p-4 border border-amber-500/30 space-y-4">
                            <div className="flex justify-between items-center">
                                <h4 className="font-bold text-white">
                                    {isAr ? 'إصدار بوليصة يدوي' : 'Manual waybill issuance'}
                                </h4>
                                <button type="button" onClick={() => setIssueOpen(false)} className="text-white/40 hover:text-white">
                                    <X size={18} />
                                </button>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIssueMode('single_batch')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${issueMode === 'single_batch' ? 'bg-amber-500/30 border-amber-500/50 text-amber-100' : 'border-white/10 text-white/50'}`}
                                >
                                    {isAr ? 'بوليصة واحدة' : 'Single waybill'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIssueMode('per_part')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${issueMode === 'per_part' ? 'bg-amber-500/30 border-amber-500/50 text-amber-100' : 'border-white/10 text-white/50'}`}
                                >
                                    {isAr ? 'لكل قطعة' : 'Per part'}
                                </button>
                            </div>
                            <div className="space-y-2 max-h-40 overflow-y-auto">
                                {eligibleOffers.map((o) => (
                                    <label key={o.id} className="flex items-center gap-2 text-sm text-white/80 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={selectedOfferIds.includes(o.id)}
                                            onChange={() =>
                                                setSelectedOfferIds((prev) =>
                                                    prev.includes(o.id)
                                                        ? prev.filter((id) => id !== o.id)
                                                        : [...prev, o.id],
                                                )
                                            }
                                            className="rounded border-white/20"
                                        />
                                        <span>{o.partName || o.id.slice(0, 8)}</span>
                                    </label>
                                ))}
                            </div>
                            <button
                                type="button"
                                disabled={issuing || (issueMode === 'single_batch' && selectedOfferIds.length === 0)}
                                onClick={handleIssueWaybills}
                                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {issuing ? <Loader2 size={18} className="animate-spin" /> : null}
                                {isAr ? 'تأكيد الإصدار' : 'Confirm issue'}
                            </button>
                        </GlassCard>
                    )}

                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-center gap-2">
                            <ShieldAlert size={18} />
                            <span>{error}</span>
                        </div>
                    )}

                    {waybills.length === 0 ? (
                        <div className="text-center py-12 bg-white/5 border border-white/10 rounded-2xl">
                            <Truck size={48} className="mx-auto mb-4 text-white/20" />
                            <h3 className="text-xl font-bold text-white mb-2">
                                {isAr ? 'لا توجد بوليصات شحن' : 'No Shipping Waybills Found'}
                            </h3>
                            <p className="text-white/50 mb-6 max-w-md mx-auto">
                                {isGrouped
                                    ? isAr
                                        ? 'للطلبات المجمعة تُصدر البوليصة عند طلب الشحن من سلة التجميع (قطعة أو أكثر معاً) أو تلقائياً بعد 7 أيام.'
                                        : 'For grouped orders, waybills are issued when you ship from the assembly cart (one or more parts together) or automatically after 7 days.'
                                    : isAr
                                      ? 'لم يتم إصدار بوليصات الشحن بعد. للطلب المفرد تُصدر تلقائياً بعد اعتماد التوثيق.'
                                      : 'No waybills yet. Single-part orders get a waybill automatically after verification approval.'}
                            </p>
                            
                            {!isGrouped && ['VERIFICATION_SUCCESS', 'READY_FOR_SHIPPING'].includes(orderStatus) && (
                                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-sm font-bold">
                                    <Truck size={16} />
                                    <span>
                                        {isAr
                                            ? 'سيصدر النظام البوليصة تلقائياً بعد اعتماد التوثيق.'
                                            : 'The system will issue the waybill automatically after verification approval.'}
                                    </span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4 sm:space-y-6">
                            <h3 className="text-sm sm:text-lg font-black text-white flex items-center gap-2 sm:gap-3 uppercase tracking-wider sm:tracking-widest text-cyan-500/80">
                                <Truck className="text-cyan-500 shrink-0" size={20} />
                                <span className="leading-snug">{isAr ? 'بوليصات الشحن الموثقة (2026)' : 'Verified Shipping Waybills'}</span>
                            </h3>
                            
                            <div className="grid gap-4 sm:gap-6">
                                {Array.isArray(waybills) && waybills.map((wb, idx) => (
                                    <GlassCard key={wb.id} className="p-0 overflow-hidden relative border-white/10 group min-w-0">
                                        {/* Action Header */}
                                        <div className="p-3 sm:p-4 border-b border-white/10 bg-white/5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-black border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)] shrink-0 text-sm">
                                                    {idx + 1}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-black uppercase tracking-widest text-white/30">{isAr ? 'رقم التتبع' : 'Tracking ID'}</div>
                                                    <div className="font-mono font-black text-white tracking-tighter text-sm sm:text-base break-all">{wb.waybillNumber}</div>
                                                    {wb.partNames?.length > 1 && (
                                                        <p className="text-[10px] text-blue-300/80 mt-0.5 break-words">
                                                            {isAr ? 'قطع:' : 'Parts:'}{' '}
                                                            {wb.partNames.join(isAr ? ' · ' : ', ')}
                                                        </p>
                                                    )}
                                                    {wb.batchSize > 1 && !wb.partNames?.length && (
                                                        <p className="text-[10px] text-blue-300/80 mt-0.5">
                                                            {isAr
                                                                ? `دفعة مجمعة (${wb.batchSize})`
                                                                : `Grouped batch (${wb.batchSize})`}
                                                        </p>
                                                    )}
                                                </div>
                                                {wb.id && (
                                                    <div className="ms-auto sm:ms-2 p-1.5 bg-white rounded-lg shrink-0" title={isAr ? 'امسح لفتح البوليصة' : 'Scan to open waybill'}>
                                                        <QRCodeSVG
                                                            value={`https://e-tashleh.net/waybill/${wb.id}`}
                                                            size={56}
                                                            level="M"
                                                            includeMargin={false}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                                {wb.shipments?.[0] && (
                                                    <div className="me-auto sm:me-2 sm:ms-0 flex flex-col items-start sm:items-end">
                                                        <span className="text-[8px] text-cyan-500 font-black uppercase tracking-widest">{isAr ? 'دفعة الشحن' : 'Shipping Batch'}</span>
                                                        <span className="text-[10px] text-white/50 font-mono">#{wb.shipments[0].id.substring(0, 8)}</span>
                                                    </div>
                                                )}
                                                <button 
                                                    onClick={() => {
                                                        const shipmentId = wb.shipments?.[0]?.id;
                                                        if (shipmentId) {
                                                            excelApi.downloadWaybills(orderId, shipmentId);
                                                        } else {
                                                            handleExportExcel(wb);
                                                        }
                                                    }}
                                                    disabled={isExporting === wb.id}
                                                    className="flex items-center justify-center gap-1.5 min-h-[40px] flex-1 sm:flex-none px-3 sm:px-4 py-2.5 bg-white/5 hover:bg-white/10 text-white font-black rounded-xl transition-all border border-white/10 disabled:opacity-50 text-[10px] uppercase"
                                                >
                                                    {isExporting === wb.id ? (
                                                        <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                                    ) : <Download size={14} />}
                                                    <span className="truncate">{wb.shipments?.[0] ? (isAr ? 'تصدير' : 'Export') : (isAr ? 'Excel' : 'Excel')}</span>
                                                </button>
                                                <button 
                                                    onClick={() => handlePrint(wb)} 
                                                    className={`flex items-center justify-center gap-1.5 min-h-[40px] flex-1 sm:flex-none px-3 sm:px-5 py-2.5 ${wb.waybillNumber?.startsWith('RTN') ? 'bg-cyan-500 hover:bg-cyan-600 shadow-cyan-500/20' : 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20'} text-black font-black rounded-xl transition-all shadow-lg text-[10px] uppercase`}
                                                >
                                                    <Printer size={14} />
                                                    <span>{isAr ? 'طباعة' : 'Print'}</span>
                                                </button>
                                                <button 
                                                    onClick={() => toggleCollapse(wb.id)}
                                                    className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center bg-white/5 hover:bg-white/10 text-white/50 hover:text-white rounded-lg transition-all border border-white/10"
                                                    aria-label={collapsedIds.has(wb.id) ? 'Expand' : 'Collapse'}
                                                >
                                                    {collapsedIds.has(wb.id) ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Invoice Visual Content */}
                                        {!collapsedIds.has(wb.id) && (
                                            <div className="animate-in fade-in slide-in-from-top-2 duration-500 overflow-x-clip">
                                                <WaybillVisualContent wb={wb} isPrint={false} />
                                            </div>
                                        )}
                                    </GlassCard>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Dedicated print structure: Mounted outside the React tree via Portal */}
            {isPrinting && activeWaybill && typeof window !== 'undefined' && createPortal(
                <div id="special-waybill-print-container" dir={isRTL ? 'rtl' : 'ltr'}>
                    <WaybillPrintStyles />
                    <WaybillVisualContent wb={activeWaybill} isPrint={true} />
                </div>,
                document.body
            )}
        </>
    );
};

