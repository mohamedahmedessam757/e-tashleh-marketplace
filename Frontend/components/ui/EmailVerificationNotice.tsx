import React, { useState } from 'react';
import { MailWarning, PhoneOff } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useProfileStore } from '../../stores/useProfileStore';
import { ContactVerifyModal, type VerifiableContact } from '../dashboard/profile/ContactVerifyModal';

/**
 * Persistent (non-blocking) reminders for customers and merchants whose email and/or phone has
 * not been proven with an OTP yet. Each banner disappears by itself as soon as the profile
 * reports a verification timestamp — nothing to dismiss, nothing to maintain.
 *
 * Account recovery and contact changes only trust verified contacts, so both matter.
 */
export const EmailVerificationNotice: React.FC = () => {
  const { language } = useLanguage();
  const user = useProfileStore((s) => s.user);
  const [open, setOpen] = useState<VerifiableContact | null>(null);

  if (!user || (user.role !== 'CUSTOMER' && user.role !== 'VENDOR')) return null;

  const isAr = language === 'ar';

  // Only an explicit `null` from the API means "not verified". `undefined` means the state is
  // unknown (profile not loaded / API unavailable), so we stay quiet instead of nagging wrongly.
  const emailPending = !!user.email && user.emailVerifiedAt === null;
  const phonePending = !!user.phone && user.phoneVerifiedAt === null;

  if (!emailPending && !phonePending) return null;

  const cards: Array<{
    kind: VerifiableContact;
    title: string;
    body: string;
    Icon: typeof MailWarning;
  }> = [];
  if (emailPending) {
    cards.push({
      kind: 'email',
      Icon: MailWarning,
      title: isAr ? 'وثّق بريدك الإلكتروني' : 'Verify your email',
      body: isAr
        ? 'نرجو توثيق البريد الإلكتروني حتى لا يتعذّر علينا استعادة بياناتك في حال فقدان الحساب.'
        : 'Please verify your email so we can restore your data if you ever lose access to your account.',
    });
  }
  if (phonePending) {
    cards.push({
      kind: 'phone',
      Icon: PhoneOff,
      title: isAr ? 'وثّق رقم جوالك' : 'Verify your phone number',
      body: isAr
        ? 'نرجو توثيق رقم الجوال عبر واتساب لنتمكن من استعادة حسابك وتأمين أي تغيير في بيانات الدخول.'
        : 'Please verify your phone on WhatsApp so we can recover your account and secure any change to your login details.',
    });
  }

  return (
    <>
      <div className="space-y-3">
        {cards.map(({ kind, title, body, Icon }) => (
          <div
            key={kind}
            role="status"
            aria-label={title}
            className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-l from-amber-500/10 via-[#1A1814] to-[#1A1814] p-4 shadow-lg"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 shrink-0 rounded-xl bg-amber-500/20 p-2 text-amber-400" aria-hidden="true">
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-white">{title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-white/75">{body}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(kind)}
                className="shrink-0 rounded-xl bg-gold-500 px-4 py-2 text-sm font-bold text-black hover:bg-gold-600 transition-colors"
              >
                {isAr ? 'توثيق الآن' : 'Verify now'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {open && (
        <ContactVerifyModal
          kind={open}
          value={(open === 'email' ? user.email : user.phone) ?? ''}
          language={isAr ? 'ar' : 'en'}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
};
