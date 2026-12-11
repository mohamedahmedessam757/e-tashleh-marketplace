import React, { useState, useEffect, useCallback } from 'react';
import { GlassCard } from '../../ui/GlassCard';
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  Snowflake,
  Copy,
  ExternalLink,
  RefreshCw,
  Ban,
} from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { client } from '../../../services/api/client';
import { supabase } from '../../../services/supabase';
import { AdminSearchInput } from './AdminSearchInput';
import { formatApiErrorMessage } from '../../../utils/formatApiErrorMessage';

interface RecoveryRequest {
  id: string;
  userId: string;
  userName: string;
  caseType: string;
  oldPhone: string | null;
  newPhone: string | null;
  oldEmail: string | null;
  newEmail: string | null;
  userPhone: string | null;
  userEmail: string | null;
  status: string;
  rejectionReason: string | null;
  balanceSnapshot: number;
  openOrdersCount: number;
  disputesCount: number;
  createdAt: string;
  userRole: string;
  withdrawalsFrozen: boolean;
  recoveryFreezeActive: boolean;
  resumeTokenExpiresAt: string | null;
  resumeTokenState: 'none' | 'active' | 'expired';
}

function tokenStateOf(row: {
  status?: string;
  resumeTokenState?: string;
  resumeTokenExpiresAt?: string | null;
}): 'none' | 'active' | 'expired' {
  if (row.resumeTokenState === 'none' || row.resumeTokenState === 'active' || row.resumeTokenState === 'expired') {
    return row.resumeTokenState;
  }
  if (row.status !== 'APPROVED_AWAITING_CONTACTS') return 'none';
  if (!row.resumeTokenExpiresAt) return 'expired';
  return new Date(row.resumeTokenExpiresAt).getTime() > Date.now() ? 'active' : 'expired';
}

export const AccountRecoveries: React.FC = () => {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const [requests, setRequests] = useState<RecoveryRequest[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastResumeToken, setLastResumeToken] = useState<{
    id: string;
    token: string;
    emailed: boolean;
  } | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const fetchRequests = useCallback(async (search?: string) => {
    try {
      setLoadError(null);
      const res = await client.get('/auth/recovery/admin/requests', {
        params: search?.trim() ? { search: search.trim() } : undefined,
      });
      const data = res.data;
      const mapped = data.map((r: any) => ({
        id: r.id,
        userId: r.userId,
        userName: r.user?.name || r.userName || 'Unknown',
        caseType: r.caseType || 'LOST_PHONE',
        oldPhone: r.oldPhone,
        newPhone: r.newPhone,
        oldEmail: r.oldEmail,
        newEmail: r.newEmail,
        userPhone: r.userPhone ?? r.user?.phone ?? null,
        userEmail: r.userEmail ?? r.user?.email ?? null,
        status: r.status,
        rejectionReason: r.rejectionReason ?? null,
        withdrawalsFrozen: Boolean(r.withdrawalsFrozen),
        recoveryFreezeActive: Boolean(r.recoveryFreezeActive),
        resumeTokenExpiresAt: r.resumeTokenExpiresAt ?? null,
        resumeTokenState: tokenStateOf(r),
        balanceSnapshot: Number(r.balanceSnapshot),
        openOrdersCount: r.openOrdersCount,
        disputesCount: r.disputesCount,
        createdAt: r.createdAt,
        userRole: r.userRole || r.user?.role,
      }));
      setRequests(mapped);
    } catch (err: any) {
      console.error(err);
      const status = err?.response?.status;
      if (status === 403) {
        setLoadError(
          isAr
            ? 'لا تملك صلاحية عرض طلبات الاسترجاع (security-audit).'
            : 'Missing permission to view recovery requests (security-audit).',
        );
      } else {
        setLoadError(
          isAr
            ? 'تعذّر تحميل طلبات الاسترجاع. حاول مرة أخرى.'
            : 'Failed to load recovery requests. Please try again.',
        );
      }
      setRequests([]);
    } finally {
      setIsLoading(false);
    }
  }, [isAr]);

  useEffect(() => {
    const channel = supabase
      .channel('account-recovery-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'account_recovery_requests',
        },
        () => {
          fetchRequests(searchTerm);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchRequests, searchTerm]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchRequests(searchTerm);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchTerm, fetchRequests]);

  const handleAction = async (id: string, action: 'APPROVE' | 'REJECT') => {
    let rejectionReason: string | undefined;
    if (action === 'REJECT') {
      const warned = window.confirm(
        isAr
          ? 'تنبيه: سبب الرفض سيُرسل إلى الإيميل المسجّل للعميل/التاجر. المتابعة؟'
          : 'Warning: the rejection reason will be emailed to the registered address. Continue?',
      );
      if (!warned) return;
      rejectionReason =
        window.prompt(
          isAr
            ? 'سبب الرفض (إلزامي — سيُرسل بالإيميل):'
            : 'Rejection reason (required — will be emailed):',
        ) || undefined;
      if (!rejectionReason || rejectionReason.trim().length < 5) {
        alert(
          isAr
            ? 'سبب الرفض إلزامي (5 أحرف على الأقل) وسيُرسل للبريد المسجّل.'
            : 'Rejection reason is required (min 5 chars) and will be emailed.',
        );
        return;
      }
    } else if (
      !window.confirm(
        isAr
          ? 'الموافقة ستُرسل رمز الاستكمال تلقائياً إلى الإيميل المسجّل. المتابعة؟'
          : 'Approval will email the resume token to the registered address. Continue?',
      )
    ) {
      return;
    }

    try {
      const res = await client.post('/auth/recovery/admin/resolve', {
        requestId: id,
        action,
        rejectionReason,
      });
      if (res.data?.resumeToken) {
        setLastResumeToken({ id, token: res.data.resumeToken, emailed: Boolean(res.data.emailSent) });
        const emailed = res.data.emailSent
          ? isAr
            ? `تم إرسال الرمز إلى ${res.data.maskedEmail || 'الإيميل المسجّل'}.`
            : `Token emailed to ${res.data.maskedEmail || 'registered email'}.`
          : isAr
            ? 'تعذّر إرسال الإيميل — انسخ الرمز ووصّله يدوياً.'
            : 'Email failed — copy the token and deliver it manually.';
        window.alert(
          (isAr
            ? 'تمت الموافقة. انسخ رمز الاستكمال الآن (يظهر مرة واحدة).\n'
            : 'Approved. Copy the resume token now (shown once).\n') + emailed,
        );
      } else if (action === 'REJECT') {
        const emailed = res.data?.emailSent
          ? isAr
            ? `تم إرسال سبب الرفض إلى ${res.data.maskedEmail || 'الإيميل المسجّل'}.`
            : `Rejection emailed to ${res.data.maskedEmail || 'registered email'}.`
          : isAr
            ? 'تم الرفض؛ تعذّر إرسال إيميل السبب.'
            : 'Rejected; reason email failed.';
        window.alert(emailed);
      }
      fetchRequests(searchTerm);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      alert(
        (Array.isArray(msg) ? msg[0] : msg) ||
          (isAr ? 'فشلت العملية' : 'Action failed'),
      );
    }
  };

  const handleFreeze = async (userId: string) => {
    const note =
      window.prompt(
        isAr
          ? 'ملاحظة التجميد اليدوي (احتيال/استيلاء):'
          : 'Manual freeze note (fraud/takeover):',
      ) || undefined;
    if (
      !window.confirm(
        isAr
          ? 'تجميد الحساب يدوياً (سحب + تعليق مؤقت)؟'
          : 'Manually freeze this account (withdrawals + temporary suspend)?',
      )
    ) {
      return;
    }
    try {
      await client.post('/auth/recovery/admin/freeze-user', { userId, note });
      alert(isAr ? 'تم تجميد الحساب' : 'Account frozen');
    } catch (err) {
      alert(formatApiErrorMessage(err, isAr ? 'فشل التجميد' : 'Freeze failed', isAr ? 'ar' : 'en'));
    }
  };

  const handleReissue = async (id: string) => {
    if (
      !window.confirm(
        isAr
          ? 'سيُلغى الرمز السابق فوراً. الرمز الجديد صالح 24 ساعة، ويظهر مرة واحدة هنا فقط، ولن يُرسل إلى الإيميل المسجّل. المتابعة؟'
          : 'The previous token stops working immediately. The new token lasts 24 hours, is shown once here only, and is not emailed. Continue?',
      )
    ) {
      return;
    }
    setActingId(id);
    try {
      const res = await client.post('/auth/recovery/admin/reissue-token', { requestId: id });
      setLastResumeToken({ id, token: res.data.resumeToken, emailed: false });
      window.alert(
        isAr
          ? 'تم إصدار رمز جديد. انسخه الآن. لم يُرسل بالبريد، والرمز السابق لم يعد صالحاً.'
          : 'A new token was issued. Copy it now. It was not emailed, and the previous token no longer works.',
      );
      fetchRequests(searchTerm);
    } catch (err) {
      alert(formatApiErrorMessage(err, isAr ? 'تعذّر إصدار الرمز' : 'Could not reissue the token', isAr ? 'ar' : 'en'));
    } finally {
      setActingId(null);
    }
  };

  const handleClose = async (row: RecoveryRequest) => {
    const reason =
      window.prompt(
        isAr
          ? 'سبب الإغلاق (إلزامي، 5 أحرف على الأقل). يُحفظ في السجل ولا يُرسل:'
          : 'Close reason (required, at least 5 characters). It is stored and not emailed:',
      ) || '';
    if (reason.trim().length < 5) {
      alert(
        isAr
          ? 'سبب الإغلاق إلزامي (5 أحرف على الأقل).'
          : 'A close reason of at least 5 characters is required.',
      );
      return;
    }
    const willLift = row.recoveryFreezeActive;
    const confirmed = window.confirm(
      willLift
        ? isAr
          ? 'سيُغلق الطلب ويُفك تجميد السحب الناتج عن الاسترداد. الجوال والإيميل لن يتغيّرا، ولن يُرسل أي إيميل. المتابعة؟'
          : 'The request will be closed and the recovery withdrawal freeze lifted. Phone and email stay unchanged, and nothing is emailed. Continue?'
        : isAr
          ? 'سيُغلق الطلب. تجميد السحب الحالي سيبقى. الجوال والإيميل لن يتغيّرا، ولن يُرسل أي إيميل. المتابعة؟'
          : 'The request will be closed. The current withdrawal freeze stays. Phone and email stay unchanged, and nothing is emailed. Continue?',
    );
    if (!confirmed) return;
    setActingId(row.id);
    try {
      const res = await client.post('/auth/recovery/admin/close', { requestId: row.id, reason: reason.trim() });
      const lifted = Boolean(res.data?.freezeLifted);
      window.alert(
        lifted
          ? isAr
            ? 'تم إغلاق الطلب وفك تجميد السحب. لم تتغير بيانات الدخول.'
            : 'Request closed and the withdrawal freeze lifted. Login details were not changed.'
          : isAr
            ? 'تم إغلاق الطلب. تجميد السحب بقي كما هو، ولم تتغير بيانات الدخول.'
            : 'Request closed. The withdrawal freeze was kept, and login details were not changed.',
      );
      fetchRequests(searchTerm);
    } catch (err) {
      alert(formatApiErrorMessage(err, isAr ? 'تعذّر إغلاق الطلب' : 'Could not close the request', isAr ? 'ar' : 'en'));
    } finally {
      setActingId(null);
    }
  };

  const navigateToProfile = (userId: string, role: string) => {
    const isMerchant = role === 'VENDOR' || role === 'merchant';
    const path = isMerchant ? 'store-profile' : 'customer-profile';
    window.dispatchEvent(new CustomEvent('admin-nav', { detail: { path, id: userId } }));
  };

  const caseLabel = (t: string) => {
    if (t === 'LOST_BOTH') return isAr ? 'فقد الاتنين (عالي الخطورة)' : 'Lost both (High Risk)';
    if (t === 'LOST_EMAIL') return isAr ? 'فقد الإيميل' : 'Lost email';
    return isAr ? 'فقد الجوال' : 'Lost phone';
  };

  const statusLabel = (row: RecoveryRequest) => {
    if (row.status === 'APPROVED_AWAITING_CONTACTS' && row.resumeTokenState === 'expired') {
      return isAr ? 'انتهت صلاحية رمز الاستكمال' : 'Resume token expired';
    }
    const map: Record<string, [string, string]> = {
      PENDING_REVIEW: ['قيد المراجعة', 'Pending review'],
      APPROVED_AWAITING_CONTACTS: ['بانتظار بيانات جديدة', 'Awaiting new contacts'],
      APPROVED: ['مكتمل', 'Completed'],
      REJECTED: ['مرفوض', 'Rejected'],
      CLOSED: ['مغلق', 'Closed'],
    };
    const pair = map[row.status] || [row.status, row.status];
    return isAr ? pair[0] : pair[1];
  };

  return (
    <GlassCard className="p-6">
      <div className="flex justify-between items-center mb-6 gap-4 flex-wrap">
        <h3 className="text-xl font-bold text-white flex items-center gap-3">
          <ShieldAlert className="text-orange-500" />
          {isAr ? 'مراجعات استرجاع الحسابات' : 'Account Recovery Reviews'}
        </h3>
        <AdminSearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAr ? 'بحث بالاسم، الرقم أو المعرف...' : 'Search name, phone or ID...'}
          className="w-72"
        />
      </div>

      {loadError && (
        <div className="mb-4 p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-sm text-red-200">
          {loadError}
        </div>
      )}

      {lastResumeToken && (
        <div className="mb-4 p-4 rounded-xl border border-gold-500/40 bg-gold-500/10 text-sm text-gold-100">
          <div className="font-bold mb-2">
            {lastResumeToken.emailed
              ? isAr
                ? 'رمز الاستكمال (يُعرض مرة واحدة، وأُرسل أيضاً إلى الإيميل المسجّل)'
                : 'Resume token (shown once, and also emailed to the registered address)'
              : isAr
                ? 'رمز الاستكمال (يُعرض مرة واحدة. لم يُرسل بالبريد — سلّمه لصاحب الحساب بعد التحقق من هويته)'
                : 'Resume token (shown once. It was not emailed — hand it to the account owner after you verify their identity)'}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <code className="text-xs break-all bg-black/40 px-2 py-1 rounded">
              {lastResumeToken.token}
            </code>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-gold-300 hover:text-white"
              onClick={() => navigator.clipboard.writeText(lastResumeToken.token)}
            >
              <Copy size={14} /> {isAr ? 'نسخ' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[900px]">
          <thead>
            <tr className="border-b border-white/[0.05] text-[10px] text-white/30 uppercase tracking-[0.15em] font-black bg-black/20">
              <th className="py-4 px-4 text-start">{isAr ? 'النوع' : 'Case'}</th>
              <th className="py-4 px-4 text-start">{isAr ? 'المستخدم' : 'User'}</th>
              <th className="py-4 px-4 text-start">{isAr ? 'البيانات' : 'Details'}</th>
              <th className="py-4 px-4 text-start">{isAr ? 'المخاطر' : 'Risk'}</th>
              <th className="py-4 px-4 text-start">{isAr ? 'الحالة' : 'Status'}</th>
              <th className="py-4 px-4 text-end">{isAr ? 'إجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-white/40">
                  {isAr ? 'جاري التحميل...' : 'Loading...'}
                </td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-white/20">
                  {loadError
                    ? isAr
                      ? '—'
                      : '—'
                    : isAr
                      ? 'لا توجد طلبات'
                      : 'No requests'}
                </td>
              </tr>
            ) : (
              requests.map((r) => {
                const isHighRiskPending =
                  r.caseType === 'LOST_BOTH' && r.status === 'PENDING_REVIEW';
                return (
                <tr
                  key={r.id}
                  className={
                    isHighRiskPending
                      ? 'bg-orange-500/10 hover:bg-orange-500/15 border-l-2 border-orange-400'
                      : 'hover:bg-white/[0.02]'
                  }
                >
                  <td className="py-4 px-4 text-sm text-white/80">
                    <span
                      className={
                        r.caseType === 'LOST_BOTH'
                          ? 'text-orange-300 font-bold'
                          : 'text-white/70'
                      }
                    >
                      {caseLabel(r.caseType)}
                    </span>
                    {isHighRiskPending && (
                      <div className="text-[10px] text-orange-300/80 mt-1 font-bold uppercase tracking-wide">
                        {isAr ? 'يتطلب مراجعة فورية' : 'Needs immediate review'}
                      </div>
                    )}
                    <div className="text-[10px] text-white/30 font-mono mt-1">
                      {r.id.slice(0, 8)}…
                    </div>
                  </td>
                  <td className="py-4 px-4 text-sm text-white">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-gold-300"
                      onClick={() => navigateToProfile(r.userId, r.userRole)}
                    >
                      {r.userName} <ExternalLink size={12} />
                    </button>
                    <div className="text-[10px] text-white/40">{r.userRole}</div>
                  </td>
                  <td className="py-4 px-4 text-xs text-white/70">
                    <ContactFacts
                      title={isAr ? 'الجوال' : 'Phone'}
                      previous={r.oldPhone}
                      next={r.newPhone}
                      current={r.userPhone}
                      previousLabel={isAr ? 'القديم' : 'Previous'}
                      nextLabel={isAr ? 'الجديد' : 'New'}
                      currentLabel={isAr ? 'على الحساب' : 'On account'}
                      missingPrevious={isAr ? 'غير مسجّل' : 'Not on file'}
                      missingNext={isAr ? 'لم يُقدَّم بعد' : 'Not submitted yet'}
                    />
                    <ContactFacts
                      title={isAr ? 'الإيميل' : 'Email'}
                      previous={r.oldEmail}
                      next={r.newEmail}
                      current={r.userEmail}
                      previousLabel={isAr ? 'القديم' : 'Previous'}
                      nextLabel={isAr ? 'الجديد' : 'New'}
                      currentLabel={isAr ? 'على الحساب' : 'On account'}
                      missingPrevious={isAr ? 'غير مسجّل' : 'Not on file'}
                      missingNext={isAr ? 'لم يُقدَّم بعد' : 'Not submitted yet'}
                    />
                  </td>
                  <td className="py-4 px-4 text-xs text-white/60">
                    <div>
                      {Number(r.balanceSnapshot).toFixed(2)} AED
                    </div>
                    <div>
                      {isAr ? 'طلبات:' : 'Orders:'} {r.openOrdersCount} ·{' '}
                      {isAr ? 'نزاعات:' : 'Disputes:'} {r.disputesCount}
                    </div>
                  </td>
                  <td className="py-4 px-4 text-xs text-white/70">
                    <div className={r.resumeTokenState === 'expired' ? 'text-orange-200 font-bold' : undefined}>
                      {statusLabel(r)}
                    </div>
                    {r.status === 'APPROVED_AWAITING_CONTACTS' && r.resumeTokenExpiresAt && (
                      <div dir="ltr" className="text-[10px] text-white/40 mt-1 text-end">
                        {new Date(r.resumeTokenExpiresAt).toLocaleString(isAr ? 'ar' : 'en')}
                      </div>
                    )}
                    {(r.status === 'CLOSED' || r.status === 'REJECTED') && r.rejectionReason && (
                      <div className="text-[10px] text-white/40 mt-1 max-w-[180px]">{r.rejectionReason}</div>
                    )}
                  </td>
                  <td className="py-4 px-4 text-end">
                    <div className="inline-flex flex-wrap gap-2 justify-end">
                      {r.status === 'PENDING_REVIEW' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAction(r.id, 'APPROVE')}
                            disabled={actingId === r.id}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <CheckCircle size={12} /> {isAr ? 'موافقة' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(r.id, 'REJECT')}
                            disabled={actingId === r.id}
                            className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <XCircle size={12} /> {isAr ? 'رفض' : 'Reject'}
                          </button>
                        </>
                      )}
                      {r.status === 'APPROVED_AWAITING_CONTACTS' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReissue(r.id)}
                            disabled={actingId === r.id}
                            className="px-3 py-1.5 rounded-lg bg-gold-500/15 text-gold-200 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <RefreshCw size={12} /> {isAr ? 'إعادة إصدار الرمز' : 'Reissue token'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClose(r)}
                            disabled={actingId === r.id}
                            className="px-3 py-1.5 rounded-lg bg-white/10 text-white/80 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <Ban size={12} />{' '}
                            {r.recoveryFreezeActive
                              ? isAr
                                ? 'إغلاق وفك التجميد'
                                : 'Close and unfreeze'
                              : isAr
                                ? 'إغلاق الطلب'
                                : 'Close request'}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleFreeze(r.userId)}
                        className="px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-200 text-xs font-bold inline-flex items-center gap-1"
                        title={isAr ? 'تجميد يدوي' : 'Manual freeze'}
                      >
                        <Snowflake size={12} /> {isAr ? 'تجميد' : 'Freeze'}
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
};

function ContactFacts({
  title,
  previous,
  next,
  current,
  previousLabel,
  nextLabel,
  currentLabel,
  missingPrevious,
  missingNext,
}: {
  title: string;
  previous: string | null;
  next: string | null;
  current: string | null;
  previousLabel: string;
  nextLabel: string;
  currentLabel: string;
  missingPrevious: string;
  missingNext: string;
}) {
  const line = (label: string, value: string, pending: boolean) => (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-white/35 shrink-0">{label}</span>
      <span dir="ltr" className={`font-mono text-end break-all ${pending ? 'text-white/35' : 'text-white/80'}`}>
        {value}
      </span>
    </div>
  );
  return (
    <div className="mb-2 last:mb-0 min-w-[220px]">
      <div className="text-[10px] text-white/45 mb-0.5">{title}</div>
      {line(previousLabel, previous || missingPrevious, !previous)}
      {line(nextLabel, next || missingNext, !next)}
      {line(currentLabel, current || missingPrevious, !current)}
    </div>
  );
}

export default AccountRecoveries;
