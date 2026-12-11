import React, { useState } from 'react';
import { BadgeCheck, MailWarning, PhoneOff } from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useProfileStore } from '../../../stores/useProfileStore';
import { ContactVerifyModal, type VerifiableContact } from './ContactVerifyModal';

/**
 * Verified / not-verified chips for the account email and phone, shown on the profile pages.
 * (Name kept for existing imports; it now covers both contacts.)
 */
export const EmailVerificationStatus: React.FC = () => {
  const { language } = useLanguage();
  const user = useProfileStore((s) => s.user);
  const [open, setOpen] = useState<VerifiableContact | null>(null);

  if (!user || (user.role !== 'CUSTOMER' && user.role !== 'VENDOR')) return null;

  const isAr = language === 'ar';

  const rows: Array<{
    kind: VerifiableContact;
    verifiedAt: string | null | undefined;
    present: boolean;
    verifiedLabel: string;
    pendingLabel: string;
    Icon: typeof MailWarning;
  }> = [
    {
      kind: 'email',
      verifiedAt: user.emailVerifiedAt,
      present: !!user.email,
      verifiedLabel: isAr ? 'البريد الإلكتروني موثّق' : 'Email verified',
      pendingLabel: isAr ? 'البريد الإلكتروني غير موثّق' : 'Email not verified',
      Icon: MailWarning,
    },
    {
      kind: 'phone',
      verifiedAt: user.phoneVerifiedAt,
      present: !!user.phone,
      verifiedLabel: isAr ? 'رقم الجوال موثّق' : 'Phone verified',
      pendingLabel: isAr ? 'رقم الجوال غير موثّق' : 'Phone not verified',
      Icon: PhoneOff,
    },
  ];

  // `undefined` = unknown (profile API unavailable) — show nothing rather than a wrong status.
  const visible = rows.filter((r) => r.present && r.verifiedAt !== undefined);
  if (visible.length === 0) return null;

  return (
    <>
      <div className="space-y-2">
        {visible.map((row) =>
          row.verifiedAt ? (
            <p key={row.kind} className="flex items-center gap-2 text-xs text-green-400">
              <BadgeCheck size={14} aria-hidden="true" />
              {row.verifiedLabel}
            </p>
          ) : (
            <div key={row.kind} className="flex flex-wrap items-center gap-3 text-xs">
              <span className="flex items-center gap-2 text-amber-400">
                <row.Icon size={14} aria-hidden="true" />
                {row.pendingLabel}
              </span>
              <button
                type="button"
                onClick={() => setOpen(row.kind)}
                className="rounded-lg bg-gold-500/10 px-3 py-1 font-bold text-gold-500 hover:text-gold-400 transition-colors"
              >
                {isAr ? 'توثيق الآن' : 'Verify now'}
              </button>
            </div>
          ),
        )}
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
