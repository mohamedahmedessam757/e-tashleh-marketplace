import React, { useCallback, useEffect, useState } from 'react';
import { GlassCard } from '../../ui/GlassCard';
import { useLanguage } from '../../../contexts/LanguageContext';
import { client } from '../../../services/api/client';
import { useFinancialTableRealtime } from '../../../hooks/useFinancialTableRealtime';
import { AdminAgentBadge } from './AdminAgentBadge';

type AgentFinance = {
    activeAgents: number;
    sales: number;
    availableBalance: number;
    pendingBalance: number;
    frozenBalance: number;
    pendingWithdrawalsAmount: number;
    pendingWithdrawalsCount: number;
    completedWithdrawalsAmount: number;
    completedWithdrawalsCount: number;
    agents: Array<{
        id: string;
        name: string;
        status: string;
        availableBalance: number;
        pendingBalance: number;
        frozenBalance: number;
    }>;
};

const money = (value: number) => `${Number(value || 0).toLocaleString()} AED`;

export const AdminAgentFinance: React.FC = () => {
    const { t, language } = useLanguage();
    const isAr = language === 'ar';
    const copy = t.admin.billing.agentFinance;
    const [data, setData] = useState<AgentFinance | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await client.get('/payments/admin/agent-finance');
            setData(res.data);
            setError(null);
        } catch (err: any) {
            setError(err?.response?.data?.message || (isAr ? 'تعذر تحميل أرقام الوكلاء' : 'Could not load agent figures'));
        }
    }, [isAr]);

    useEffect(() => {
        void load();
    }, [load]);

    useFinancialTableRealtime(load, ['stores', 'withdrawal_requests', 'payment_transactions']);

    const cards = [
        { label: copy.activeAgents, value: String(data?.activeAgents ?? 0) },
        { label: copy.sales, value: money(data?.sales ?? 0) },
        { label: copy.available, value: money(data?.availableBalance ?? 0) },
        { label: copy.pending, value: money(data?.pendingBalance ?? 0) },
        { label: copy.frozen, value: money(data?.frozenBalance ?? 0) },
        { label: copy.pendingWithdrawals, value: `${money(data?.pendingWithdrawalsAmount ?? 0)} · ${data?.pendingWithdrawalsCount ?? 0}` },
        { label: copy.completedWithdrawals, value: `${money(data?.completedWithdrawalsAmount ?? 0)} · ${data?.completedWithdrawalsCount ?? 0}` },
    ];

    return (
        <div className="space-y-6">
            <p className="text-xs text-white/50 leading-relaxed">{copy.note}</p>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {cards.map((card) => (
                    <GlassCard key={card.label} className="p-5 bg-[#151310] border-white/5">
                        <p className="text-[10px] font-black text-white/30 uppercase mb-2">{card.label}</p>
                        <p className="text-lg font-black text-white font-mono">{card.value}</p>
                    </GlassCard>
                ))}
            </div>
            <div className="md:hidden space-y-3">
                {(data?.agents || []).map((agent) => (
                    <GlassCard key={agent.id} className="p-4 border-white/5">
                        <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-black text-white">{agent.name}</span>
                            <AdminAgentBadge kind="PLATFORM_AGENT" />
                        </div>
                        <p className="text-xs text-white/50">{agent.status}</p>
                        <p className="text-xs text-emerald-400 font-mono mt-2">{copy.available}: {money(agent.availableBalance)}</p>
                        <p className="text-xs text-amber-400 font-mono">{copy.pending}: {money(agent.pendingBalance)}</p>
                        <p className="text-xs text-rose-400 font-mono">{copy.frozen}: {money(agent.frozenBalance)}</p>
                    </GlassCard>
                ))}
            </div>
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/5">
                <table className="w-full text-sm">
                    <thead className="text-[10px] uppercase text-white/30">
                        <tr>
                            <th className="text-start px-4 py-3">{copy.agent}</th>
                            <th className="text-start px-4 py-3">{copy.status}</th>
                            <th className="text-start px-4 py-3">{copy.available}</th>
                            <th className="text-start px-4 py-3">{copy.pending}</th>
                            <th className="text-start px-4 py-3">{copy.frozen}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(data?.agents || []).map((agent) => (
                            <tr key={agent.id} className="border-t border-white/5">
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-white">{agent.name}</span>
                                        <AdminAgentBadge kind="PLATFORM_AGENT" />
                                    </div>
                                </td>
                                <td className="px-4 py-3 text-white/60">{agent.status}</td>
                                <td className="px-4 py-3 font-mono text-emerald-400">{money(agent.availableBalance)}</td>
                                <td className="px-4 py-3 font-mono text-amber-400">{money(agent.pendingBalance)}</td>
                                <td className="px-4 py-3 font-mono text-rose-400">{money(agent.frozenBalance)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
