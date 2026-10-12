import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Scale } from 'lucide-react';
import { GlassCard } from '../../ui/GlassCard';
import { useLanguage } from '../../../contexts/LanguageContext';
import { client } from '../../../services/api/client';
import { useAdminStore } from '../../../stores/useAdminStore';
import { useAdminPermissionsStore } from '../../../stores/useAdminPermissionsStore';

type Entry = {
  id: string;
  adjustmentNumber: string;
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  reason: string;
  notes: string;
  signerName: string;
  createdAt: string;
};

function apiMessage(err: unknown): string {
  const data = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (typeof data === 'string' && data.trim()) return data;
  if (Array.isArray(data) && typeof data[0] === 'string') return data[0];
  return err instanceof Error ? err.message : 'Error';
}

function apiStatus(err: unknown): number {
  return Number((err as { response?: { status?: number } })?.response?.status || 0);
}

export const AdminPlatformReconciliation: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { t, language } = useLanguage();
  const isAr = language === 'ar';
  const copy = t.admin.billing.platformReconciliation;
  const currentAdmin = useAdminStore((s) => s.currentAdmin);
  const canBill = useAdminPermissionsStore((s) => s.canPerform)('billing', 'edit');
  const role = currentAdmin?.role;
  const canEdit = canBill && (role === 'ADMIN' || role === 'SUPER_ADMIN');
  const [type, setType] = useState<'CREDIT' | 'DEBIT'>('CREDIT');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [signerName, setSignerName] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);
  const [hidden, setHidden] = useState(false);
  const savingRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await client.get('/payments/admin/platform-reconciliation');
      setRows(Array.isArray(response.data?.data) ? response.data.data : []);
    } catch (err) {
      if (apiStatus(err) === 403) {
        setHidden(true);
        return;
      }
      setError(apiMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const ready = acknowledged
    && Number(amount) >= 0.01
    && reason.trim().length >= 10
    && notes.trim().length >= 10
    && signerName.trim().length >= 2;

  const submit = async () => {
    if (savingRef.current || !canEdit || !acknowledged || !ready) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await client.post('/payments/admin/platform-reconciliation', {
        type,
        amount: Number(amount),
        reason: reason.trim(),
        notes: notes.trim(),
        signerName: signerName.trim(),
        acknowledged,
        idempotencyKey,
      });
      setAmount('');
      setReason('');
      setNotes('');
      setSignerName('');
      setAcknowledged(false);
      setType('CREDIT');
      setIdempotencyKey(crypto.randomUUID());
      await load();
      await useAdminStore.getState().fetchAdminFinancials();
      await useAdminStore.getState().fetchFinancialFeed(true);
      onSaved?.();
    } catch (err) {
      if (apiStatus(err) === 409) setIdempotencyKey(crypto.randomUUID());
      setError(apiMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const field = 'mt-1 w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white text-xs [color-scheme:dark]';

  if (hidden) return null;

  return (
    <GlassCard className="p-4 sm:p-6 no-entrance-anim border-gold-500/20" enableHover={false}>
      <div className="flex items-start gap-3">
        <div className="p-2.5 bg-gold-500/10 rounded-xl border border-gold-500/20 shrink-0">
          <Scale className="text-gold-400" size={20} />
        </div>
        <div>
          <h3 className="text-base font-black text-white">{copy.title}</h3>
          <p className="text-[11px] text-white/45 mt-1 leading-relaxed">{copy.hint}</p>
        </div>
      </div>

      {canEdit && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-5">
          <label className="text-[11px] font-bold text-white/50">{isAr ? 'النوع' : 'Type'}
            <select value={type} onChange={(e) => setType(e.target.value as 'CREDIT' | 'DEBIT')} className={field}>
              <option value="CREDIT">{copy.credit}</option>
              <option value="DEBIT">{copy.debit}</option>
            </select>
          </label>
          <label className="text-[11px] font-bold text-white/50">{copy.amount}
            <input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
          </label>
          <label className="text-[11px] font-bold text-white/50 md:col-span-2">{copy.reason}
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className={field} />
          </label>
          <label className="text-[11px] font-bold text-white/50 md:col-span-2">{copy.notes}
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={field} />
          </label>
          <label className="text-[11px] font-bold text-white/50 md:col-span-2">{copy.signerName}
            <input value={signerName} onChange={(e) => setSignerName(e.target.value)} className={field} />
          </label>
          <label className="md:col-span-2 flex items-start gap-2 text-[11px] text-white/70 font-bold">
            <input type="checkbox" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} className="mt-0.5" />
            <span>{copy.acknowledge}</span>
          </label>
          <div className="md:col-span-2">
            <button
              type="button"
              disabled={saving || !ready}
              onClick={() => void submit()}
              className="px-4 py-2 rounded-xl bg-gold-500 text-black text-[11px] font-black inline-flex items-center disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 me-1 animate-spin" />}
              {saving ? copy.saving : copy.save}
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-3 text-xs font-bold text-rose-300">{error}</p>}

      <h4 className="mt-6 text-xs font-black text-white/70">{copy.list}</h4>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[720px] text-xs">
          <thead>
            <tr className="text-white/40">
              <th className="px-2 py-2 text-start font-black">{isAr ? 'الرقم' : 'Number'}</th>
              <th className="px-2 py-2 text-start font-black">{isAr ? 'التاريخ' : 'Date'}</th>
              <th className="px-2 py-2 text-start font-black">{isAr ? 'النوع' : 'Type'}</th>
              <th className="px-2 py-2 text-start font-black">{copy.amount}</th>
              <th className="px-2 py-2 text-start font-black">{copy.reason}</th>
              <th className="px-2 py-2 text-start font-black">{copy.notes}</th>
              <th className="px-2 py-2 text-start font-black">{copy.signerName}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-2 py-6 text-center text-white/40 font-bold">{loading ? '...' : copy.empty}</td></tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-white/5 text-white/80">
                <td className="px-2 py-2 whitespace-nowrap">{row.adjustmentNumber}</td>
                <td className="px-2 py-2 whitespace-nowrap">{new Date(row.createdAt).toLocaleString()}</td>
                <td className="px-2 py-2">{row.type === 'CREDIT' ? copy.credit : copy.debit}</td>
                <td className="px-2 py-2 font-mono">{Number(row.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED</td>
                <td className="px-2 py-2">{row.reason}</td>
                <td className="px-2 py-2">{row.notes}</td>
                <td className="px-2 py-2 whitespace-nowrap">{row.signerName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
};
