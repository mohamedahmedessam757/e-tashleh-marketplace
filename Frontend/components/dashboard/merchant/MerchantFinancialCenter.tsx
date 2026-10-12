import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeDollarSign,
  Clock3,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  RotateCcw,
  Scale,
  ScrollText,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { client } from '../../../services/api/client';
import { useMerchantWalletStore } from '../../../stores/useMerchantWalletStore';
import { downloadAccountingReportPdf } from '../../../utils/accountingReportPdf';
import { GlassCard } from '../../ui/GlassCard';
import type { AccountingReportPayload } from '../admin/reports/AccountingReportDocument';

type SectionId = 'statement' | 'transfers' | 'commission' | 'returns';
type Report = AccountingReportPayload & { page?: number; pageSize?: number };
type MoneyCard = AccountingReportPayload['cards'][number] & { hintAr?: string; hintEn?: string };

const MOVEMENTS = [
  'PAYMENT', 'SALE', 'ESCROW_RELEASE', 'ESCROW_TRANSFER', 'COMMISSION', 'REFERRAL_PROFIT',
  'SHIPPING_FEE', 'ADJUDICATION_FEE', 'REFUND', 'PENALTY', 'FRAUD_PENALTY', 'WITHDRAWAL',
  'MANUAL_PAYOUT', 'OBLIGATION_SETTLEMENT', 'WALLET_TOPUP',
];
const SETTLEMENTS = ['SUCCESS', 'REFUNDED', 'PENDING', 'HELD', 'RELEASED', 'FROZEN', 'FAILED', 'CANCELLED'];
const TRANSFERS = ['PENDING', 'PROCESSING', 'COMPLETED', 'TRANSFERRED', 'REJECTED', 'CANCELLED'];

const MOVEMENT_LABEL: Record<string, { ar: string; en: string }> = {
  PAYMENT: { ar: 'دفعة', en: 'Payment' },
  SALE: { ar: 'بيع', en: 'Sale' },
  ESCROW_RELEASE: { ar: 'تحرير الضمان', en: 'Escrow release' },
  ESCROW_TRANSFER: { ar: 'تحويل الضمان', en: 'Escrow transfer' },
  COMMISSION: { ar: 'عمولة', en: 'Commission' },
  REFERRAL_PROFIT: { ar: 'ربح إحالة', en: 'Referral' },
  SHIPPING_FEE: { ar: 'رسم شحن', en: 'Shipping fee' },
  ADJUDICATION_FEE: { ar: 'رسم خطأ', en: 'Fault fee' },
  REFUND: { ar: 'استرداد', en: 'Refund' },
  PENALTY: { ar: 'غرامة', en: 'Penalty' },
  FRAUD_PENALTY: { ar: 'غرامة احتيال', en: 'Fraud penalty' },
  WITHDRAWAL: { ar: 'سحب', en: 'Withdrawal' },
  MANUAL_PAYOUT: { ar: 'تحويل يدوي', en: 'Manual payout' },
  OBLIGATION_SETTLEMENT: { ar: 'تسوية التزام', en: 'Obligation settlement' },
  WALLET_TOPUP: { ar: 'إضافة رصيد', en: 'Top up' },
};

function apiMessage(err: unknown): string {
  const data = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (typeof data === 'string' && data.trim()) return data;
  if (Array.isArray(data) && typeof data[0] === 'string') return data[0];
  return err instanceof Error ? err.message : 'Error';
}

function moneyText(value: unknown): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  return amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function when(value: unknown, allTime: string): string {
  if (value == null || value === '') return allTime;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export const MerchantFinancialCenter: React.FC<{ onNavigate?: (page: string, id?: string) => void }> = ({ onNavigate }) => {
  const { t, language } = useLanguage();
  const isAr = language === 'ar';
  const c = t.dashboard?.merchant?.wallet?.center;
  const walletStamp = useMerchantWalletStore((state) => {
    const stats = state.stats;
    if (!stats) return '';
    return [stats.available, stats.pending, stats.frozen, stats.totalSales, stats.obligationsTotalDue].join('|');
  });
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [section, setSection] = useState<SectionId>('statement');
  const [orderDraft, setOrderDraft] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [movement, setMovement] = useState('');
  const [settlement, setSettlement] = useState('');
  const [transfer, setTransfer] = useState('');
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<Report | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | 'csv' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setOrderNumber(orderDraft.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [orderDraft]);

  const params = useMemo(() => {
    const query: Record<string, string> = { page: String(page), lang: isAr ? 'ar' : 'en' };
    if (from) query.from = from;
    if (to) query.to = to;
    if (orderNumber) query.orderNumber = orderNumber;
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
      setError(apiMessage(err));
    } finally {
      setLoading(false);
    }
  }, [from, to, isAr, section, params]);

  useEffect(() => {
    void load();
  }, [load, walletStamp]);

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
      setError(apiMessage(err));
    } finally {
      setExporting(null);
    }
  };

  if (!c) return null;

  const byKey = (key: string) => (summary?.cards || []).find((card) => card.key === key) as MoneyCard | undefined;
  const sales = byKey('sales');
  const charges = byKey('charges');
  const commission = byKey('commission');
  const otherFees = byKey('otherFees');
  const refundsInside = byKey('refundsInside');
  const caseRefunds = byKey('caseRefunds');
  const available = byKey('available');
  const pending = byKey('pending');
  const frozen = byKey('frozen');
  const withdrawn = byKey('withdrawn');
  const owed = byKey('openDebt');
  const net = byKey('net');
  const pages = Math.max(1, Math.ceil((report?.total || 0) / (report?.pageSize || 50)));
  const sections: { id: SectionId; label: string }[] = [
    { id: 'statement', label: c.statement },
    { id: 'transfers', label: c.transfers },
    { id: 'commission', label: c.commission },
    { id: 'returns', label: c.returns },
  ];

  const showCell = (row: Record<string, unknown>, key: string, money?: boolean) => {
    const value = row[key];
    if (key === 'reference' && (value == null || value === '')) return c.unavailable;
    if (key === 'createdAt' || key === 'paidAt' || key === 'closedAt') return when(value, '—');
    if (key === 'movement') {
      const label = MOVEMENT_LABEL[String(value || '').toUpperCase()];
      return label ? (isAr ? label.ar : label.en) : (value == null || value === '' ? '—' : String(value));
    }
    if (money) return value == null || value === '' ? '—' : moneyText(value);
    return value == null || value === '' ? '—' : String(value);
  };

  return (
    <div className="space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      <GlassCard className="p-4 sm:p-6 no-entrance-anim" enableHover={false}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-gold-500/10 rounded-xl border border-gold-500/20 shrink-0">
              <ScrollText className="text-gold-400" size={22} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-white">{c.title}</h2>
              <p className="text-[11px] text-white/45 mt-1">{c.subtitle}</p>
              <p className="text-[10px] text-white/35 mt-2 font-bold">
                {c.issued}: {when(summary?.generatedAt, '—')}
                <span className="mx-2 text-white/20">·</span>
                {c.period}: {summary?.period?.start ? when(summary.period.start, c.allTime) : c.allTime}
                {' → '}
                {summary?.period?.end ? when(summary.period.end, c.allTime) : c.allTime}
              </p>
            </div>
          </div>
          <ExportButtons c={c} exporting={exporting} loading={loading} onExport={runExport} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-5">
          <Field label={c.from}>
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={fieldClass} />
          </Field>
          <Field label={c.to}>
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={fieldClass} />
          </Field>
          <Field label={c.orderNumber}>
            <input value={orderDraft} onChange={(e) => setOrderDraft(e.target.value)} className={fieldClass} />
          </Field>
          <div className="flex items-end">
            <button type="button" onClick={() => void load()} className="w-full px-3 py-2 rounded-xl bg-gold-500 text-black text-[11px] font-black inline-flex items-center justify-center gap-1">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />{c.refresh}
            </button>
          </div>
        </div>
        {section === 'statement' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <Select label={c.movement} value={movement} options={MOVEMENTS} labelFor={(value) => (isAr ? MOVEMENT_LABEL[value]?.ar : MOVEMENT_LABEL[value]?.en) || value} allLabel={c.all} onChange={(value) => { setMovement(value); setPage(1); }} />
            <Select label={c.settlement} value={settlement} options={SETTLEMENTS} allLabel={c.all} onChange={(value) => { setSettlement(value); setPage(1); }} />
          </div>
        )}
        {section === 'transfers' && (
          <div className="mt-3 max-w-sm">
            <Select label={c.transfer} value={transfer} options={TRANSFERS} allLabel={c.all} onChange={(value) => { setTransfer(value); setPage(1); }} />
          </div>
        )}
      </GlassCard>

      {(summary?.notes || []).map((note) => (
        <p key={note.ar} className="text-[11px] leading-relaxed text-white/45 font-bold">{isAr ? note.ar : note.en}</p>
      ))}

      <div className={`grid grid-cols-2 lg:grid-cols-4 gap-3 ${loading && !summary ? 'opacity-50' : ''}`}>
        <SummaryCard label={c.sales} value={moneyText(sales?.value)} hint={isAr ? sales?.hintAr : sales?.hintEn} icon={ShoppingBag} onClick={() => setSection('commission')} />
        <SummaryCard
          label={c.charges}
          value={moneyText(charges?.value)}
          hint={[commission, otherFees].filter(Boolean).map((card) => `${isAr ? card!.labelAr : card!.labelEn}: ${moneyText(card!.value)}`).join(isAr ? ' · ' : ' · ')}
          icon={BadgeDollarSign}
          onClick={() => setSection('commission')}
        />
        <SummaryCard
          label={c.refunds}
          value={`${moneyText(refundsInside?.value)} · ${moneyText(caseRefunds?.value)}`}
          hint={`${isAr ? refundsInside?.labelAr : refundsInside?.labelEn} · ${isAr ? caseRefunds?.labelAr : caseRefunds?.labelEn}`}
          icon={RotateCcw}
          onClick={() => setSection('returns')}
        />
        <SummaryCard label={c.available} value={moneyText(available?.value)} hint={c.snapshot} icon={Wallet} onClick={() => setSection('statement')} />
        <SummaryCard label={c.pending} value={moneyText(pending?.value)} hint={`${c.frozenLine}: ${moneyText(frozen?.value)} · ${c.snapshot}`} icon={Clock3} onClick={() => setSection('statement')} />
        <SummaryCard label={c.transferred} value={moneyText(withdrawn?.value)} icon={ArrowLeftRight} onClick={() => setSection('transfers')} />
        <SummaryCard label={c.owed} value={moneyText(owed?.value)} icon={Scale} onClick={() => setSection('statement')} />
        <SummaryCard label={c.net} value={moneyText(net?.value)} icon={Scale} negative={Number(net?.value) < 0} onClick={() => setSection('statement')} />
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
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
        <ExportButtons c={c} exporting={exporting} loading={loading} onExport={runExport} />
      </div>

      {(report?.notes || []).map((note) => (
        <p key={note.ar} className="text-[11px] leading-relaxed text-gold-200/70 font-bold">{isAr ? note.ar : note.en}</p>
      ))}
      {error && <p className="text-xs font-bold text-rose-300">{error}</p>}

      <ReportTable report={report} loading={loading} empty={c.empty} isAr={isAr} showCell={showCell} onNavigate={onNavigate} openOrder={c.openOrder} />
      {(report?.sections || []).map((block) => (
        <div key={block.id} className="space-y-2">
          <h3 className="text-sm font-black text-white">{isAr ? block.titleAr : block.titleEn}</h3>
          <ReportTable report={{ ...report!, columns: block.columns, rows: block.rows }} loading={loading} empty={c.empty} isAr={isAr} showCell={showCell} onNavigate={onNavigate} openOrder={c.openOrder} />
        </div>
      ))}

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

const fieldClass = 'mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs [color-scheme:dark]';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="text-[11px] font-bold text-white/50">{label}{children}</label>;
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  negative,
  onClick,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  negative?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="text-start min-w-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/50">
      <GlassCard className={`p-3 sm:p-4 min-h-[118px] no-entrance-anim ${negative ? 'border-rose-400/30' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <p className="text-[10px] font-black text-white/45 leading-snug">{label}</p>
          <span className={`p-1.5 rounded-lg border border-white/10 ${negative ? 'text-rose-300 bg-rose-500/10' : 'text-gold-300 bg-gold-500/10'}`}>
            <Icon size={14} />
          </span>
        </div>
        <p className={`mt-3 text-sm sm:text-base font-black font-mono truncate ${negative ? 'text-rose-200' : 'text-white'}`}>{value}</p>
        <p className="mt-1 text-[10px] font-bold text-white/35">AED</p>
        {hint && <p className="mt-2 text-[10px] leading-snug text-white/40">{hint}</p>}
      </GlassCard>
    </button>
  );
}

function ExportButtons({
  c,
  exporting,
  loading,
  onExport,
}: {
  c: { excel: string; pdf: string; csv: string; preparing: string };
  exporting: 'pdf' | 'xlsx' | 'csv' | null;
  loading: boolean;
  onExport: (format: 'pdf' | 'xlsx' | 'csv') => void;
}) {
  const items = [
    ['xlsx', c.excel, FileSpreadsheet],
    ['pdf', c.pdf, Download],
    ['csv', c.csv, Download],
  ] as const;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(([format, label, Icon]) => (
        <button
          key={format}
          type="button"
          disabled={!!exporting || loading}
          onClick={() => onExport(format)}
          className="px-3 py-2 rounded-xl bg-gold-500/10 border border-gold-500/20 text-gold-400 text-[10px] font-black uppercase inline-flex items-center disabled:opacity-50"
        >
          {exporting === format ? <Loader2 className="w-3.5 h-3.5 me-1 animate-spin" /> : <Icon className="w-3.5 h-3.5 me-1" />}
          {exporting === format ? c.preparing : label}
        </button>
      ))}
    </div>
  );
}

function ReportTable({
  report,
  loading,
  empty,
  isAr,
  showCell,
  onNavigate,
  openOrder,
}: {
  report: { columns: AccountingReportPayload['columns']; rows: Record<string, unknown>[] } | null;
  loading: boolean;
  empty: string;
  isAr: boolean;
  showCell: (row: Record<string, unknown>, key: string, money?: boolean) => string;
  onNavigate?: (page: string, id?: string) => void;
  openOrder: string;
}) {
  return (
    <GlassCard className="p-0 overflow-hidden no-entrance-anim" enableHover={false}>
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
              <tr><td colSpan={report?.columns.length || 1} className="px-3 py-8 text-center text-white/40 font-bold">{loading ? '...' : empty}</td></tr>
            )}
            {(report?.rows || []).map((row, index) => {
              const orderId = row.orderId ? String(row.orderId) : '';
              const open = () => {
                if (orderId && onNavigate) onNavigate('explore-offer', orderId);
              };
              return (
                <tr
                  key={`${orderId}-${index}`}
                  className={`border-t border-white/5 ${orderId && onNavigate ? 'cursor-pointer hover:bg-gold-500/[0.04]' : ''}`}
                  onClick={open}
                >
                  {(report?.columns || []).map((column) => (
                    <td key={column.key} className="px-3 py-3 text-white/80 whitespace-nowrap">
                      {column.key === 'orderNumber' && orderId ? (
                        <button type="button" className="text-gold-300 font-bold hover:underline" onClick={(event) => { event.stopPropagation(); open(); }} title={openOrder}>
                          {showCell(row, column.key, column.money)}
                        </button>
                      ) : (
                        <span className={column.money ? 'font-mono font-bold text-white' : ''}>{showCell(row, column.key, column.money)}</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}

function Select({
  label,
  value,
  options,
  allLabel,
  labelFor,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  allLabel: string;
  labelFor?: (value: string) => string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-[11px] font-bold text-white/50">{label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass}>
        <option value="">{allLabel}</option>
        {options.map((option) => <option key={option} value={option}>{labelFor ? labelFor(option) : option}</option>)}
      </select>
    </label>
  );
}
