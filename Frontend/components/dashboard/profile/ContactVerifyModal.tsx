import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, MailCheck, MessageCircle, X } from 'lucide-react';
import { authApi } from '../../../services/api/auth';
import { useProfileStore } from '../../../stores/useProfileStore';
import { formatApiErrorMessage } from '../../../utils/formatApiErrorMessage';

export type VerifiableContact = 'email' | 'phone';

interface ContactVerifyModalProps {
  kind: VerifiableContact;
  /** The contact currently on file (shown masked). */
  value: string;
  language: 'ar' | 'en';
  onClose: () => void;
  onVerified?: () => void;
}

const RESEND_COOLDOWN_SECONDS = 60;

/** u***@example.com — enough for the user to recognise the address, not enough to leak it. */
function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  if (!domain) return email;
  const visible = local.slice(0, 1);
  return `${visible}${'*'.repeat(Math.max(local.length - 1, 2))}@${domain}`;
}

/** +****1234 */
function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `+****${digits.slice(-4)}`;
}

/**
 * One OTP flow for both contacts: email (code by email) and phone (code by WhatsApp).
 * The code is always sent to the contact already on file — never to a client-typed value.
 */
export const ContactVerifyModal: React.FC<ContactVerifyModalProps> = ({
  kind,
  value,
  language,
  onClose,
  onVerified,
}) => {
  const isAr = language === 'ar';
  const isEmail = kind === 'email';
  const [step, setStep] = useState<'intro' | 'code'>('intro');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    try {
      if (isEmail) await authApi.sendEmailVerification(language);
      else await authApi.sendPhoneVerification(language);
      setStep('code');
      setOtp('');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(
        formatApiErrorMessage(
          err,
          isAr ? 'فشل إرسال رمز التحقق' : 'Failed to send the verification code',
          language,
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (otp.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      if (isEmail) {
        const res = await authApi.confirmEmailVerification(otp);
        useProfileStore.setState((state) => ({
          user: state.user
            ? { ...state.user, emailVerifiedAt: res?.emailVerifiedAt ?? new Date().toISOString() }
            : state.user,
        }));
      } else {
        const res = await authApi.confirmPhoneVerification(otp);
        useProfileStore.setState((state) => ({
          user: state.user
            ? { ...state.user, phoneVerifiedAt: res?.phoneVerifiedAt ?? new Date().toISOString() }
            : state.user,
        }));
      }
      onVerified?.();
      onClose();
    } catch (err) {
      setError(
        formatApiErrorMessage(
          err,
          isAr ? 'رمز التحقق غير صحيح' : 'Invalid verification code',
          language,
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const Icon = isEmail ? MailCheck : MessageCircle;
  const title = isEmail
    ? isAr
      ? 'توثيق البريد الإلكتروني'
      : 'Verify your email'
    : isAr
      ? 'توثيق رقم الجوال'
      : 'Verify your phone number';
  const introText = isEmail
    ? isAr
      ? 'سنرسل رمز تحقق مكوّن من 6 أرقام إلى بريدك المسجّل. توثيق البريد يساعدنا على استعادة حسابك وبياناتك إذا فقدت الوصول إليه.'
      : 'We will send a 6-digit code to your registered email. A verified email helps us recover your account and data if you ever lose access.'
    : isAr
      ? 'سنرسل رمز تحقق مكوّن من 6 أرقام إلى رقم جوالك المسجّل عبر واتساب. توثيق الجوال يتيح لنا استعادة حسابك وتأمين تغيير بيانات الدخول.'
      : 'We will send a 6-digit code to your registered phone on WhatsApp. A verified phone lets us recover your account and secure changes to your login details.';
  const codeText = isEmail
    ? isAr
      ? 'أدخل الرمز المرسل إلى بريدك.'
      : 'Enter the code we sent to your email.'
    : isAr
      ? 'أدخل الرمز المرسل إلى واتساب.'
      : 'Enter the code we sent to your WhatsApp.';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-[#1A1814] w-full max-w-md rounded-2xl border border-gold-500/20 overflow-hidden shadow-2xl"
      >
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="w-12 h-12 bg-gold-500/10 rounded-full flex items-center justify-center text-gold-500">
              <Icon size={22} />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X size={18} />
            </button>
          </div>

          <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
          <p className="text-white/60 text-sm mb-2 leading-relaxed">
            {step === 'intro' ? introText : codeText}
          </p>
          <p dir="ltr" className="text-gold-400 text-sm font-mono mb-5 text-start">
            {isEmail ? maskEmail(value) : maskPhone(value)}
          </p>

          {step === 'code' && (
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={isAr ? 'رمز التحقق' : 'Verification code'}
              maxLength={6}
              dir="ltr"
              className="w-full bg-[#151310] border border-white/10 rounded-xl px-4 py-3 text-white focus:border-gold-500 outline-none mb-4 tracking-widest text-center text-lg"
              disabled={busy}
              autoFocus
            />
          )}

          {error && (
            <p className="text-sm text-red-400 mb-4 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-white/10 text-white hover:bg-white/5 transition-colors font-bold"
              disabled={busy}
            >
              {isAr ? 'لاحقاً' : 'Later'}
            </button>
            <button
              type="button"
              onClick={step === 'intro' ? sendCode : confirm}
              disabled={busy || (step === 'code' && otp.length !== 6)}
              className="flex-1 py-3 px-4 rounded-xl bg-gold-500 text-black hover:bg-gold-600 transition-colors font-bold disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              {step === 'intro' ? (isAr ? 'إرسال الرمز' : 'Send code') : isAr ? 'تأكيد' : 'Confirm'}
            </button>
          </div>

          {step === 'code' && (
            <button
              type="button"
              onClick={sendCode}
              disabled={busy || cooldown > 0}
              className="mt-4 w-full text-center text-sm text-gold-400 hover:text-gold-300 disabled:text-white/30"
            >
              {cooldown > 0
                ? isAr
                  ? `إعادة الإرسال بعد ${cooldown} ثانية`
                  : `Resend in ${cooldown}s`
                : isAr
                  ? 'إعادة إرسال الرمز'
                  : 'Resend code'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};
