import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Loader2, RefreshCw, ScrollText } from 'lucide-react';
import { GlassCard } from '../../ui/GlassCard';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useAdminStore } from '../../../stores/useAdminStore';
import { useAdminPermissionsStore } from '../../../stores/useAdminPermissionsStore';
import { downloadAccountingReportPdf } from '../../../utils/accountingReportPdf';
import type { AccountingColumn, AccountingReportPayload, AccountingSection } from './reports/AccountingReportDocument';
import { AdminPlatformReconciliation } from './AdminPlatformReconciliation';

const REPORTS = [
  'sales',
  'stores',
  'store-statement',
  'commission',
  'stripe-fees',
  'shipping',
  'loyalty-referrals',
  'platform-profit',
  'returns-warranty',
] as const;

type ReportId = (typeof REPORTS)[number];

const STATUS: Record<ReportId, { value: string; ar: string; en: string }[]> = {
  sales: [
    { value: '', ar: 'المكتملة', en: 'Completed' },
    { value: 'refunded', ar: 'مستردة', en: 'Refunded' },
    { value: 'cancelled', ar: 'ملغاة', en: 'Cancelled' },
  ],
  stores: [],
  'store-statement': [
    { value: '', ar: 'المكتملة', en: 'Completed' },
    { value: 'refunded', ar: 'مستردة', en: 'Refunded' },
    { value: 'cancelled', ar: 'ملغاة', en: 'Cancelled' },
  ],
  commission: [
    { value: '', ar: 'كل العمولة', en: 'All commission' },
    { value: 'adjusted', ar: 'المعدّلة بالاسترداد', en: 'Adjusted by refund' },
  ],
  'stripe-fees': [
    { value: '', ar: 'المدفوعات الناجحة', en: 'Successful payments' },
    { value: 'refunded', ar: 'فيها استرداد', en: 'With a refund' },
  ],
  shipping: [
    { value: '', ar: 'المحصّل والالتزام', en: 'Collected and obligations' },
    { value: 'collected', ar: 'المحصّل من العميل', en: 'Collected from customer' },
    { value: 'obligation', ar: 'التزام الشركة', en: 'Carrier obligation' },
  ],
  'loyalty-referrals': [
    { value: '', ar: 'الولاء والإحالات', en: 'Loyalty and referrals' },
    { value: 'loyalty', ar: 'الولاء فقط', en: 'Loyalty only' },
    { value: 'referral', ar: 'الإحالات فقط', en: 'Referrals only' },
  ],
  'platform-profit': [],
  'returns-warranty': [
    { value: '', ar: 'كل الحالات', en: 'All cases' },
    { value: 'open', ar: 'مفتوحة', en: 'Open' },
    { value: 'closed', ar: 'مغلقة', en: 'Closed' },
    { value: 'warranty', ar: 'الضمان', en: 'Warranty' },
  ],
};

function isoDay(date: Date): string {
  const copy = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return copy.toISOString().slice(0, 10);
}

function presetRange(kind: 'day' | 'month' | 'year'): { from: string; to: string } {
  const end = new Date();
  const start = new Date();
  if (kind === 'month') start.setDate(1);
  if (kind === 'year') {
    start.setMonth(0, 1);
  }
  return { from: isoDay(start), to: isoDay(end) };
}

function showCell(row: Record<string, unknown>, column: AccountingColumn, isAr: boolean): string {
  if (column.key === 'labelAr') return String((isAr ? row.labelAr : row.labelEn) || '');
  if (column.key === 'treatmentAr') return String((isAr ? row.treatmentAr : row.treatmentEn) || '');
  if (column.key === 'shippingClass' && !isAr) return String(row.shippingClassEn || row.shippingClass || '');
  if (column.key === 'carrierName' && !isAr) return String(row.carrierNameEn || row.carrierName || '');
  if (column.key === 'description' && !isAr) return String(row.descriptionEn || row.description || '');
  const value = row[column.key];
  if (column.money) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return new Intl.NumberFormat(isAr ? 'ar-AE' : 'en-AE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  }
  return value == null ? '' : String(value);
}

export const AdminAccountingReports: React.FC<{
  onNavigate?: (path: string, id?: string) => void;
}> = ({ onNavigate }) => {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const t = isAr
    ? {
        title: 'الكشوف المحاسبية',
        subtitle: 'تُقرأ من المدفوعات والمحافظ والفواتير الحالية',
        from: 'من',
        to: 'إلى',
        day: 'اليوم',
        month: 'الشهر',
        year: 'السنة',
        store: 'المتجر',
        allStores: 'كل المتاجر',
        carrier: 'شركة الشحن',
        unspecified: 'غير محدد',
        status: 'الحالة',
        refresh: 'تحديث',
        excel: 'Excel',
        pdf: 'PDF',
        csv: 'CSV',
        empty: 'لا توجد حركات في هذه الفترة',
        pickStore: 'اختر متجرًا لفتح كشف حسابه',
        page: 'الصفحة',
        of: 'من',
        issued: 'تاريخ الإصدار',
      }
    : {
        title: 'Accounting statements',
        subtitle: 'Read from the current payments, wallets, and invoices',
        from: 'From',
        to: 'To',
        day: 'Day',
        month: 'Month',
        year: 'Year',
        store: 'Store',
        allStores: 'All stores',
        carrier: 'Carrier',
        unspecified: 'Unspecified',
        status: 'Status',
        refresh: 'Refresh',
        excel: 'Excel',
        pdf: 'PDF',
        csv: 'CSV',
        empty: 'No movements in this period',
        pickStore: 'Select a store to open its statement',
        page: 'Page',
        of: 'of',
        issued: 'Issued',
      };
  const names: Record<ReportId, { ar: string; en: string }> = {
    sales: { ar: 'إجمالي المبيعات', en: 'Sales' },
    stores: { ar: 'المتاجر', en: 'Stores' },
    'store-statement': { ar: 'كشف متجر', en: 'Store statement' },
    commission: { ar: 'العمولة', en: 'Commission' },
    'stripe-fees': { ar: 'رسوم Stripe', en: 'Stripe fees' },
    shipping: { ar: 'الشحن', en: 'Shipping' },
    'loyalty-referrals': { ar: 'الولاء والإحالات', en: 'Loyalty and referrals' },
    'platform-profit': { ar: 'صافي الربح', en: 'Net result' },
    'returns-warranty': { ar: 'الإرجاع والضمان', en: 'Returns and warranty' },
  };

  const fetchAccountingReport = useAdminStore((s) => s.fetchAccountingReport);
  const exportAccountingReport = useAdminStore((s) => s.exportAccountingReport);
  const financialFilters = useAdminStore((s) => s.financialFilters);
  const setFinancialFilters = useAdminStore((s) => s.setFinancialFilters);
  const fetchAllStores = useAdminStore((s) => s.fetchAllStores);
  const stores = useAdminStore((s) => s.stores);
  const currentAdmin = useAdminStore((s) => s.currentAdmin);
  const canPerform = useAdminPermissionsStore((s) => s.canPerform);
  const canExport =
    canPerform('billing', 'EXPORT_FINANCIALS') ||
    canPerform('billing', 'EXPORT_REPORTS') ||
    currentAdmin?.role === 'SUPER_ADMIN';

  const [reportId, setReportId] = useState<ReportId>('sales');
  const from = financialFilters.startDate || '';
  const to = financialFilters.endDate || '';
  const [storeId, setStoreId] = useState('');
  const [carrier, setCarrier] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<AccountingReportPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | 'csv' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAllStores();
  }, [fetchAllStores]);

  useEffect(() => {
    setStatus('');
    setPage(1);
  }, [reportId]);

  const params = useMemo(() => {
    const query: Record<string, string> = { page: String(page), lang: isAr ? 'ar' : 'en' };
    if (from) query.from = from;
    if (to) query.to = to;
    if (!from && !to && (financialFilters.period === 'monthly' || financialFilters.period === 'quarterly' || financialFilters.period === 'yearly')) {
      query.period = financialFilters.period;
    }
    if (storeId) query.storeId = storeId;
    if (carrier) query.carrier = carrier;
    if (status) query.status = status;
    return query;
  }, [from, to, page, storeId, carrier, status, isAr, financialFilters.period]);

  const load = useCallback(async () => {
    if (reportId === 'store-statement' && !storeId) {
      setReport(null);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchAccountingReport(reportId, params);
      setReport(data);
    } catch (err) {
      setReport(null);
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [fetchAccountingReport, params, reportId, storeId]);

  useEffect(() => {
    load();
  }, [load]);

  const openCell = (row: Record<string, unknown>, column: AccountingColumn) => {
    if (!onNavigate) return;
    if (column.link === 'order' && row.orderId) onNavigate('admin-order-financial-audit', String(row.orderId));
    if (column.link === 'store' && row.storeId) onNavigate('store-profile', String(row.storeId));
    if (column.link === 'invoice' && row.orderId) onNavigate('admin-order-invoice', String(row.orderId));
  };

  const renderTable = (columns: AccountingColumn[], rows: Record<string, unknown>[]) => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-xs md:text-sm">
        <thead>
          <tr className="bg-white/[0.03] text-white/50">
            {columns.map((column) => (
              <th key={column.key} className="px-3 py-3 text-start font-black whitespace-nowrap">
                {isAr ? column.labelAr : column.labelEn}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length || 1} className="px-3 py-8 text-center text-white/40 font-bold">
                {t.empty}
              </td>
            </tr>
          )}
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-white/5 hover:bg-white/[0.02]">
              {columns.map((column) => {
                const clickable = Boolean(column.link && (row.orderId || row.storeId));
                return (
                  <td key={column.key} className="px-3 py-3 text-white/80 whitespace-nowrap">
                    {clickable ? (
                      <button type="button" className="text-gold-300 font-bold hover:underline" onClick={() => openCell(row, column)}>
                        {showCell(row, column, isAr) || '—'}
                      </button>
                    ) : (
                      <span className={column.money ? 'font-mono font-bold text-white' : ''}>{showCell(row, column, isAr)}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const setRange = (nextFrom: string, nextTo: string) => {
    setFinancialFilters({ startDate: nextFrom, endDate: nextTo, period: '' });
    setPage(1);
  };

  const runExport = async (format: 'pdf' | 'xlsx' | 'csv') => {
    if (!report || exporting) return;
    setExporting(format);
    setError('');
    try {
      if (format === 'pdf') {
        const full = await fetchAccountingReport(reportId, { ...params, full: '1' });
        await downloadAccountingReportPdf(full, isAr);
      } else {
        await exportAccountingReport(reportId, format, params);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setExporting(null);
    }
  };

  const pages = Math.max(1, Math.ceil((report?.total || 0) / (report?.pageSize || 50)));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-700" dir={isAr ? 'rtl' : 'ltr'}>
      <AdminPlatformReconciliation onSaved={() => { if (reportId === 'platform-profit') void load(); }} />
      <GlassCard className="p-6 sm:p-8 bg-gradient-to-br from-[#151310] via-[#12100d] to-[#0d0c0a] border-white/5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center">
              <ScrollText className="text-gold-400" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">{t.title}</h2>
              <p className="text-xs md:text-sm text-white/50 font-bold mt-1">{t.subtitle}</p>
            </div>
          </div>
          {canExport && report && (
            <div className="flex flex-wrap gap-2">
              {([
                ['xlsx', t.excel, FileSpreadsheet],
                ['pdf', t.pdf, Download],
                ['csv', t.csv, Download],
              ] as const).map(([format, label, Icon]) => (
                <button
                  key={format}
                  type="button"
                  disabled={!!exporting}
                  onClick={() => runExport(format)}
                  className="px-3 py-2 rounded-xl bg-gold-500/10 border border-gold-500/20 text-gold-400 text-[10px] font-black uppercase inline-flex items-center disabled:opacity-50"
                >
                  {exporting === format ? <Loader2 className="w-3.5 h-3.5 me-1 animate-spin" /> : <Icon className="w-3.5 h-3.5 me-1" />}
                  {exporting === format ? (isAr ? 'جاري التجهيز' : 'Preparing') : label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2 mt-6">
          {REPORTS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setReportId(id)}
              className={`px-3 py-3 rounded-xl border text-xs md:text-sm font-black text-start ${
                reportId === id
                  ? 'bg-gold-500/10 border-gold-500/40 text-gold-300 shadow-[0_0_20px_rgba(212,175,55,0.12)]'
                  : 'bg-white/[0.02] border-white/5 text-white/60'
              }`}
            >
              {isAr ? names[id].ar : names[id].en}
            </button>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="p-4 sm:p-6 bg-[#0F0E0C] border-white/5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <label className="text-xs font-bold text-white/50">
            {t.from}
            <input type="date" value={from} onChange={(e) => setRange(e.target.value, to)} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono" />
          </label>
          <label className="text-xs font-bold text-white/50">
            {t.to}
            <input type="date" value={to} onChange={(e) => setRange(from, e.target.value)} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs font-mono" />
          </label>
          <label className="text-xs font-bold text-white/50">
            {t.store}
            <select value={storeId} onChange={(e) => { setStoreId(e.target.value); setPage(1); }} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs">
              <option value="">{t.allStores}</option>
              {(stores || []).map((store: { id: string; name: string }) => (
                <option key={store.id} value={store.id}>{store.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-white/50">
            {t.carrier}
            <input value={carrier === '__unspecified__' ? '' : carrier} onChange={(e) => { setCarrier(e.target.value); setPage(1); }} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs" />
          </label>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {(['day', 'month', 'year'] as const).map((kind) => (
            <button key={kind} type="button" onClick={() => { const range = presetRange(kind); setRange(range.from, range.to); }} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-[10px] font-black">
              {t[kind]}
            </button>
          ))}
          <button type="button" onClick={() => { setCarrier('__unspecified__'); setPage(1); }} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-[10px] font-black">
            {t.unspecified}
          </button>
          <button type="button" onClick={load} className="px-3 py-1.5 rounded-lg bg-gold-500 text-black text-[10px] font-black inline-flex items-center gap-1">
            <RefreshCw className="w-3 h-3" />{t.refresh}
          </button>
        </div>
        {STATUS[reportId].length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {STATUS[reportId].map((item) => (
              <button key={item.value || 'all'} type="button" onClick={() => { setStatus(item.value); setPage(1); }} className={`px-3 py-1.5 rounded-lg border text-[10px] font-black ${status === item.value ? 'bg-gold-500 text-black border-gold-500' : 'bg-white/5 text-white/60 border-white/10'}`}>
                {isAr ? item.ar : item.en}
              </button>
            ))}
          </div>
        )}
      </GlassCard>

      {reportId === 'store-statement' && !storeId && (
        <GlassCard className="p-8 text-center text-gold-300 font-black">{t.pickStore}</GlassCard>
      )}
      {loading && <div className="py-16 text-center text-white/40"><Loader2 className="inline animate-spin" /></div>}
      {error && <GlassCard className="p-4 text-rose-300 text-sm font-bold">{error}</GlassCard>}
      {report && !loading && (
        <>
          <div className="text-[11px] text-white/40 font-bold">
            {t.issued}: {new Date(report.generatedAt).toLocaleString(isAr ? 'ar-AE' : 'en-AE')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {report.cards.map((card) => (
              <GlassCard key={card.key} className="p-4 bg-gradient-to-br from-gold-500/15 to-gold-500/5 border-gold-500/20">
                <div className="text-[11px] text-white/50 font-bold">{isAr ? card.labelAr : card.labelEn}</div>
                <div className="text-lg md:text-xl font-black text-white mt-1 font-mono">
                  {card.money === false ? card.value : showCell({ value: card.value }, { key: 'value', labelAr: '', labelEn: '', money: true }, isAr)}
                </div>
              </GlassCard>
            ))}
          </div>
          {report.notes.map((note, index) => (
            <p key={index} className="text-xs md:text-sm text-white/55 font-bold leading-7">{isAr ? note.ar : note.en}</p>
          ))}
          <GlassCard className="bg-[#0F0E0C] border-white/5 overflow-hidden">{renderTable(report.columns, report.rows)}</GlassCard>
          {report.sections.map((section: AccountingSection) => (
            <GlassCard key={section.id} className="bg-[#0F0E0C] border-white/5 overflow-hidden">
              <div className="px-4 py-3 text-gold-300 font-black">{isAr ? section.titleAr : section.titleEn}</div>
              {renderTable(section.columns, section.rows)}
            </GlassCard>
          ))}
          <div className="flex items-center justify-between text-xs text-white/50 font-bold">
            <span>{t.page} {page} {t.of} {pages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="px-3 py-1.5 rounded-lg border border-white/10 disabled:opacity-30">←</button>
              <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)} className="px-3 py-1.5 rounded-lg border border-white/10 disabled:opacity-30">→</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
