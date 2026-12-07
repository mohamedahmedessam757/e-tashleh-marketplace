import React, { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';

/** Start of 1 Jan 2027 in Asia/Dubai (UTC+4, no daylight saving). */
export const OFFICIAL_LAUNCH_AT = Date.parse('2027-01-01T00:00:00+04:00');

/** Browsers clamp setTimeout delays above this signed 32-bit limit. */
const MAX_TIMEOUT_MS = 2_147_483_647;

export function isBeforeOfficialLaunch(now = Date.now()): boolean {
  if (!Number.isFinite(OFFICIAL_LAUNCH_AT) || !Number.isFinite(now)) return false;
  return now < OFFICIAL_LAUNCH_AT;
}

interface OfficialLaunchNoticeProps {
  /**
   * Clock override for the local preview only.
   * The customer home omits this and follows the device clock.
   */
  now?: number;
}

export const OfficialLaunchNotice: React.FC<OfficialLaunchNoticeProps> = ({ now }) => {
  const { language } = useLanguage();
  const [visible, setVisible] = useState(() => isBeforeOfficialLaunch(now ?? Date.now()));

  useEffect(() => {
    if (now != null) {
      setVisible(isBeforeOfficialLaunch(now));
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const sync = () => {
      const open = isBeforeOfficialLaunch();
      setVisible(open);
      if (!open || !Number.isFinite(OFFICIAL_LAUNCH_AT)) return;
      const remaining = OFFICIAL_LAUNCH_AT - Date.now();
      if (remaining <= 0) {
        setVisible(false);
        return;
      }
      timer = setTimeout(sync, Math.min(remaining, MAX_TIMEOUT_MS));
    };

    const onWake = () => {
      if (timer) clearTimeout(timer);
      sync();
    };

    sync();
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
    };
  }, [now]);

  if (!visible) return null;

  const isAr = language === 'ar';
  const title = isAr ? 'التشغيل الرسمي للمنصة' : 'Official platform launch';
  const body = isAr
    ? 'المنصة حالياً في مرحلة ما قبل الإطلاق. يبدأ التشغيل الرسمي في 1 يناير 2027.'
    : 'The platform is not officially live yet. Official operation begins on 1 January 2027.';

  return (
    <div
      role="status"
      aria-label={title}
      className="relative overflow-hidden rounded-2xl border border-[#A88B3E]/40 bg-gradient-to-l from-[#A88B3E]/15 via-[#1A1814] to-[#1A1814] p-4 shadow-lg"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0 rounded-xl bg-[#A88B3E]/20 p-2 text-[#E6C56A]" aria-hidden="true">
          <Calendar size={18} />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-black text-white">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-white/75">{body}</p>
        </div>
      </div>
    </div>
  );
};
