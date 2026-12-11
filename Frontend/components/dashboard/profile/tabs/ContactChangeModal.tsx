import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Lock, X } from 'lucide-react';
import { authApi } from '../../../../services/api/auth';
import { formatApiErrorMessage } from '../../../../utils/formatApiErrorMessage';

type ContactField = 'email' | 'phone';

interface ContactChangeModalProps {
  field: ContactField;
  language: 'ar' | 'en';
  onClose: () => void;
  onSuccess: (field: ContactField, value: string) => void;
}

type Step = 'proof' | 'input' | 'otp';

/**
 * Three-step, security-gated contact change:
 *   1. proof  — code to the OTHER verified channel (phone change -> email, email change -> WhatsApp phone)
 *   2. input  — proof code + the new contact; a code is then sent to the NEW contact
 *   3. otp    — code from the new contact; only now is it adopted
 */
export const ContactChangeModal: React.FC<ContactChangeModalProps> = ({
  field,
  language,
  onClose,
  onSuccess,
}) => {
  const isAr = language === 'ar';
  const [step, setStep] = useState<Step>('proof');
  const [proofTarget, setProofTarget] = useState('');
  const [proofCode, setProofCode] = useState('');
  const [newValue, setNewValue] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title =
    field === 'email'
      ? isAr
        ? 'تغيير البريد الإلكتروني'
        : 'Change email'
      : isAr
        ? 'تغيير رقم الجوال'
        : 'Change phone number';

  // The proof always goes through the channel that is NOT being changed.
  const proofChannelLabel =
    field === 'phone'
      ? isAr
        ? 'بريدك الإلكتروني الموثّق'
        : 'your verified email'
      : isAr
        ? 'رقم جوالك الموثّق عبر واتساب'
        : 'your verified phone on WhatsApp';

  const fail = (err: unknown, fallback: string) =>
    setError(formatApiErrorMessage(err, fallback, language));

  const handleSendProof = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await authApi.sendContactChangeProof(field, language);
      setProofTarget(res?.maskedTarget ?? '');
      setProofCode('');
      setStep('input');
    } catch (err) {
      fail(err, isAr ? 'فشل إرسال رمز التحقق' : 'Failed to send verification code');
    } finally {
      setBusy(false);
    }
  };

  const handleInit = async () => {
    if (!newValue.trim() || proofCode.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      await authApi.initContactChange(field, newValue.trim(), proofCode);
      setOtp('');
      setStep('otp');
    } catch (err) {
      fail(err, isAr ? 'فشل إرسال رمز التحقق' : 'Failed to send verification code');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    if (!otp.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authApi.verifyContactChange(field, newValue.trim(), otp.trim());
      onSuccess(field, res?.value || newValue.trim());
      onClose();
    } catch (err) {
      fail(err, isAr ? 'رمز التحقق غير صحيح' : 'Invalid verification code');
    } finally {
      setBusy(false);
    }
  };

  const description =
    step === 'proof'
      ? isAr
        ? `حفاظاً على أمان حسابك، سنرسل أولاً رمز تحقق إلى ${proofChannelLabel} للتأكد أنك صاحب الحساب.`
        : `To keep your account safe, we first send a code to ${proofChannelLabel} to confirm it is you.`
      : step === 'input'
        ? isAr
          ? 'أدخل الرمز الذي وصلك، ثم القيمة الجديدة. سنرسل رمزاً إلى الوسيلة الجديدة قبل تطبيق التغيير.'
          : 'Enter the code you received, then the new value. We will send a code to the new contact before applying the change.'
        : isAr
          ? 'أدخل رمز التحقق المرسل إلى الوسيلة الجديدة.'
          : 'Enter the verification code sent to your new contact.';

  const primaryLabel =
    step === 'proof'
      ? isAr
        ? 'إرسال الرمز'
        : 'Send code'
      : step === 'input'
        ? isAr
          ? 'التالي'
          : 'Next'
        : isAr
          ? 'تأكيد'
          : 'Confirm';

  const primaryDisabled =
    busy ||
    (step === 'input' && (!newValue.trim() || proofCode.length !== 6)) ||
    (step === 'otp' && !otp.trim());

  const onPrimary = step === 'proof' ? handleSendProof : step === 'input' ? handleInit : handleVerify;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#1A1814] w-full max-w-md rounded-2xl border border-gold-500/20 overflow-hidden shadow-2xl"
      >
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="w-12 h-12 bg-gold-500/10 rounded-full flex items-center justify-center text-gold-500">
              <Lock size={22} />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5"
            >
              <X size={18} />
            </button>
          </div>

          <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
          <p className="text-white/60 text-sm mb-6 leading-relaxed">{description}</p>

          {step === 'input' && (
            <>
              {proofTarget && (
                <p dir="ltr" className="text-gold-400 text-xs font-mono mb-2 text-start">
                  → {proofTarget}
                </p>
              )}
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={proofCode}
                onChange={(e) => setProofCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={isAr ? 'رمز التحقق من الخطوة الأولى' : 'Code from the first step'}
                maxLength={6}
                dir="ltr"
                className="w-full bg-[#151310] border border-white/10 rounded-xl px-4 py-3 text-white focus:border-gold-500 outline-none mb-3 tracking-widest text-center text-lg"
                disabled={busy}
              />
              <input
                type={field === 'email' ? 'email' : 'tel'}
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder={
                  field === 'email'
                    ? isAr
                      ? 'البريد الجديد'
                      : 'New email'
                    : isAr
                      ? 'رقم الجوال الجديد'
                      : 'New phone number'
                }
                className="w-full bg-[#151310] border border-white/10 rounded-xl px-4 py-3 text-white focus:border-gold-500 outline-none mb-4"
                disabled={busy}
              />
            </>
          )}

          {step === 'otp' && (
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={isAr ? 'رمز التحقق' : 'OTP code'}
              maxLength={6}
              className="w-full bg-[#151310] border border-white/10 rounded-xl px-4 py-3 text-white focus:border-gold-500 outline-none mb-4 tracking-widest text-center text-lg"
              disabled={busy}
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
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={onPrimary}
              disabled={primaryDisabled}
              className="flex-1 py-3 px-4 rounded-xl bg-gold-500 text-black hover:bg-gold-600 transition-colors font-bold disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={16} className="animate-spin" />}
              {primaryLabel}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
