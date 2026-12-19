import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, Check, Loader2 } from 'lucide-react';
import { useCreateOrderStore, peekCreateOrderPrefill, clearCreateOrderPrefill, partHasMedia } from '../../../stores/useCreateOrderStore';
import { useOrderStore } from '../../../stores/useOrderStore';
import { useNotificationStore } from '../../../stores/useNotificationStore';
import { usePlatformSettingsStore } from '../../../stores/usePlatformSettingsStore';
import { useLanguage } from '../../../contexts/LanguageContext';
import { VehicleDetailsStep } from './steps/VehicleDetailsStep';
import { PartDetailsStep } from './steps/PartDetailsStep';
import { PreferencesStep } from './steps/PreferencesStep';
import { ReviewStep } from './steps/ReviewStep';
import { OrderSuccessModal } from './OrderSuccessModal';
import { OrderCreateQuotaBanner } from './OrderCreateQuotaBanner';
import { OrderCreateRuleAlert } from './OrderCreateRuleAlert';
import { hasDuplicatePartNames } from '../../../utils/normalizePartName';
import { ordersApi } from '../../../services/api/orders';
import { PlatformVideoHelp } from '../../ui/PlatformVideoHelp';

function extractApiErrorMessage(error: unknown, fallback: string, preferAr: boolean): string {
  const data = (error as { response?: { data?: any } })?.response?.data;
  if (!data) return fallback;
  if (preferAr && typeof data.messageAr === 'string' && data.messageAr.trim()) return data.messageAr;
  if (!preferAr && typeof data.messageEn === 'string' && data.messageEn.trim()) return data.messageEn;
  // Nest sometimes nests bilingual fields inside message object
  const nested = data.message && typeof data.message === 'object' && !Array.isArray(data.message)
    ? data.message
    : null;
  if (nested) {
    if (preferAr && typeof nested.messageAr === 'string' && nested.messageAr.trim()) return nested.messageAr;
    if (!preferAr && typeof nested.messageEn === 'string' && nested.messageEn.trim()) return nested.messageEn;
    if (typeof nested.message === 'string' && nested.message.trim()) return nested.message;
  }
  if (typeof data.message === 'string' && data.message.trim()) return data.message;
  if (Array.isArray(data.message) && data.message[0]) return String(data.message[0]);
  return fallback;
}

/** Show toast + full red glow banner with the same message text. */
function raiseRuleAlert(
  message: string,
  opts: {
    addNotification: (n: any) => void;
    setRuleAlertMessage: (m: string | null) => void;
    titleKey?: string;
  },
) {
  opts.setRuleAlertMessage(message);
  opts.addNotification({
    type: 'system',
    titleKey: opts.titleKey || 'alert',
    message,
    priority: 'urgent',
  });
}

interface CreateOrderWizardProps {
  onComplete: () => void;
  onNavigate?: (path: string, id?: string) => void;
}

type StepKey = 'vehicle' | 'part' | 'preferences' | 'review';

/**
 * Set in the wizard effect cleanup and cleared by the setup that follows it in the same flush.
 * Stays true only when the screen actually unmounted (no following setup) — then the store resets.
 */
let createOrderWizardResync = false;

export const CreateOrderWizard: React.FC<CreateOrderWizardProps> = ({ onComplete, onNavigate }) => {
  const {
    step,
    setStep,
    submitOrder,
    reset,
    prefillVehicle,
    applyReorderPrefill,
    vehicle,
    parts,
    preferences,
    destinationCountry,
    setShowErrors,
    requestType,
    ensurePartsUploaded,
    isUploadingParts,
    ruleAlertMessage,
    setRuleAlertMessage,
    isReorderPrefill,
    reorderFromOrderId,
  } = useCreateOrderStore();
  const {
    isPreferencesStepEnabled,
    isLoading: isFeatureFlagsLoading,
    fetchSettings: fetchFeatureFlags,
    subscribeToSettings: subscribeFeatureFlags,
  } = usePlatformSettingsStore();
  const { addNotification } = useNotificationStore();
  const { t, language } = useLanguage();

  const NextIcon = language === 'ar' ? ChevronLeft : ChevronRight;
  const PrevIcon = language === 'ar' ? ChevronRight : ChevronLeft;

  const [isReady, setIsReady] = React.useState(false);
  const [shake, setShake] = React.useState(false);
  const [createdOrderId, setCreatedOrderId] = React.useState<string | null>(null);
  const [quotaRefreshKey, setQuotaRefreshKey] = React.useState(0);

  useEffect(() => {
    // True only for the setup that runs immediately after this effect's own cleanup
    // (Strict Mode remount, or a dependency change). A real leave has no following setup,
    // so the microtask below clears the singleton store — otherwise a reorder draft
    // (isReorderPrefill) survives and the next "new order" opens prefilled.
    const keepDraftAcrossResync = createOrderWizardResync;
    createOrderWizardResync = false;

    const prefill = peekCreateOrderPrefill();
    if (prefill?.parts?.length) {
      applyReorderPrefill(prefill);
      clearCreateOrderPrefill();
    } else if (prefill) {
      prefillVehicle({
        make: prefill.make,
        model: prefill.model,
        year: prefill.year,
      });
      clearCreateOrderPrefill();
    } else if (!keepDraftAcrossResync) {
      reset();
    }

    void fetchFeatureFlags();
    const unsub = subscribeFeatureFlags();
    setIsReady(true);
    return () => {
      unsub();
      createOrderWizardResync = true;
      queueMicrotask(() => {
        if (!createOrderWizardResync) return;
        createOrderWizardResync = false;
        useCreateOrderStore.getState().reset();
      });
    };
  }, [fetchFeatureFlags, subscribeFeatureFlags, prefillVehicle, applyReorderPrefill, reset]);

  // Wait for flags so we never flash the step when admin has it OFF
  const SHOW_PREFERENCES_STEP = !isFeatureFlagsLoading && isPreferencesStepEnabled === true;

  // If admin disables preferences while customer is mid-wizard on step 3, skip ahead
  useEffect(() => {
    if (!SHOW_PREFERENCES_STEP && step === 3) {
      setStep(4);
    }
  }, [SHOW_PREFERENCES_STEP, step, setStep]);

  // Logical ids stay 1..4 for navigation; displayNumber is 1..N for visible steps only
  const steps = (
    [
      { id: 1, key: 'vehicle' as StepKey, title: t.dashboard.createOrder.steps.vehicle },
      { id: 2, key: 'part' as StepKey, title: t.dashboard.createOrder.steps.part },
      ...(SHOW_PREFERENCES_STEP
        ? [{ id: 3, key: 'preferences' as StepKey, title: t.dashboard.createOrder.steps.preferences }]
        : []),
      { id: 4, key: 'review' as StepKey, title: t.dashboard.createOrder.steps.review },
    ] as Array<{ id: number; key: StepKey; title: string }>
  ).map((s, index) => ({ ...s, displayNumber: index + 1 }));

  // Adjust step IDs for navigation if preferences is skipped
  const getNextStep = (current: number) => {
    if (current === 2 && !SHOW_PREFERENCES_STEP) return 4;
    return current + 1;
  };

  const getPrevStep = (current: number) => {
    if (current === 4 && !SHOW_PREFERENCES_STEP) return 2;
    return current - 1;
  };

  const handleNext = async () => {
    // Validation Setup
    setShowErrors(true);
    let hasError = false;
    const rules = t.dashboard.createOrder.rules;
    const notify = (message: string) =>
      raiseRuleAlert(message, { addNotification, setRuleAlertMessage });

    if (step === 1) {
      if (!destinationCountry) {
        notify(
          language === 'ar'
            ? 'يرجى اختيار دولة التوصيل'
            : 'Please choose the delivery country',
        );
        hasError = true;
      } else if (!vehicle.make || !vehicle.model || !vehicle.year || !vehicle.vin?.trim()) {
        notify(
          language === 'ar'
            ? 'يرجى تعبئة جميع بيانات المركبة الإلزامية بما فيها رقم الهيكل (VIN)'
            : 'Please fill all mandatory vehicle details including the VIN',
        );
        hasError = true;
      }
    }

    if (step === 2 && !hasError) {
      if (requestType === 'multiple' && parts.length < 2) {
        notify(
          language === 'ar'
            ? 'لقد اخترت (عدة قطع)، يجب إضافة قطعتين على الأقل للمتابعة'
            : 'You selected (Multiple Parts), please add at least 2 parts to continue',
        );
        hasError = true;
      } else if (requestType === 'multiple' && hasDuplicatePartNames(parts.map((p) => p.name))) {
        notify(
          rules?.duplicatePartName ||
            (language === 'ar'
              ? 'لا يمكنك إضافة القطعة نفسها أكثر من مرة داخل هذا الطلب.\nيرجى إضافة قطعة مختلفة.'
              : 'You cannot add the same part more than once in this request.\nPlease add a different part.'),
        );
        hasError = true;
      } else {
        // Validate ALL parts
        const isValid = parts.every(p => p.name && p.description && partHasMedia(p) && p.shippingClass);
        if (!isValid) {
          notify(
            language === 'ar'
              ? 'يرجى تعبئة جميع البيانات الإلزامية وإرفاق صورة واحدة على الأقل والإجابة على أسئلة نوع الشحن لكل قطعة'
              : 'Please fill all mandatory details, attach at least one image, and answer the shipping-class questions for every part',
          );
          hasError = true;
        }
      }

      // Soft pre-check against server quota (authoritative enforcement remains on POST)
      // Skip client-side multiple/single cooldown when this is a validated reorder prefill
      if (!hasError && !isReorderPrefill) {
        try {
          const quota = await ordersApi.getCreateQuota();
          if (requestType === 'multiple' && !quota.multiple.canCreate) {
            notify(
              rules?.multipleCooldown ||
                (language === 'ar'
                  ? 'لا يمكنك تقديم طلب مجمع آخر إلا بعد مرور 24 ساعة على طلبك المجمع السابق (غير الملغى).'
                  : 'You cannot submit another multiple request until 24 hours have passed since your previous active multiple request.'),
            );
            hasError = true;
            setQuotaRefreshKey((k) => k + 1);
          } else if (requestType === 'single') {
            const yearNum = parseInt(vehicle.year, 10);
            const norm = (s: string) =>
              s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ar');
            const blockedLoose = quota.single.blockedVehicles.some(
              (v) =>
                norm(v.make) === norm(vehicle.make) &&
                norm(v.model) === norm(vehicle.model) &&
                Number(v.year) === yearNum,
            );
            if (blockedLoose) {
              notify(
                rules?.singleVehicleDuplicate ||
                  (language === 'ar'
                    ? 'لا يمكنك تقديم أكثر من طلب مفرد واحد خلال 24 ساعة لنفس السيارة.\nإذا كنت تحتاج إلى عدة قطع لنفس السيارة، يرجى استخدام الطلب المجمع، حيث يمكنك إضافة عدة قطع في طلب واحد، مع إمكانية اختيار طريقة الشحن لكل قطعة بشكل منفصل أو شحن جميع القطع معاً.'
                    : 'You cannot submit more than one single request within 24 hours for the same vehicle.\nIf you need multiple parts for the same vehicle, please use a multiple request where you can add several parts in one order and choose shipping per part or combined.'),
              );
              hasError = true;
              setQuotaRefreshKey((k) => k + 1);
            } else if (quota.single.remaining <= 0) {
              notify(
                rules?.singleLimit ||
                  (language === 'ar'
                    ? 'لقد وصلت إلى الحد الأقصى (10) طلبات مفردة خلال 24 ساعة. يمكنك المحاولة مرة أخرى بعد انتهاء المدة.'
                    : 'You have reached the maximum of 10 single requests within 24 hours. Try again after the window resets.'),
              );
              hasError = true;
              setQuotaRefreshKey((k) => k + 1);
            }
          }
        } catch {
          // Soft-fail: backend will still enforce on submit
        }
      }
    }

    if (step === 3 && SHOW_PREFERENCES_STEP && !hasError) {
      if (!preferences.condition) {
        notify(
          language === 'ar' ? 'يرجى اختيار حالة القطعة' : 'Please select part condition',
        );
        hasError = true;
      }
    }

    if (hasError) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }

    // Eager upload when leaving the parts step so confirm is API-only
    if (step === 2) {
      try {
        await ensurePartsUploaded();
      } catch (err) {
        console.error('Part upload failed', err);
        notify(
          language === 'ar' ? 'فشل رفع الملفات. حاول مرة أخرى.' : 'Failed to upload files. Please try again.',
        );
        setShake(true);
        setTimeout(() => setShake(false), 500);
        return;
      }
    }

    // Success (Move Next)
    setRuleAlertMessage(null);
    setShowErrors(false);
    setStep(getNextStep(step));
    window.scrollTo({ top: 0, behavior: 'smooth' }); // Mobile UX fix
  };

  const handleBack = () => {
    setRuleAlertMessage(null);
    setStep(getPrevStep(step));
    window.scrollTo({ top: 0, behavior: 'smooth' }); // Mobile UX fix
  };

  const handleSubmit = async () => {
    try {
      const newOrderId = await submitOrder();
      void useOrderStore.getState().fetchOrder(newOrderId);
      setRuleAlertMessage(null);
      addNotification({
        type: 'system',
        titleKey: 'adminAlert',
        message: language === 'ar' ? 'تم استلام طلبك بنجاح' : 'Order received successfully',
        priority: 'urgent'
      });
      setQuotaRefreshKey((k) => k + 1);
      setCreatedOrderId(newOrderId); // Trigger Modal instead of immediate redirect
    } catch (error) {
      console.error("Order Creation Failed:", error);
      const fallback =
        t.dashboard.createOrder.rules?.createFailed ||
        (language === 'ar' ? 'فشل إنشاء الطلب. حاول مرة أخرى.' : 'Failed to create order. Please try again.');
      const msg = extractApiErrorMessage(error, fallback, language === 'ar');
      raiseRuleAlert(msg, {
        addNotification,
        setRuleAlertMessage,
        titleKey: 'adminAlert',
      });
      setQuotaRefreshKey((k) => k + 1);
    }
  };

  const activeStepIndex = Math.max(steps.findIndex((s) => s.id === step), 0);

  return (
    <div className="max-w-4xl mx-auto space-y-5 sm:space-y-8 min-w-0 overflow-x-clip px-1 sm:px-0">
      {/* Header */}
      <div className="text-center mb-6 sm:mb-8 min-w-0">
        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-4 break-words">{t.dashboard.createOrder.title}</h1>
        <p className="text-white/80 text-base md:text-lg font-medium max-w-2xl mx-auto leading-relaxed">
          {language === 'ar'
            ? 'اطلب قطع غيار أصلية مستعملة من التشاليح في دول الخليج عبر منصة اي-تشليح'
            : 'Order original used auto parts from scrapyards in the GCC via E-Tashleh platform'}
        </p>
        <div className="flex flex-wrap items-start justify-center gap-6 sm:gap-10 mt-5">
          <PlatformVideoHelp videoKey="orderJourney" />
          <PlatformVideoHelp videoKey="bulkOrder" />
        </div>
      </div>

      {isReorderPrefill && (
        <div className="rounded-2xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-sm text-gold-200 leading-relaxed">
          {(t.dashboard.createOrder as { reorderPrefillBanner?: string }).reorderPrefillBanner ||
            (language === 'ar'
              ? 'طلب مُعاد من قطع بدون عروض — راجع البيانات وعدّل إن لزم ثم أكّد لإنشاء طلب جديد.'
              : 'Reorder from parts without offers — review/edit the details, then confirm to create a new order.')}
          {reorderFromOrderId ? (
            <span className="block mt-1 text-xs text-gold-300/70">
              {language === 'ar' ? 'الطلب المصدر مرتبط داخليًا للتحقق.' : 'Source order is linked for server validation.'}
            </span>
          ) : null}
        </div>
      )}

      <OrderCreateQuotaBanner
        refreshKey={quotaRefreshKey}
        isReorderPrefill={isReorderPrefill}
        reorderSourceOrderId={reorderFromOrderId}
      />

      <OrderCreateRuleAlert
        message={ruleAlertMessage}
        onDismiss={() => setRuleAlertMessage(null)}
      />

      {/* Progress Stepper */}
      <div className="relative flex justify-between items-center px-4 md:px-12 mb-12">
        <div className="absolute top-1/2 left-0 w-full h-1 bg-white/5 -z-10 -translate-y-1/2 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-gold-600 to-gold-400 shadow-[0_0_10px_#A88B3E]"
            initial={{ width: '0%' }}
            animate={{
              width: isReady
                ? `${(activeStepIndex / Math.max(steps.length - 1, 1)) * 100}%`
                : '0%',
            }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          />
        </div>

        {steps.map((s, index) => {
          const isActive = s.id === step;
          const isCompleted = index < activeStepIndex;

          return (
            <div key={s.key} className="relative flex flex-col items-center group">
              <motion.div
                animate={{
                  backgroundColor: isActive || isCompleted ? '#1A1814' : '#1A1814',
                  borderColor: isActive || isCompleted ? '#C4A95C' : '#ffffff20',
                  scale: isActive ? 1.2 : 1,
                  boxShadow: isActive ? '0 0 20px rgba(168, 139, 62, 0.4)' : '0 0 0px rgba(0,0,0,0)'
                }}
                className={`w-10 h-10 md:w-12 md:h-12 rounded-full border-2 flex items-center justify-center z-10 transition-colors duration-300`}
              >
                {isCompleted ? (
                  <Check size={20} className="text-gold-400" />
                ) : (
                  <span className={`font-bold ${isActive ? 'text-gold-400' : 'text-white/30'}`}>{s.displayNumber}</span>
                )}
              </motion.div>
              <span className={`absolute top-14 text-xs font-bold transition-colors ${isActive ? 'text-gold-400' : 'text-white/30'}`}>
                {s.title}
              </span>
            </div>
          );
        })}
      </div>

      {/* Main Content Card — solid opaque surface (no glass/blur stacking on mobile) */}
      <div className="no-entrance-anim bg-[#1A1814] border border-gold-500/10 rounded-2xl p-4 sm:p-6 md:p-10 min-h-[400px] flex flex-col shadow-[inset_0_1px_1px_rgba(255,255,255,0.06)] min-w-0">
        <div className="flex-1">
          <AnimatePresence mode="wait">
            {step === 1 && <VehicleDetailsStep key="step1" />}
            {step === 2 && <PartDetailsStep key="step2" />}
            {step === 3 && SHOW_PREFERENCES_STEP && <PreferencesStep key="step3" />}
            {step === 4 && <ReviewStep key="step4" onConfirm={handleSubmit} />}
          </AnimatePresence>
        </div>

        {/* Navigation Buttons */}
        {step < 4 && (
          <div className="flex justify-between items-center pt-8 mt-8 border-t border-white/5">
            <button
              onClick={handleBack}
              disabled={step === 1 || isUploadingParts}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl transition-colors font-medium ${step === 1 ? 'opacity-0 cursor-default' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
            >
              <PrevIcon size={20} />
              {t.dashboard.createOrder.back}
            </button>

            <button
              onClick={() => void handleNext()}
              disabled={isUploadingParts}
              className={`flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-gold-600 to-gold-400 hover:from-gold-500 hover:to-gold-300 text-white rounded-xl font-bold shadow-[0_4px_20px_rgba(168,139,62,0.3)] hover:shadow-[0_6px_25px_rgba(168,139,62,0.4)] transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed ${shake ? 'animate-[shake_0.5s_ease-in-out]' : ''}`}
            >
              {isUploadingParts ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  {t.dashboard.createOrder.uploading || (language === 'ar' ? 'جاري رفع الملفات…' : 'Uploading files…')}
                </>
              ) : (
                <>
                  {t.dashboard.createOrder.next}
                  <NextIcon size={20} />
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <OrderSuccessModal
        isOpen={!!createdOrderId}
        orderId={createdOrderId}
        onConfirm={() => {
          const id = createdOrderId;
          setCreatedOrderId(null);
          if (onNavigate && id) {
            onNavigate('order-details', id);
          } else {
            onComplete();
          }
        }}
      />

    </div>
  );
};
