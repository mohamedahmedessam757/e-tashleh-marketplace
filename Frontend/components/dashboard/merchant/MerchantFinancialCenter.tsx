import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Loader2, RefreshCw, ScrollText } from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { client } from '../../../services/api/client';
import { downloadAccountingReportPdf } from '../../../utils/accountingReportPdf';
import type { AccountingReportPayload } from '../admin/reports/AccountingReportDocument';

type SectionId = 'statement' | 'transfers' | 'commission' | 'returns';

const MOVEMENTS = [
  'PAYMENT', 'SALE', 'ESCROW_RELEASE', 'ESCROW_TRANSFER', 'COMMISSION', 'REFERRAL_PROFIT',
  'SHIPPING_FEE', 'ADJUDICATION_FEE', 'REFUND', 'PENALTY', 'FRAUD_PENALTY', 'WITHDRAWAL',
  'OBLIGATION_SETTLEMENT', 'WALLET_TOPUP',
];
const SETTLEMENTS = ['SUCCESS', 'REFUNDED', 'PENDING', 'HELD', 'RELEASED', 'FROZEN', 'FAILED', 'CANCELLED'];
const TRANSFERS = ['PENDING', 'PROCESSING', 'COMPLETED', 'TRANSFERRED', 'REJECTED', 'CANCELLED'];

export const MerchantFinancialCenter: React.FC<{ onNavigate?: (page: string, id?: string) => void }> = ({ onNavigate }) => {
  const { t, language } = useLanguage();
  const isAr = language === 'ar';
  const c = t.dashboard.merchant.wallet.center;
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [section, setSection] = useState<SectionId>('statement');
  const [orderNumber, setOrderNumber] = useState('');
  const [movement, setMovement] = useState('');
  const [settlement, setSettlement] = useState('');
  const [transfer, setTransfer] = useState('');
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<AccountingReportPayload | null>(null);
  const [report, setReport] = useState<AccountingReportPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | 'csv' | null>(null);
  const [error, setError] = useState('');

  const params = useMemo(() => {
    const query: Record<string, string> = { page: String(page), lang: isAr ? 'ar' : 'en' };
    if (from) query.from = from;
    if (to) query.to = to;
    if (orderNumber.trim()) query.orderNumber = orderNumber.trim();
    if (section === 'statement' && movement) query.movement = movement;
    if (section === 'statement' && settlement) query.settlement = settlement;
    if (section === 'transfers' && transfer) query.transfer = transfer;
    return query;
  }, [from, to, page, orderNumber, movement, settlement, transfer, section, isAr]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const summaryParams: Record<string, string> = { lang: isAr ? 'ar' : 'en' };
      if (from) summaryParams.from = from;
      if (to) summaryParams.to = to;
      const [summaryRes, sectionRes] = await Promise.all([
        client.get('/payments/merchant/financial-center/summary', { params: summaryParams }),
        client.get(`/payments/merchant/financial-center/${section}`, { params }),
      ]);
      setSummary(summaryRes.data);
      setReport(sectionRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [from, to, isAr, section, params]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  const runExport = async (format: 'pdf' | 'xlsx' | 'csv') => {
    if (exporting) return;
    setExporting(format);
    setError('');
    try {
      if (format === 'pdf') {
        const full = await client.get(`/payments/merchant/financial-center/${section}`, {
          params: { ...params, full: '1' },
        });
        const cards = [...(summary?.cards || [])];
        for (const card of full.data.cards || []) {
          if (!cards.some((item) => item.key === card.key)) cards.push(card);
        }
        const payload = { ...full.data, cards: cards.length ? cards : full.data.cards };
        await downloadAccountingReportPdf(payload, isAr);
      } else {
        const response = await client.get(`/payments/merchant/financial-center/${section}`, {
          params: { ...params, format },
          responseType: 'blob',
        });
        const url = URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url;
        link.download = `merchant-${section}.${format === 'csv' ? 'csv' : 'xlsx'}`;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setExporting(null);
    }
  };

  const show = (row: Record<string, unknown>, key: string) => {
    const value = row[key];
    return value == null || value === '' ? '—' : String(value);
  };

  const pages = Math.max(1, Math.ceil((report?.total || 0) / (report?.pageSize || 50)));
  const sections: { id: SectionId; label: string }[] = [
    { id: 'statement', label: c.statement },
    { id: 'transfers', label: c.transfers },
    { id: 'commission', label: c.commission },
    { id: 'returns', label: c.returns },
  ];

  return (
    <div className="space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="rounded-3xl border border-white/10 bg-[#12100d] p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gold-500/10 rounded-xl border border-gold-500/20">
              <ScrollText className="text-gold-400" size={22} />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white">{c.title}</h2>
              <p className="text-[11px] text-white/45 mt-1">{c.subtitle}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              ['xlsx', c.excel, FileSpreadsheet],
              ['pdf', c.pdf, Download],
              ['csv', c.csv, Download],
            ] as const).map(([format, label, Icon]) => (
              <button
                key={format}
                type="button"
                disabled={!!exporting || loading}
                onClick={() => runExport(format)}
                className="px-3 py-2 rounded-xl bg-gold-500/10 border border-gold-500/20 text-gold-400 text-[10px] font-black uppercase inline-flex items-center disabled:opacity-50"
              >
                {exporting === format ? <Loader2 className="w-3.5 h-3.5 me-1 animate-spin" /> : <Icon className="w-3.5 h-3.5 me-1" />}
                {exporting === format ? c.preparing : label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-5">
          <label className="text-[11px] font-bold text-white/50">{c.from}
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs" />
          </label>
          <label className="text-[11px] font-bold text-white/50">{c.to}
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs" />
          </label>
          <label className="text-[11px] font-bold text-white/50">{c.orderNumber}
            <input value={orderNumber} onChange={(e) => { setOrderNumber(e.target.value); setPage(1); }} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs" />
          </label>
          <div className="flex items-end">
            <button type="button" onClick={() => void load()} className="w-full px-3 py-2 rounded-xl bg-gold-500 text-black text-[11px] font-black inline-flex items-center justify-center gap-1">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />{c.refresh}
            </button>
          </div>
        </div>
        {section === 'statement' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <Select label={c.movement} value={movement} options={MOVEMENTS} allLabel={c.all} onChange={(value) => { setMovement(value); setPage(1); }} />
            <Select label={c.settlement} value={settlement} options={SETTLEMENTS} allLabel={c.all} onChange={(value) => { setSettlement(value); setPage(1); }} />
          </div>
        )}
        {section === 'transfers' && (
          <div className="mt-3 max-w-sm">
            <Select label={c.transfer} value={transfer} options={TRANSFERS} allLabel={c.all} onChange={(value) => { setTransfer(value); setPage(1); }} />
          </div>
        )}
      </div>

      <p className="text-[10px] text-white/35 font-bold">{c.balancesNow}</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(summary?.cards || []).map((card) => (
          <div key={card.key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 sm:p-4">
            <div className="text-[10px] font-black text-white/45">{isAr ? card.labelAr : card.labelEn}</div>
            <div className="mt-2 text-sm sm:text-base font-black text-white font-mono">
              {card.money === false ? String(card.value) : `${Number(card.value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED`}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {sections.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => { setSection(item.id); setPage(1); }}
            className={`px-3 py-2 rounded-xl border text-xs font-black ${section === item.id ? 'bg-gold-500 text-black border-gold-500' : 'bg-white/5 text-white/60 border-white/10'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <p className="text-xs font-bold text-rose-300">{error}</p>}

      <div className="rounded-3xl border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-xs md:text-sm">
            <thead>
              <tr className="bg-white/[0.03] text-white/50">
                {(report?.columns || []).map((column) => (
                  <th key={column.key} className="px-3 py-3 text-start font-black whitespace-nowrap">{isAr ? column.labelAr : column.labelEn}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(report?.rows || []).length === 0 && (
                <tr><td colSpan={report?.columns.length || 1} className="px-3 py-8 text-center text-white/40 font-bold">{loading ? '...' : c.empty}</td></tr>
              )}
              {(report?.rows || []).map((row, index) => (
                <tr key={index} className="border-t border-white/5">
                  {(report?.columns || []).map((column) => {
                    const orderId = row.orderId ? String(row.orderId) : '';
                    const clickable = column.key === 'orderNumber' && orderId;
                    return (
                      <td key={column.key} className="px-3 py-3 text-white/80 whitespace-nowrap">
                        {clickable ? (
                          <button type="button" className="text-gold-300 font-bold hover:underline" onClick={() => onNavigate?.('explore-offer', orderId)}>
                            {show(row, column.key)}
                          </button>
                        ) : (
                          <span className={column.money ? 'font-mono font-bold text-white' : ''}>{show(row, column.key)}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {report && pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="px-3 py-1.5 rounded-lg bg-white/5 text-white/70 text-xs font-black disabled:opacity-40">{isAr ? 'السابق' : 'Prev'}</button>
          <span className="text-xs text-white/50 font-bold">{page} / {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)} className="px-3 py-1.5 rounded-lg bg-white/5 text-white/70 text-xs font-black disabled:opacity-40">{isAr ? 'التالي' : 'Next'}</button>
        </div>
      )}
    </div>
  );
};

function Select({
  label,
  value,
  options,
  allLabel,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  allLabel: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-[11px] font-bold text-white/50">{label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs">
        <option value="">{allLabel}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}
