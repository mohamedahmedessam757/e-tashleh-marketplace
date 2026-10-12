# خطة تنفيذ إصلاح 8 مشاكل + إصلاحات أمنية — موجّهة لـ Gemini 3 Flash

> **اقرأ المرحلة 0 كاملة قبل أي تعديل.** كل خطوة صغيرة ومستقلة. نفّذ خطوة واحدة، تحقّق منها، ثم انتقل للتالية.
> كل أرقام الأسطر المذكورة **تقريبية** (تم قياسها بتاريخ 2026-10-01). دايمًا ابحث عن **النص المرجعي (anchor)** المذكور، مش رقم السطر.

---

## المرحلة 0 — قواعد إلزامية (ممنوع تجاوزها)

1. **ممنوع** تعديل أو إضافة أو رفع أي ملف `.env` أو `.env.*` أو أي ملف فيه مفاتيح/أسرار.
2. **ممنوع** تعديل أي ملف داخل `backend/src/generated/**` يدويًا. الملفات دي بتتولّد فقط بالأمر `npx prisma generate` (المرحلة 7).
3. **ممنوع** استخدام PowerShell (`Set-Content` / `Out-File` / `>`) لتعديل ملفات الكود — بيبوّظ ترميز العربي (UTF-8). استخدم أداة تعديل الملفات فقط.
4. **قبل أي تعديل في ملف: اقرأ الجزء المطلوب منه أولًا** وتأكد إن النص المرجعي موجود حرفيًا. لو مش موجود → **توقّف واسأل**، متخمّنش.
5. ممنوع `git add .` أو `git add -A`. أضف الملفات **بالاسم فقط**.
6. ممنوع تغيير ألوان أو ستايل الموقع. استخدم نفس الكلاسات الموجودة (`gold-500`, `bg-white/5`, `border-white/10`, `GlassCard` ...).
7. أي نص جديد يظهر للمستخدم لازم يكون **عربي + إنجليزي** بالشكل: `isAr ? 'نص عربي' : 'English text'`.
8. ممنوع حذف أي كود مش مذكور في الخطة. ممنوع "تحسينات" إضافية مش مطلوبة.
9. ملفات الاختبار المؤقتة (`_tmp-*`) لازم تتحذف بعد استخدامها.

### 0.1 قياس الأساس (Baseline) — نفّذه مرة واحدة قبل البداية

```powershell
cd "F:\Desktop1\Marketplace Admin System\Frontend"
$o = npx tsc --noEmit -p tsconfig.json --ignoreDeprecations 6.0 2>&1 | Out-String; ($o -split "`r?`n" | Where-Object { $_ -match 'error TS' }).Count
```
**النتيجة المتوقعة: `245`** (أخطاء قديمة موجودة من قبل — ممنوع تحاول تصلحها).

```powershell
cd "F:\Desktop1\Marketplace Admin System\backend"
$o = npx tsc --noEmit -p tsconfig.build.json 2>&1 | Out-String; ($o -split "`r?`n" | Where-Object { $_ -match 'error TS' }).Count
```
**النتيجة المتوقعة: `0`**.

### 0.2 قاعدة التحقق بعد كل مرحلة
- Frontend: نفس الأمر لازم يطلع **245 أو أقل**. لو زاد → الخطأ منك أنت؛ صلّح اللي أضفته فقط.
- Backend: لازم يفضل **0**.

### 0.3 ترتيب التنفيذ (من الأقل خطورة للأعلى)
المرحلة 1 (نص) ← 2 (فلتر العروض) ← 3 (الوميض) ← 4 (الإشعارات) ← 5 (شات الموبايل) ← 6 (البنك/Stripe + أمان) ← 7 (شات لكل قطعة + قاعدة البيانات) ← 8 (الرفع).

---

## المرحلة 1 — المشكلة 1: نص "شبكة موردينا حول العالم"

**المشكلة:** في الصفحة الرئيسية للعميل، الكارت بيقول "...من شبكة موردينا المعتمدين حول العالم" والمطلوب الإمارات. النص مكرر في مكانين.

**الحل:** تغيير النص في الملفين.

### خطوة 1.1 — `Frontend/data/locales/customer.ts`
- ابحث عن (سطر ~171):
  `needPartDesc: 'أنشئ طلبك الآن وسنقوم بالبحث عن أفضل العروض لك من شبكة موردينا المعتمدين حول العالم.',`
- استبدله بـ:
  `needPartDesc: 'أنشئ طلبك الآن وسنقوم بالبحث عن أفضل العروض لك من شبكة موردينا المعتمدين في دولة الإمارات العربية المتحدة.',`

### خطوة 1.2 — نفس الملف (سطر ~1273)
- ابحث عن:
  `needPartDesc: 'Create your request now and we will search for the best offers from our certified global suppliers.',`
- استبدله بـ:
  `needPartDesc: 'Create your request now and we will search for the best offers from our network of certified suppliers in the United Arab Emirates.',`

### خطوة 1.3 — `Frontend/components/dashboard/DashboardHome.tsx` (سطر ~173-174)
- استبدل `'أنشئ طلبك الآن وسنقوم بالبحث عن أفضل العروض لك من شبكة موردينا المعتمدين حول العالم.'`
  بـ `'أنشئ طلبك الآن وسنقوم بالبحث عن أفضل العروض لك من شبكة موردينا المعتمدين في دولة الإمارات العربية المتحدة.'`
- واستبدل `'Create your request now and we will search for the best offers from our certified global suppliers.'`
  بـ `'Create your request now and we will search for the best offers from our network of certified suppliers in the United Arab Emirates.'`

### تحقق 1
```powershell
cd "F:\Desktop1\Marketplace Admin System"; rg -n "حول العالم|certified global suppliers" Frontend/data/locales/customer.ts Frontend/components/dashboard/DashboardHome.tsx
```
النتيجة المتوقعة: **لا شيء**.

---

## المرحلة 2 — المشكلة 6: أيقونة طي/فتح لفلاتر العروض (ترتيب السعر + الضمان)

**المشكلة:** منطقة الفلاتر في شاشة العروض (`PartOffersDrawer`) بتاخد مساحة كبيرة على الموبايل ومفيش طريقة لطيّها.

**الحل:** زرار سهم (Chevron) في رأس شريط الفلاتر يطوي/يفتح شبكة الفلاتر. الحالة بتتحفظ في `localStorage`. الافتراضي: **مطوي على الموبايل (< 768px)، مفتوح على الكمبيوتر**. زرار "إعادة ضبط" يفضل ظاهر حتى لو مطوي.

الملف: `Frontend/components/dashboard/PartOffersDrawer.tsx`

### خطوة 2.1 — الاستيراد (سطر 2)
- ابحث عن: `import { Package, Tag, ArrowUpDown, Shield, SlidersHorizontal, RotateCcw } from 'lucide-react';`
- استبدله بـ: `import { Package, Tag, ArrowUpDown, Shield, SlidersHorizontal, RotateCcw, ChevronDown } from 'lucide-react';`

### خطوة 2.2 — دالة الحالة الابتدائية
- ابحث عن السطر: `interface OfferFiltersBarProps {`
- **قبله مباشرة** أضف:

```tsx
const FILTERS_COLLAPSED_KEY = 'partOffers.filtersCollapsed';

function readInitialFiltersCollapsed(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        const saved = window.localStorage.getItem(FILTERS_COLLAPSED_KEY);
        if (saved === '1') return true;
        if (saved === '0') return false;
    } catch {
        /* ignore */
    }
    return window.matchMedia?.('(max-width: 767px)').matches ?? false;
}

```

### خطوة 2.3 — تحويل المكوّن لجسم فيه state
- ابحث عن:
```tsx
    onReset,
    hasActiveFilters,
}) => (
    <div className="px-3 sm:px-4 md:px-6 py-3 sm:py-4 border-b border-white/5 bg-gradient-to-b from-[#1A1814] to-[#13110E] shrink-0">
```
- استبدله بـ:
```tsx
    onReset,
    hasActiveFilters,
}) => {
    const [collapsed, setCollapsed] = useState<boolean>(readInitialFiltersCollapsed);
    const toggleCollapsed = useCallback(() => {
        setCollapsed((prev) => {
            const next = !prev;
            try {
                window.localStorage.setItem(FILTERS_COLLAPSED_KEY, next ? '1' : '0');
            } catch {
                /* ignore */
            }
            return next;
        });
    }, []);

    return (
    <div className="px-3 sm:px-4 md:px-6 py-3 sm:py-4 border-b border-white/5 bg-gradient-to-b from-[#1A1814] to-[#13110E] shrink-0">
```
(`useState` و `useCallback` مستوردين بالفعل في سطر 1.)

### خطوة 2.4 — إضافة زرار الطي
- ابحث عن هذا الجزء (زرار إعادة الضبط):
```tsx
                            <RotateCcw size={11} />
                            {isAr ? 'إعادة ضبط' : 'Reset'}
                        </button>
                    )}
```
- **بعده مباشرة** (قبل `</div>` اللي بعده) أضف:
```tsx
                    <button
                        type="button"
                        onClick={toggleCollapsed}
                        aria-expanded={!collapsed}
                        aria-controls="offer-filters-panel"
                        aria-label={collapsed ? (isAr ? 'إظهار الفلاتر' : 'Show filters') : (isAr ? 'إخفاء الفلاتر' : 'Hide filters')}
                        title={collapsed ? (isAr ? 'إظهار الفلاتر' : 'Show filters') : (isAr ? 'إخفاء الفلاتر' : 'Hide filters')}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.04] border border-white/10 text-white/60 hover:text-gold-300 hover:border-gold-500/30 transition-colors"
                    >
                        <ChevronDown size={16} className={`transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`} />
                    </button>
```

### خطوة 2.5 — إخفاء الشبكة عند الطي
- ابحث عن: `            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">`
- استبدله بـ:
```tsx
            {!collapsed && (
            <div id="offer-filters-panel" className="grid grid-cols-1 md:grid-cols-2 gap-3">
```
- الآن ابحث عن نهاية المكوّن:
```tsx
                </div>
            </div>
        </div>
    </div>
));

OfferFiltersBar.displayName = 'OfferFiltersBar';
```
- استبدله بـ:
```tsx
                </div>
            </div>
            )}
        </div>
    </div>
    );
});

OfferFiltersBar.displayName = 'OfferFiltersBar';
```

### تحقق 2
- شغّل type-check الفرونت → 245 أو أقل.
- افتح عروض أي طلب على الموبايل: الفلاتر مطوية، الضغط على السهم يفتحها، وبعد إعادة فتح الصفحة الحالة محفوظة.

---

## المرحلة 3 — المشكلة 2: وميض/"انعكاس" المحفظة (عميل + تاجر + أدمن)

**السبب الجذري (تم التأكد منه):**
- **(أ)** المكوّن `StatCard` معرّف **داخل** المكوّن الأب في 3 ملفات. أي تحديث (Realtime أو تحديث دوري) بيعمل re-render ← React بيعتبر `StatCard` نوع مكوّن جديد ← بيعمل unmount/mount للكروت ← `GlassCard` بيعيد أنيميشن الدخول `animate-fade-in-up` (0.6 ثانية) = **الوميض**.
- **(ب)** في محفظة التاجر `fetchWallet` بيعمل `isLoading: true` في **كل** مرة (حتى التحديثات الصامتة)، وأحداث الـ Realtime بتستدعيه أكتر من مرة ورا بعض.
- **(ج)** في الأدمن، دوال تحميل الجداول المالية بتعمل `isLoading...: true` في كل تحديث Realtime ← الجدول يتحوّل لـ skeleton ويرجع.
- **(د)** محفظة العميل بتعمل polling كل **5 ثواني** (ضغط عالي على الباك إند بلا داعي).

**الحل:** نقل `StatCard` لخارج المكوّن (مرجع ثابت)، تحميل أول مرة فقط يظهر loader، تجميع (debounce) أحداث الـ Realtime. **الـ Realtime يفضل شغال زي ما هو** — بس من غير وميض.

### 3-A محفظة العميل — `Frontend/components/dashboard/wallet/WalletView.tsx`

**خطوة 3.1** — ابحث عن السطر: `export const WalletView: React.FC<WalletViewProps> = ({ onNavigate }) => {`
**قبله مباشرة** أضف:
```tsx
const WalletStatCard = React.memo(({ label, value, unit, icon: Icon, colorClass, borderClass, bgClass }: any) => (
    <GlassCard className={`p-4 sm:p-5 flex flex-col justify-between min-h-[100px] sm:min-h-[110px] ${borderClass || ''}`}>
        <div className="flex justify-between items-start w-full">
            <p className={`${colorClass || 'text-white/30'} text-[10px] font-black uppercase tracking-wider mb-1`}>{label}</p>
            <div className={`p-1.5 ${bgClass || 'bg-white/5'} rounded-lg ${colorClass || 'text-white/40'} border border-white/10 shrink-0`}>
                <Icon size={14} className="sm:size-[16px]" />
            </div>
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-white leading-none mt-2 truncate">
            {value} <span className="text-[10px] text-white/30 font-medium">{unit}</span>
        </h2>
    </GlassCard>
));
WalletStatCard.displayName = 'WalletStatCard';

```

**خطوة 3.2** — ابحث عن التعريف الداخلي (سطر ~533-545) اللي بيبدأ بـ:
`    const StatCard = ({ label, value, unit, icon: Icon, colorClass, borderClass, bgClass }: any) => (`
وينتهي بـ:
```tsx
        </GlassCard>
    );
```
**استبدل التعريف كله (من `const StatCard` لحد `);` الخاص به)** بسطر واحد:
```tsx
    const StatCard = WalletStatCard;
```
(كده كل استخدامات `<StatCard ... />` في الملف تفضل زي ما هي بدون تعديل.)

**خطوة 3.3** — ابحث عن: `        const interval = window.setInterval(refreshLimits, 5_000);`
استبدله بـ: `        const interval = window.setInterval(refreshLimits, 15_000);`

### 3-B محفظة التاجر — `Frontend/components/dashboard/merchant/MerchantWallet.tsx`

**خطوة 3.4** — ابحث عن: `export const MerchantWallet: React.FC<MerchantWalletProps> = ({ onNavigate }) => {`
**قبله مباشرة** أضف:
```tsx
const MerchantStatCard = React.memo(({
    label,
    value,
    unit,
    icon: Icon,
    colorClass,
    bgClass,
    borderClass,
    subtitle,
    onClick,
    showChevron,
    signed,
}: any) => {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const content = (
        <>
            <motion.div className="flex justify-between items-start w-full">
                <p className={`${colorClass || 'text-white/30'} text-[10px] font-black uppercase tracking-wider mb-1`}>{label}</p>
                <div className="flex items-center gap-1.5 shrink-0">
                    <div className={`p-1.5 ${bgClass || 'bg-white/5'} rounded-lg ${colorClass || 'text-white/40'} border border-white/10`}>
                        <Icon size={14} className="sm:size-[16px]" />
                    </div>
                    {showChevron ? (
                        isAr ? (
                            <ChevronRight size={16} className="text-white/35 rotate-180" />
                        ) : (
                            <ChevronRight size={16} className="text-white/35" />
                        )
                    ) : null}
                </div>
            </motion.div>
            <div>
                <h2 className="text-xl font-bold text-white leading-none mt-2 truncate">
                    {signed && Number(value || 0) > 0 ? '-' : ''}
                    {Number(value || 0).toLocaleString()}{' '}
                    <span className="text-[10px] text-white/30 font-medium">{unit}</span>
                </h2>
                {subtitle && (
                    <p className="text-[9px] text-white/35 mt-2 leading-snug">{subtitle}</p>
                )}
            </div>
        </>
    );

    if (onClick) {
        return (
            <button
                type="button"
                onClick={onClick}
                className="text-start w-full rounded-[1.25rem] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/50"
            >
                <GlassCard
                    className={`p-4 sm:p-5 flex flex-col justify-between min-h-[110px] hover:border-gold-500/30 transition-all cursor-pointer ${borderClass || 'border-white/5'}`}
                >
                    {content}
                </GlassCard>
            </button>
        );
    }

    return (
        <GlassCard className={`p-4 sm:p-5 flex flex-col justify-between min-h-[110px] ${borderClass || 'border-white/5'}`}>
            {content}
        </GlassCard>
    );
});
MerchantStatCard.displayName = 'MerchantStatCard';

```
تأكد قبل الإضافة إن `ChevronRight` موجود في استيراد `lucide-react` أعلى الملف (هو مستخدم حاليًا داخل StatCard فلازم يكون موجود). `motion` و `GlassCard` و `useLanguage` مستوردين بالفعل.

**خطوة 3.5** — احذف التعريف الداخلي (سطر ~699-763) اللي بيبدأ بـ `    const StatCard = ({` وينتهي بـ:
```tsx
        return (
            <GlassCard className={`p-4 sm:p-5 flex flex-col justify-between min-h-[110px] ${borderClass || 'border-white/5'}`}>
                {content}
            </GlassCard>
        );
    };
```
واستبدله بسطر واحد:
```tsx
    const StatCard = MerchantStatCard;
```

**خطوة 3.6** — فصل الـ effect اللي بيعمل fetch مرتين (سطر ~182-197). ابحث عن:
```tsx
    useEffect(() => {
        // Trigger fetch with filters for real-time reactive stats
        fetchWallet({
            startDate: dateRange.start || undefined,
            endDate: dateRange.end || undefined
        });
        fetchWithdrawalData();
        fetchBankDetails();

        if (currentUser?.id) {
            const unsubscribe = subscribeToMerchantWalletUpdates(currentUser.id, stats.storeId);
            return () => {
                unsubscribe();
            };
        }
    }, [fetchWallet, fetchWithdrawalData, currentUser?.id, dateRange.start, dateRange.end, stats.storeId]);
```
استبدله بـ:
```tsx
    useEffect(() => {
        fetchWallet({
            startDate: dateRange.start || undefined,
            endDate: dateRange.end || undefined
        });
        fetchWithdrawalData();
        fetchBankDetails();
    }, [fetchWallet, fetchWithdrawalData, fetchBankDetails, dateRange.start, dateRange.end]);

    useEffect(() => {
        if (!currentUser?.id) return;
        const unsubscribe = subscribeToMerchantWalletUpdates(currentUser.id, stats.storeId);
        return () => {
            unsubscribe();
        };
    }, [currentUser?.id, stats.storeId]);
```

### 3-C متجر محفظة التاجر — `Frontend/stores/useMerchantWalletStore.ts`

**خطوة 3.7** — أعلى الملف، بعد السطر `import { supabase } from '../services/supabase';` أضف:
```ts
import { getCurrentUserId } from '../utils/auth';
```

**خطوة 3.8** — في `interface MerchantWalletState`، ابحث عن `  isLoading: boolean;` (سطر ~100) وأضف بعده:
```ts
  walletLoadedFor: string | null;
```

**خطوة 3.9** — في القيم الابتدائية، ابحث عن `  isLoading: true,` (سطر ~161، داخل `create<MerchantWalletState>`) وأضف بعده:
```ts
  walletLoadedFor: null,
```

**خطوة 3.10** — داخل `fetchWallet`، ابحث عن:
```ts
  fetchWallet: async (filters) => {
    set({ isLoading: true });
```
استبدله بـ:
```ts
  fetchWallet: async (filters) => {
    const currentUserId = getCurrentUserId();
    if (get().walletLoadedFor !== currentUserId) set({ isLoading: true });
```
وفي نفس الدالة ابحث عن:
```ts
        ...(withdrawalLimits ? { withdrawalLimits } : {}),
        isLoading: false
      });
```
استبدله بـ:
```ts
        ...(withdrawalLimits ? { withdrawalLimits } : {}),
        isLoading: false,
        walletLoadedFor: currentUserId,
      });
```
(النتيجة: الـ loader يظهر أول مرة فقط لكل مستخدم، والتحديثات بعدها صامتة.)

**خطوة 3.11** — تجميع أحداث الـ Realtime. ابحث عن:
```ts
// Real-time subscription outside the store so we can call it where needed
let channel: ReturnType<typeof supabase.channel> | null = null;
```
استبدله بـ:
```ts
// Real-time subscription outside the store so we can call it where needed
let channel: ReturnType<typeof supabase.channel> | null = null;
let walletRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let pendingWithdrawalsRefresh = false;

const scheduleWalletRefresh = (withWithdrawals = false) => {
    if (withWithdrawals) pendingWithdrawalsRefresh = true;
    if (walletRefreshTimer) clearTimeout(walletRefreshTimer);
    walletRefreshTimer = setTimeout(() => {
        walletRefreshTimer = null;
        const state = useMerchantWalletStore.getState();
        if (pendingWithdrawalsRefresh) {
            pendingWithdrawalsRefresh = false;
            void state.fetchWithdrawalData();
        }
        void state.fetchWallet();
    }, 600);
};
```

**خطوة 3.12** — داخل `subscribeToMerchantWalletUpdates` فقط:
- استبدل **كل** سطر `                useMerchantWalletStore.getState().fetchWallet();` (4 مرات: wallet_transactions, stores, escrow_transactions, orders) بـ:
  `                scheduleWalletRefresh();`
- ابحث عن (داخل withdrawal_requests):
```ts
                useMerchantWalletStore.getState().fetchWithdrawalData();
                useMerchantWalletStore.getState().fetchWallet();
```
  استبدله بـ:
```ts
                scheduleWalletRefresh(true);
```
- ⚠️ لا تغيّر أي استدعاء `fetchWallet()` **خارج** دالة `subscribeToMerchantWalletUpdates`.
- في نهاية الدالة، ابحث عن:
```ts
    return () => {
        if (channel) {
            supabase.removeChannel(channel);
            channel = null;
        }
    };
```
  استبدله بـ:
```ts
    return () => {
        if (walletRefreshTimer) {
            clearTimeout(walletRefreshTimer);
            walletRefreshTimer = null;
        }
        if (channel) {
            supabase.removeChannel(channel);
            channel = null;
        }
    };
```

### 3-D الأدمن — `Frontend/components/dashboard/admin/AdminBilling.tsx`

**خطوة 3.13** — ابحث عن: `export const AdminBilling: React.FC<AdminBillingProps> = ({ onNavigate }) => {`
**قبله مباشرة** أضف:
```tsx
const BillingStatCard = React.memo(({ label, value, subValue, icon: Icon, color, trend }: any) => {
    const amountsBlurred = useAdminPermissionsStore(s => s.isSectionBlurred('billing_amounts'));
    return (
        <GlassCard className="p-6 relative overflow-hidden group hover:scale-[1.02] transition-all duration-500 bg-gradient-to-br from-white/[0.04] to-transparent border-white/5">
            <div className={`absolute top-0 right-0 w-24 h-24 blur-3xl opacity-10 rounded-full -mr-12 -mt-12 group-hover:opacity-20 transition-opacity duration-700`} style={{ backgroundColor: color }} />
            <div className="relative z-10 flex flex-col justify-between h-full">
                <div className="flex justify-between items-start">
                    <p className="text-[10px] font-black text-white/30 uppercase ">{label}</p>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 group-hover:border-white/20 transition-colors" style={{ color: color }}>
                        <Icon size={18} />
                    </div>
                </div>
                <div className="mt-4">
                    <BlurredSection isBlurred={amountsBlurred}>
                        <h3 className="text-2xl font-black text-white font-mono tracking-tight">{value}</h3>
                    </BlurredSection>
                    {subValue && <p className="text-[10px] font-bold text-white/40 mt-1 uppercase ">{subValue}</p>}
                    {trend && (
                        <div className="mt-3 flex items-center gap-2">
                            <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                                <motion.div initial={{ width: 0 }} animate={{ width: trend }} className="h-full bg-cyan-400" />
                            </div>
                            <span className="text-[10px] font-black text-cyan-400">{trend}</span>
                        </div>
                    )}
                </div>
            </div>
        </GlassCard>
    );
});
BillingStatCard.displayName = 'BillingStatCard';

```

**خطوة 3.14** — احذف التعريف الداخلي (سطر ~396-425) من السطر:
`    // Helper for Premium Stat Card — React.memo used inside here to prevent flicker`
لحد السطر: `    StatCard.displayName = 'StatCard';`
واستبدله بسطر واحد:
```tsx
    const StatCard = BillingStatCard;
```

### 3-E تحميل الجداول المالية للأدمن — `Frontend/stores/useAdminStore.ts`

استبدل كل سطر من دول **بالضبط** (كل واحد موجود مرة واحدة):

| ابحث عن (السطر بالكامل بعد المسافات) | استبدله بـ |
|---|---|
| `set({ isLoadingCustomerInvoices: true });` (داخل `fetchAdminCustomerInvoices` ~1971) | `if (get().adminCustomerInvoices.length === 0) set({ isLoadingCustomerInvoices: true });` |
| `set({ isLoadingStoreInvoices: true });` (~1999) | `if (get().adminStoreInvoices.length === 0) set({ isLoadingStoreInvoices: true });` |
| `set({ isLoadingSellerAccounts: true });` (~2026) | `if (get().sellerAccounts.length === 0) set({ isLoadingSellerAccounts: true });` |
| `set({ isLoadingCustomerAccounts: true });` (~2045) | `if (get().customerAccounts.length === 0) set({ isLoadingCustomerAccounts: true });` |
| `set({ isLoadingFinancialRefunds: true });` (~2064) | `if (get().financialRefunds.length === 0) set({ isLoadingFinancialRefunds: true });` |
| `set({ isLoadingSettlement: true });` (~2083) | `if (!get().settlementSummary) set({ isLoadingSettlement: true });` |
| `set({ isLoadingFinancialPenalties: true });` (~2135) | `if (get().financialPenalties.length === 0) set({ isLoadingFinancialPenalties: true });` |

⚠️ لا تلمس `isLoadingFinancialAudit` ولا `isLoadingFinancialReport` ولا أي سطر آخر.

### 3-F نتيجة البحث في باقي المنصة (للعلم فقط — لا تعدّل في هذه الجولة)
نفس النمط (مكوّن معرّف داخل مكوّن) موجود في: `InvoiceModal.tsx` (186, 195)، `AdminAuditLogs.tsx` (110)، `MerchantProfile.tsx` (121)، `MerchantOrders.tsx` (217, 245). دول مش في شاشات بتتحدث كل ثواني، فالأثر أقل. نصلحهم في جولة لاحقة لو ظهر وميض.

### تحقق 3
- type-check الفرونت → 245 أو أقل.
- افتح محفظة التاجر واستنى 30 ثانية: **مفيش** وميض للكروت. نفّذ أي عملية مالية من حساب تاني: الأرقام تتحدث **بدون** ما الكروت تختفي وترجع.
- نفس الكلام لمحفظة العميل وصفحة الفوترة في الأدمن.

---

## المرحلة 4 — المشكلة 7 و 8: الإشعارات (الشاشة السوداء + كل الإشعارات تفتح صفحتها)

**السبب الجذري للشاشة السوداء (تم التأكد منه):**
الباك إند بيحفظ إشعار رسالة الشات بـ `link: '/dashboard/chats/<chatId>'`. دالة `mapLinkToNavigation` في `violationNavigation.ts` بترجع `{ path: 'chats/<uuid>' }` كـ path واحد بدون فصل الـ id ← `DashboardShell` مفيهوش view اسمه `chats/<uuid>` ← **صفحة فاضية سوداء**. الريفرش بيشتغل لأن محلل الـ URL بيفصلهم صح.

**مشاكل تانية اكتشفتها:**
- أي link بالشكل `path/<id>` بيتحوّل لـ path غلط (نفس المشكلة).
- لينكات قديمة/غلط من الباك إند: `/dashboard`، `/admin/dashboard/shipping`، `/admin/billing/withdrawals`، `/admin/merchants/<id>`، `/admin/verification-tasks/<id>`، `/dashboard/reliability`، `/admin/risk-management`.
- لينكات فيها `?query` (زي `checkout?orderId=...`) الـ query بتدخل في اسم الـ path.
- `orderId` بياخد أولوية على `caseId` وعلى لينكات صفحات زي المحفظة وسلة الشحن.
- `NotificationCenterTab` و `MerchantNotifications` بيرموا الـ `search`.
- `VerdictPopUp` بيودّي التاجر لـ `order-details` (صفحة خاصة بالعميل فقط) ← صفحة فاضية.
- مفيش حماية: لو الـ path مش موجود للدور ده ← صفحة فاضية بدل الرئيسية.
- إشعارات مهمة بدون link خالص (السحب، التقييمات، مستوى الأداء).

**الحل:** دالة موحدة `finalizeNotificationNav` تتطبق في كل أماكن الضغط على الإشعار + قائمة بيضاء للصفحات المسموحة لكل دور (لو مش موجودة ← `home` بدل الشاشة السوداء) + إصلاح التحليل + إضافة لينكات ناقصة في الباك إند.

### خطوة 4.1 — ملف جديد `Frontend/utils/dashboardViews.ts`
أنشئه بالمحتوى ده بالضبط (القوائم منسوخة من `Frontend/routes/DashboardShell.tsx`):
```ts
export type DashboardRole = 'customer' | 'merchant' | 'admin';

const CUSTOMER_VIEWS = new Set<string>([
  'home', 'orders', 'order-details', 'create-order', 'checkout', 'chats', 'profile', 'wallet',
  'billing', 'shipments', 'shipment-details', 'shipping-cart', 'resolution', 'dispute-details',
  'support', 'preferences', 'loyalty', 'rewards', 'violations', 'info-center',
]);

const MERCHANT_VIEWS = new Set<string>([
  'home', 'marketplace', 'explore-offer', 'orders', 'active-orders', 'my-offers', 'reviews',
  'profile', 'wallet', 'wallet-obligations', 'shipments', 'shipment-details', 'settings',
  'support', 'notifications', 'chats', 'shipping-cart', 'billing', 'resolution',
  'dispute-details', 'violations', 'performance', 'info-center',
]);

const ADMIN_VIEWS = new Set<string>([
  'home', 'users', 'store-profile', 'customers', 'customer-profile', 'reviews', 'orders-control',
  'admin-order-details', 'billing', 'admin-order-financial-audit', 'invoices', 'admin-order-invoice',
  'shipping', 'shipping-carts', 'audit-logs', 'platform-errors', 'whatsapp-logs', 'settings',
  'support', 'resolution', 'admin-dispute-details', 'security-audit', 'violations', 'chats',
  'chat-monitoring', 'access-control', 'verification-tasks', 'verification-task-details', 'profile',
]);

export function normalizeDashboardRole(role: string | null | undefined): DashboardRole {
  const r = String(role || '').toLowerCase();
  if (r === 'merchant' || r === 'vendor') return 'merchant';
  if (r === 'customer') return 'customer';
  return 'admin';
}

export function isKnownDashboardView(role: string | null | undefined, path: string): boolean {
  const r = normalizeDashboardRole(role);
  const views = r === 'customer' ? CUSTOMER_VIEWS : r === 'merchant' ? MERCHANT_VIEWS : ADMIN_VIEWS;
  return views.has(path);
}
```

### خطوة 4.2 — `Frontend/utils/violationNavigation.ts`: الاستيراد
في أعلى الملف (بعد آخر سطر `import` موجود، أو في أول الملف لو مفيش imports) أضف:
```ts
import { isKnownDashboardView, normalizeDashboardRole } from './dashboardViews';
```

### خطوة 4.3 — نفس الملف: دوال التحليل الجديدة
ابحث عن:
```ts
function uuidFrom(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  return value.trim();
}
```
**بعده مباشرة** أضف:
```ts

const LINK_PATH_ALIASES: Record<string, string> = {
  dashboard: 'home',
  merchants: 'store-profile',
  stores: 'store-profile',
  'risk-management': 'customers',
  reliability: 'home',
};

/** Links that point to a list page must win over generic orderId/caseId routing. */
const LINK_FIRST_VIEWS = new Set<string>([
  'shipping-cart',
  'shipping-carts',
  'wallet',
  'wallet-obligations',
  'rewards',
  'loyalty',
  'performance',
  'reviews',
  'billing',
]);

const SUPPORT_CHAT_SOURCES = new Set<string>(['support_message', 'LANDING']);

function splitLinkTarget(rawLink: string | null | undefined): NotificationNavResult | null {
  const link = String(rawLink || '').trim();
  if (!link) return null;
  const [pathPart, query] = normalizeNotificationLink(link).split('?');
  const cleaned = pathPart
    .replace(/^merchant\//, '')
    .replace(/^admin\//, '')
    .replace(/^customer\//, '')
    .replace(/^dashboard\//, '');
  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length === 0) return { path: 'home' };
  const first = segments[0];
  const id = segments[1];
  let path = LINK_PATH_ALIASES[first] ?? first;
  if (path === 'verification-tasks' && id) path = 'verification-task-details';
  return {
    path,
    ...(id ? { id } : {}),
    ...(query ? { search: `?${query}` } : {}),
  };
}
```

### خطوة 4.4 — نفس الملف: فرع الشات + فرع لينكات الصفحات + أولوية caseId
داخل `resolveNotificationNavigation`، ابحث عن:
```ts
  if (orderId) {
    if (type === 'SHIPMENT_UPDATE' || type === 'SHIPMENT') {
      return { path: 'order-details', id: orderId, search: '?tab=waybills' };
    }
    // Role-agnostic: callers may remap merchant → explore-offer / orders
    return { path: 'order-details', id: orderId };
  }

  if (caseId) {
    return { path: 'dispute-details', id: caseId };
  }
```
استبدله بـ:
```ts
  const chatId = uuidFrom(meta.chatId);
  const linkTarget = splitLinkTarget(notif.link);
  if (chatId && linkTarget?.path !== 'violations') {
    const source = typeof meta.source === 'string' ? meta.source : '';
    if (SUPPORT_CHAT_SOURCES.has(source)) {
      return { path: 'support', id: chatId };
    }
    return { path: 'chats', id: chatId };
  }

  if (linkTarget && LINK_FIRST_VIEWS.has(linkTarget.path)) {
    return linkTarget;
  }

  if (caseId && type !== 'SHIPMENT_UPDATE' && type !== 'SHIPMENT') {
    return { path: 'dispute-details', id: caseId };
  }

  if (orderId) {
    if (type === 'SHIPMENT_UPDATE' || type === 'SHIPMENT') {
      return { path: 'order-details', id: orderId, search: '?tab=waybills' };
    }
    // Role-agnostic: callers may remap merchant → explore-offer / orders
    return { path: 'order-details', id: orderId };
  }

  if (caseId) {
    return { path: 'dispute-details', id: caseId };
  }
```

### خطوة 4.5 — نفس الملف: إصلاح نهاية `mapLinkToNavigation`
ابحث عن (آخر الدالة):
```ts
  // Strip nested prefixes that DashboardShell doesn't understand
  path = path
    .replace(/^merchant\//, '')
    .replace(/^admin\//, '')
    .replace(/^customer\//, '');

  if (path === 'home' || path === '') return { path: 'home' };

  return { path };
}
```
استبدله بـ:
```ts
  return splitLinkTarget(path) ?? { path: 'home' };
}
```
⚠️ بعد التعديل، لو TypeScript قال إن `path` اتعرّف بـ `let` ومبقاش بيتغيّر — ده تحذير lint مش خطأ، سيبه.

### خطوة 4.6 — نفس الملف: دالة `finalizeNotificationNav` (في آخر الملف)
أضف في **آخر الملف**:
```ts

/**
 * Role-aware final target: remaps shared paths per role and never returns a view
 * that DashboardShell cannot render (falls back to home instead of a blank screen).
 */
export function finalizeNotificationNav(
  nav: NotificationNavResult,
  role: string | null | undefined,
  metadata?: Record<string, unknown> | null,
): { path: string; id?: string; search?: string } {
  const r = normalizeDashboardRole(role);
  const meta = (metadata ?? {}) as Record<string, unknown>;
  let path = nav.path;
  let id = nav.id;
  let search = nav.search;

  if (path === 'order-details' || path === 'orders') {
    id = id || uuidFrom(meta.orderId);
    if (r === 'admin') path = id ? 'admin-order-details' : 'orders-control';
    else if (r === 'merchant') path = id ? 'explore-offer' : 'active-orders';
    else path = id ? 'order-details' : 'orders';
  } else if (path === 'dispute-details') {
    id = id || uuidFrom(meta.caseId);
    path = r === 'admin' ? 'admin-dispute-details' : 'dispute-details';
  } else if (path === 'store-profile' && r !== 'admin') {
    path = 'profile';
    id = undefined;
    search = undefined;
  } else if (path === 'profile' && r === 'admin' && uuidFrom(meta.storeId)) {
    path = 'store-profile';
    id = uuidFrom(meta.storeId);
  } else if (path === 'notifications' && r === 'customer') {
    path = 'preferences';
  } else if (path === 'shipping-cart' && r === 'admin') {
    path = 'shipping-carts';
  } else if (path === 'shipments' && r === 'admin') {
    path = 'shipping';
  }

  if (!isKnownDashboardView(r, path)) {
    return { path: 'home' };
  }
  return { path, ...(id ? { id } : {}), ...(search ? { search } : {}) };
}
```

### خطوة 4.7 — `Frontend/components/dashboard/notifications/NotificationDrawer.tsx`
- في الاستيراد (سطر 8-12) ابحث عن:
```ts
import {
    resolveNotificationNavigation,
    setViolationNavContext,
    setStoreProfileNavContext,
} from '../../../utils/violationNavigation';
```
  استبدله بـ:
```ts
import {
    resolveNotificationNavigation,
    finalizeNotificationNav,
    setViolationNavContext,
    setStoreProfileNavContext,
} from '../../../utils/violationNavigation';
```
- داخل `handleNotifClick` ابحث عن الجزء من:
  `                let path = nav.path;`
  لحد (وشامل):
```ts
                onNavigate(path, id, search);
                onClose();
```
  واستبدل الجزء ده كله بـ:
```ts
                const target = finalizeNotificationNav(nav, role, notif.metadata as Record<string, unknown> | undefined);
                onNavigate(target.path, target.id, target.search);
                onClose();
```

### خطوة 4.8 — `Frontend/components/dashboard/merchant/MerchantNotifications.tsx`
- أضف `finalizeNotificationNav` لنفس سطر الاستيراد اللي فيه `resolveNotificationNavigation` (من `'../../../utils/violationNavigation'`).
- داخل `handleNotifClick` ابحث عن:
```ts
        let path = nav.path;
        let id = nav.id || (notif.metadata?.orderId as string | undefined);

        if (path === 'order-details' || path === 'orders') {
            path = id ? 'explore-offer' : 'active-orders';
        } else if (path === 'store-profile') {
            path = 'profile';
            id = undefined;
        }

        onNavigate(path, id, nav.search);
```
  استبدله بـ:
```ts
        const target = finalizeNotificationNav(nav, 'merchant', notif.metadata as Record<string, unknown> | undefined);
        onNavigate(target.path, target.id, target.search);
```

### خطوة 4.9 — `Frontend/components/dashboard/preferences/NotificationCenterTab.tsx`
- ابحث عن: `    onNavigate?: (path: string, id?: string | number) => void;`
  استبدله بـ: `    onNavigate?: (path: string, id?: string | number, search?: string) => void;`
- في الاستيراد (سطر 7-10) أضف `    finalizeNotificationNav,` بعد `    resolveNotificationNavigation,`.
- داخل الـ onClick ابحث عن:
```tsx
                                        let path = nav.path;
                                        let id =
                                            nav.id ||
                                            (notif.metadata?.orderId as string | undefined) ||
                                            (notif.metadata?.caseId as string | undefined);

                                        if (path === 'store-profile') {
                                            path = 'profile';
                                            id = undefined;
                                        }

                                        onNavigate(path, id);
```
  استبدله بـ:
```tsx
                                        const target = finalizeNotificationNav(nav, role, notif.metadata as Record<string, unknown> | undefined);
                                        onNavigate(target.path, target.id, target.search);
```

### خطوة 4.10 — `Frontend/components/dashboard/resolution/VerdictPopUp.tsx`
- ابحث عن:
```ts
interface VerdictPopUpProps {
    onNavigate?: (path: string, id?: any) => void;
}
```
  استبدله بـ:
```ts
interface VerdictPopUpProps {
    onNavigate?: (path: string, id?: any, search?: string) => void;
    role?: string;
}
```
- بعد سطر `import { useLanguage } from '../../../contexts/LanguageContext';` أضف:
```ts
import { resolveNotificationNavigation, finalizeNotificationNav } from '../../../utils/violationNavigation';
```
- ابحث عن: `export const VerdictPopUp: React.FC<VerdictPopUpProps> = ({ onNavigate }) => {`
  استبدله بـ: `export const VerdictPopUp: React.FC<VerdictPopUpProps> = ({ onNavigate, role }) => {`
- داخل `handleAction` ابحث عن:
```ts
        if (popup.link && onNavigate) {
            const link = popup.link.replace(/^\//, '');
            if (popup.metadata?.caseId) {
                onNavigate(link.split('/')[0] || link, popup.metadata.caseId);
            } else if (popup.metadata?.orderId) {
                onNavigate('order-details', popup.metadata.orderId);
            } else {
                const parts = link.split('/');
                onNavigate(parts[0], parts[1]);
            }
        }
```
  استبدله بـ:
```ts
        if (popup.link && onNavigate) {
            const nav = resolveNotificationNavigation({
                link: popup.link,
                metadata: popup.metadata,
                type: popup.type,
            });
            if (nav) {
                const target = finalizeNotificationNav(nav, role, popup.metadata);
                onNavigate(target.path, target.id, target.search);
            }
        }
```

### خطوة 4.11 — `Frontend/components/dashboard/DashboardLayout.tsx`
- ابحث عن: `      <VerdictPopUp onNavigate={onNavigate} />`
  استبدله بـ: `      <VerdictPopUp onNavigate={onNavigate} role={role} />`

### خطوة 4.12 — Backend: إضافة لينكات للإشعارات اللي مالهاش صفحة
لكل بند: اقرأ الكود حوالين السطر، وأضف سطر `link` **مباشرة بعد سطر `type:`** داخل نفس الـ object. لا تغيّر أي شيء آخر.

| الملف | النص المرجعي داخل الـ object | السطر المضاف |
|---|---|---|
| `backend/src/payments/withdrawal-workflow.service.ts` (~708) | داخل `await this.notifications.create({` اللي فيه `recipientRole,` و `type: 'payment',` | `      link: '/dashboard/wallet',` |
| `backend/src/payments/payments.service.ts` (~4385) | `titleEn: 'New Withdrawal Request',` ← بعد `type: 'SYSTEM',` في نفس الـ object | `                    link: '/dashboard/billing',` |
| `backend/src/payments/payments.service.ts` (~4537) | `titleEn: 'New Customer Withdrawal Request',` ← بعد `type: 'SYSTEM',` | `                    link: '/dashboard/billing',` |
| `backend/src/scheduler/withdrawal-reminder.service.ts` (~52) | `titleEn: 'Reminder: Overdue Withdrawal Request ⏳',` ← بعد `type: 'SYSTEM',` | `                    link: '/dashboard/billing',` |
| `backend/src/scheduler/withdrawal-reminder.service.ts` (~67) | `titleEn: 'Reminder: Processing Withdrawal SLA Breach',` ← بعد `type: 'SYSTEM',` | `                    link: '/dashboard/billing',` |
| `backend/src/reviews/reviews.service.ts` (~272) | `titleEn: 'New Review for Moderation',` ← بعد `type: 'alert',` | `        link: '/dashboard/reviews',` |
| `backend/src/reviews/reviews.service.ts` (~586) | `titleEn: 'Performance Warning: Rating Levels ...` ← بعد `type: 'alert'` | **غيّر** `type: 'alert'` لـ `type: 'alert',` ثم أضف `        link: '/dashboard/reviews',` |
| `backend/src/reviews/reviews.service.ts` (~597) | `titleEn: 'Congratulations! Your store is now Featured ...` ← بعد `type: 'alert'` | **غيّر** `type: 'alert'` لـ `type: 'alert',` ثم أضف `        link: '/dashboard/reviews',` |
| `backend/src/merchant-performance/merchant-performance.service.ts` (~260) | `titleEn: 'Performance tier upgraded! 🏆',` ← بعد `type: 'loyalty',` | `          link: '/dashboard/performance',` |
| `backend/src/merchant-performance/merchant-performance.service.ts` (~270) | `titleEn: 'Performance tier adjusted',` ← بعد `type: 'alert',` | `          link: '/dashboard/performance',` |

وبالنسبة لإشعار "Store Suspension Review Required" في `reviews.service.ts` (~576، داخل `notifyAdmins`): ابحث عن `type: 'alert'` الخاص بيه (آخر سطر في الـ object) وغيّره لـ:
```ts
          type: 'alert',
          metadata: { storeId: store.id },
```
(الفرونت هيفتح ملف المتجر تلقائيًا لأي إشعار `ALERT` فيه `storeId`.)

⚠️ إشعار "Merchant Profile Change Request" في `profile-changes.service.ts`: **لا تعدّله** (مش متأكدين من الصفحة اللي الأدمن بيراجع منها الطلب — هيروح للرئيسية بأمان بدل الشاشة السوداء).

### تحقق 4
- type-check الفرونت → 245 أو أقل. type-check الباك إند → 0.
- كعميل: ابعت رسالة شات من تاجر ← اضغط الإشعار ← **الشات يفتح مباشرة** بدون شاشة سوداء.
- اضغط إشعار عرض جديد / دفع / شحن / نزاع ← كل واحد يفتح صفحته.
- كتاجر: اضغط إشعار "حكم نزاع" من الـ popup ← يفتح `explore-offer` أو النزاع، مش صفحة فاضية.

---

## المرحلة 5 — المشكلة 4: الشات على الموبايل (الشاشة بتطلع وتنزل + المساحة ضيقة)

**السبب الجذري (تم التأكد منه):**
1. في `ChatWindow.tsx` سطر ~116: `messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })` والـ dependencies فيها `displayChat?.messages` — والـ object ده بيتبني من جديد في **كل render** (يعني مع كل حرف بتكتبه) ← بيعمل scroll مع كل ضغطة زرار. و`scrollIntoView` بيحرّك **الصفحة كلها** مش بس صندوق الرسائل ← الشاشة بتطلع وتنزل.
2. مؤشر "يكتب الآن..." موجود **جوه** قائمة الرسائل ← لما يظهر/يختفي بيزق المحتوى.
3. حقل الكتابة `text-sm` (14px) ← iOS بيعمل zoom تلقائي لما تضغط عليه.
4. كل ضغطة زرار بتبعت `socket.emit('typing')` بدون تقليل (throttle).
5. لما الكيبورد يفتح، الارتفاع `h-dvh` مش بيتغير على iOS ← الصفحة كلها بتتزق لفوق.
6. الهيدر العام (~80px) ظاهر جوه الشات على الموبايل ← المساحة ضيقة.

**الحل (ذكي ومن غير ما نكسر الديسكتوب):**

### خطوة 5.1 — ملف جديد `Frontend/hooks/useVisualViewportHeight.ts`
```ts
import { useEffect } from 'react';

/**
 * While enabled, keeps --app-height equal to the visible viewport (shrinks when the
 * mobile keyboard opens) and pins the document so the page itself never scrolls.
 */
export function useVisualViewportHeight(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const root = document.documentElement;
    const vv = window.visualViewport;
    let frame = 0;

    const apply = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = vv ? vv.height : window.innerHeight;
        root.style.setProperty('--app-height', `${Math.round(height)}px`);
        if (window.scrollY !== 0) window.scrollTo(0, 0);
      });
    };

    apply();
    vv?.addEventListener('resize', apply);
    vv?.addEventListener('scroll', apply);
    window.addEventListener('resize', apply);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener('resize', apply);
      vv?.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
      document.body.style.overflow = previousOverflow;
      root.style.removeProperty('--app-height');
    };
  }, [enabled]);
}
```

### خطوة 5.2 — `Frontend/index.html` (سطر 6)
- ابحث عن: `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />`
- استبدله بـ: `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, interactive-widget=resizes-content" />`

### خطوة 5.3 — `Frontend/components/dashboard/DashboardLayout.tsx`
- بعد سطر `import { useMerchantWalletStore } from '../../stores/useMerchantWalletStore';` أضف:
```ts
import { useOrderChatStore } from '../../stores/useOrderChatStore';
import { useChatStore } from '../../stores/useChatStore';
import { useVisualViewportHeight } from '../../hooks/useVisualViewportHeight';
```
  ⚠️ قبل الإضافة: تأكد إن `useOrderChatStore` و `useChatStore` **مش** مستوردين بالفعل في الملف. لو موجودين، متكررش الاستيراد.
- ابحث عن السطر:
```tsx
  return (
    <div className={`${currentPath === 'chats' ? 'h-dvh max-h-dvh overflow-hidden' : 'min-h-screen'} bg-[#0F0E0C] text-white font-sans selection:bg-gold-500 selection:text-white flex flex-col`}>
```
  استبدله بـ:
```tsx
  return (
    <div className={`${currentPath === 'chats' ? 'h-[var(--app-height,100dvh)] max-h-[var(--app-height,100dvh)] overflow-hidden' : 'min-h-screen'} bg-[#0F0E0C] text-white font-sans selection:bg-gold-500 selection:text-white flex flex-col`}>
```
- **قبل** سطر `  return (` ده مباشرة (يعني بعد السطور الفاضية اللي فوقه) أضف:
```tsx
  const hasOpenOrderChat = useOrderChatStore((s) => !!s.activeChat);
  const hasOpenSupportChat = useChatStore((s) => !!s.activeChatId);
  const hideHeaderOnMobile = currentPath === 'chats' && role !== 'admin' && (hasOpenOrderChat || hasOpenSupportChat);
  useVisualViewportHeight(currentPath === 'chats');

```
  ⚠️ لازم يكونوا **قبل** `return` ومش داخل أي `if` (قواعد React hooks). لو فيه `return` مبكر قبل المكان ده في الدالة → **توقّف واسأل**.
- ابحث عن:
```tsx
        <header className="shrink-0 sticky top-0 z-40 px-4 md:px-6 py-4 bg-[#0F0E0C]/95 border-b border-white/5 flex items-center justify-between">
```
  استبدله بـ:
```tsx
        <header className={`shrink-0 sticky top-0 z-40 px-4 md:px-6 py-4 bg-[#0F0E0C]/95 border-b border-white/5 items-center justify-between ${hideHeaderOnMobile ? 'hidden md:flex' : 'flex'}`}>
```
  (على الموبايل لما محادثة مفتوحة الهيدر يختفي — فيه زرار رجوع جوه الشات نفسه. على الكمبيوتر مفيش تغيير.)

### خطوة 5.4 — `Frontend/stores/useOrderChatStore.ts`: تقليل إرسال "يكتب الآن"
- ابحث عن: `export const useOrderChatStore = create<OrderChatState>((set, get) => ({`
  **قبله مباشرة** أضف:
```ts
const typingEmitState = new Map<string, { last: number; isTyping: boolean }>();
const TYPING_EMIT_INTERVAL_MS = 2000;

```
- ابحث عن:
```ts
    setTypingStatus: (chatId: string, isTyping: boolean, userId: string) => {
        const socket = get().socket;
        if (socket) {
            socket.emit('typing', { chatId, isTyping, userId });
        }
    },
```
  استبدله بـ:
```ts
    setTypingStatus: (chatId: string, isTyping: boolean, userId: string) => {
        const socket = get().socket;
        if (!socket) return;
        const now = Date.now();
        const previous = typingEmitState.get(chatId);
        if (isTyping && previous?.isTyping && now - previous.last < TYPING_EMIT_INTERVAL_MS) return;
        if (!isTyping && previous && !previous.isTyping) return;
        typingEmitState.set(chatId, { last: now, isTyping });
        socket.emit('typing', { chatId, isTyping, userId });
    },
```

### خطوة 5.5 — `Frontend/components/dashboard/chat/ChatWindow.tsx`: سكرول ذكي داخل الصندوق فقط
- ابحث عن:
```tsx
  // Auto Scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayChat?.messages, pendingAttachment, orderChat?.messages]);
```
  استبدله بـ:
```tsx
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const lastScrolledChatIdRef = useRef<string | null>(null);
  const typingIdleRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chatMessages: any[] = (displayChat?.messages as any[]) ?? [];
  const lastChatMessage: any = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1] : null;
  const scrollKey = `${displayChat?.id ?? ''}|${chatMessages.length}|${lastChatMessage?.id ?? ''}|${pendingAttachment ? 1 : 0}`;

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  // Auto scroll only the messages box, and only when a new message arrives
  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const currentChatId = displayChat?.id ?? null;
    const chatChanged = lastScrolledChatIdRef.current !== currentChatId;
    lastScrolledChatIdRef.current = currentChatId;
    const isMine = lastChatMessage?.sender === 'me';
    if (chatChanged || isMine || isNearBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: chatChanged ? 'auto' : 'smooth' });
      isNearBottomRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollKey]);

  useEffect(() => () => {
    if (typingIdleRef.current) clearTimeout(typingIdleRef.current);
  }, []);
```
  ⚠️ لازم تتأكد إن `useRef` موجود في سطر `import React, { ... } from 'react';` أعلى الملف (هو مستخدم بالفعل لـ `messagesEndRef`).

### خطوة 5.6 — نفس الملف: ربط صندوق الرسائل
- ابحث عن:
```tsx
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 sm:space-y-6 relative pb-3">
```
  استبدله بـ:
```tsx
      {/* Messages */}
      <div
        ref={messagesContainerRef}
        onScroll={handleMessagesScroll}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-4 sm:space-y-6 relative pb-3"
      >
```

### خطوة 5.7 — نفس الملف: نقل مؤشر "يكتب الآن" خارج القائمة
- **احذف** هذا الجزء من داخل قائمة الرسائل:
```tsx
        {/* Global Typing Indicator */}
        {showTypingIndicator && (
          <div className="flex items-center gap-2 text-white/50 text-xs italic animate-pulse">
            <span className="w-1.5 h-1.5 bg-gold-500 rounded-full"></span>
            <span className="w-1.5 h-1.5 bg-gold-500 rounded-full animation-delay-150"></span>
            <span className="w-1.5 h-1.5 bg-gold-500 rounded-full animation-delay-300"></span>
            {t.dashboard.chat?.someoneTyping || 'Someone is typing...'}
          </div>
        )}
```
- ابحث عن:
```tsx
      {/* Footer / Status Banner — always pinned; never clipped by message scroll */}
      <div className="shrink-0 p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#151310] border-t border-white/10 z-30 relative">
```
  **بعده مباشرة** أضف (يطفو فوق الفوتر بدون ما يزق أي حاجة):
```tsx
        {showTypingIndicator && (
          <div className="pointer-events-none absolute bottom-full start-3 sm:start-4 mb-1 flex items-center gap-2 rounded-full bg-[#151310]/90 border border-white/10 px-3 py-1 text-white/60 text-xs italic animate-pulse">
            <span className="w-1.5 h-1.5 bg-gold-500 rounded-full"></span>
            <span className="w-1.5 h-1.5 bg-gold-500 rounded-full animation-delay-150"></span>
            <span className="w-1.5 h-1.5 bg-gold-500 rounded-full animation-delay-300"></span>
            {t.dashboard.chat?.someoneTyping || 'Someone is typing...'}
          </div>
        )}
```

### خطوة 5.8 — نفس الملف: حقل الكتابة
- ابحث عن:
```tsx
                onChange={(e) => {
                  setText(e.target.value);
                  if (isOrderChat && orderChat) {
                    useOrderChatStore.getState().setTypingStatus(orderChat.id, e.target.value.length > 0, user?.id || '');
                  }
                }}
```
  استبدله بـ:
```tsx
                onChange={(e) => {
                  const value = e.target.value;
                  setText(value);
                  if (isOrderChat && orderChat) {
                    const typingChatId = orderChat.id;
                    const typingUserId = user?.id || '';
                    const setTyping = useOrderChatStore.getState().setTypingStatus;
                    setTyping(typingChatId, value.length > 0, typingUserId);
                    if (typingIdleRef.current) clearTimeout(typingIdleRef.current);
                    if (value.length > 0) {
                      typingIdleRef.current = setTimeout(() => setTyping(typingChatId, false, typingUserId), 3000);
                    }
                  }
                }}
```
- في نفس الـ `<input>` ابحث عن:
  `className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:border-gold-500 outline-none placeholder:text-white/30"`
  استبدله بـ:
  `className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-base sm:text-sm text-white focus:border-gold-500 outline-none placeholder:text-white/30"`
- وفي نفس الـ `<input>`، بعد السطر `                aria-label={language === 'ar' ? 'رسالة' : 'Message'}` أضف:
```tsx
                enterKeyHint="send"
                autoComplete="off"
```

### تحقق 5
- type-check الفرونت → 245 أو أقل.
- على موبايل حقيقي (iPhone + Android): افتح محادثة، اكتب جملة طويلة ← **الشاشة ثابتة**، مفيش zoom، الهيدر العام مخفي، الكيبورد مش بيغطي حقل الكتابة.
- اطلع لفوق تقرأ رسائل قديمة والطرف التاني يبعت ← **مش** هيشدّك لتحت. ابعت أنت رسالة ← ينزل لتحت.
- على الكمبيوتر: نفس الشكل القديم بالظبط.

---

## المرحلة 6 — المشكلة 3: بيانات البنك و Stripe في ملف العميل والمتجر (أدمن) + إصلاحات أمنية

**المطلوب:** قسم في تبويب "المالية" في ملف العميل وملف المتجر يعرض: بيانات البنك (لو متسجلة) + حالة ربط Stripe.

**🚨 ثغرات أمنية اكتشفتها أثناء الفحص (لازم تتصلح هنا):**
1. `GET /users/admin/customers/:id` (`users.service.ts` → `adminFindCustomerById`) بيرجع صف المستخدم **كامل** بما فيه `passwordHash` و `otpCode` و `otpExpiresAt` والـ IBAN كامل.
2. نفس الـ endpoint + `GET /stores/:id` (`stores.service.ts` → `findOne`) بيرجعوا الجلسات `Session` **بالـ `token` بتاعها** — ده ممكن يُستخدم لسرقة جلسة.

**قرار صاحب المشروع:** الكارت يعرض **الـ IBAN كامل**. لحماية الخصوصية، الكارت ملفوف بـ `BlurredSection isSectionBlurred('merchant_bank_details')` في الملفين — يعني موظف الأدمن اللي صلاحياته مقيدة يشوفه مموّه، والـ ADMIN/SUPER_ADMIN يشوفه كامل. رقم حساب Stripe يفضل مخفي جزئيًا.

### خطوة 6.1 — `backend/src/payments/payout-account.util.ts`: دالة جديدة
في **آخر الملف** أضف:
```ts

export interface AdminPayoutMethodsDto {
    bank: {
        isLinked: boolean;
        bankName: string | null;
        accountHolder: string | null;
        iban: string | null;
        maskedIban: string | null;
        swift: string | null;
        verificationStatus: PayoutVerificationStatus;
    };
    stripe: {
        isConnected: boolean;
        onboarded: boolean;
        maskedAccountId: string | null;
        chargesEnabled: boolean | null;
        payoutsEnabled: boolean | null;
        detailsSubmitted: boolean | null;
        requirementsDueCount: number | null;
        disabledReason: string | null;
        statusUpdatedAt: string | null;
    };
    readiness: { hasBank: boolean; hasStripe: boolean; hasAny: boolean };
}

/** Admin payout summary: the Stripe account id is always masked. */
export function buildAdminPayoutMethods(input: {
    bankName?: string | null;
    bankAccountHolder?: string | null;
    bankIban?: string | null;
    bankSwift?: string | null;
    bankDetailsVerified?: boolean | null;
    stripeAccountId?: string | null;
    stripeOnboarded?: boolean | null;
    stripeChargesEnabled?: boolean | null;
    stripePayoutsEnabled?: boolean | null;
    stripeDetailsSubmitted?: boolean | null;
    stripeDisabledReason?: string | null;
    stripeRequirementsDue?: unknown;
    stripeStatusUpdatedAt?: Date | string | null;
}): AdminPayoutMethodsDto {
    const bank = buildPayoutBankDetailsResponse({
        bankName: input.bankName,
        bankAccountHolder: input.bankAccountHolder,
        bankIban: input.bankIban,
        bankSwift: input.bankSwift,
        bankDetailsVerified: Boolean(input.bankDetailsVerified),
    });
    const readiness = getPayoutReadiness({
        bankIban: input.bankIban,
        stripeAccountId: input.stripeAccountId,
        stripeOnboarded: Boolean(input.stripeOnboarded),
        stripeChargesEnabled: Boolean(input.stripeChargesEnabled),
        stripePayoutsEnabled: Boolean(input.stripePayoutsEnabled),
    });
    const requirementsDueCount = Array.isArray(input.stripeRequirementsDue)
        ? input.stripeRequirementsDue.length
        : null;
    const statusUpdatedAt = input.stripeStatusUpdatedAt
        ? new Date(input.stripeStatusUpdatedAt).toISOString()
        : null;

    return {
        bank: {
            isLinked: bank.isLinked,
            bankName: bank.bankName,
            accountHolder: bank.accountHolder,
            iban: bank.iban,
            maskedIban: bank.maskedIban,
            swift: bank.swift,
            verificationStatus: bank.verificationStatus,
        },
        stripe: {
            isConnected: Boolean(input.stripeAccountId?.trim()),
            onboarded: Boolean(input.stripeOnboarded),
            maskedAccountId: maskStripeAccountId(input.stripeAccountId),
            chargesEnabled: input.stripeChargesEnabled ?? null,
            payoutsEnabled: input.stripePayoutsEnabled ?? null,
            detailsSubmitted: input.stripeDetailsSubmitted ?? null,
            requirementsDueCount,
            disabledReason: input.stripeDisabledReason ?? null,
            statusUpdatedAt,
        },
        readiness: {
            hasBank: readiness.hasBank,
            hasStripe: readiness.hasStripe,
            hasAny: readiness.hasAny,
        },
    };
}
```

### خطوة 6.2 — `backend/src/users/users.service.ts`: الاستيراد
- بعد السطر `import { enrichSessionLocations } from '../common/ip/ip-geolocation.util';` أضف:
```ts
import { buildAdminPayoutMethods } from '../payments/payout-account.util';
```
  ⚠️ لو الملف بيستورد بالفعل من `'../payments/payout-account.util'` في سطر تاني، أضف `buildAdminPayoutMethods` لنفس السطر بدل سطر جديد.

### خطوة 6.3 — نفس الملف: إخفاء token الجلسات
داخل `adminFindCustomerById` ابحث عن:
```ts
        Session: {
          orderBy: { lastActive: 'desc' },
          take: 10
        },
```
استبدله بـ:
```ts
        Session: {
          orderBy: { lastActive: 'desc' },
          take: 10,
          select: {
            id: true,
            userId: true,
            fingerprint: true,
            device: true,
            os: true,
            location: true,
            ip: true,
            lastActive: true,
            createdAt: true,
          },
        },
```

### خطوة 6.4 — نفس الملف: إزالة الحقول السرية + إضافة payoutMethods
داخل `adminFindCustomerById` ابحث عن:
```ts
    return {
      ...user,
      Session: enrichedSessions,
      ltv,
      totalSpent: ltv, // Consistency for 2026 platform standards
      successRate,
      violationScore,
      status: user.status || 'ACTIVE',
      adminNotes: user.adminNotes || ''
    };
  }
```
استبدله بـ:
```ts
    const payoutMethods = buildAdminPayoutMethods(user);
    const safeUser: Record<string, unknown> = { ...user };
    for (const secretKey of ['passwordHash', 'otpCode', 'otpExpiresAt', 'bankIban']) {
      delete safeUser[secretKey];
    }

    return {
      ...safeUser,
      Session: enrichedSessions,
      ltv,
      totalSpent: ltv, // Consistency for 2026 platform standards
      successRate,
      violationScore,
      status: user.status || 'ACTIVE',
      adminNotes: user.adminNotes || '',
      payoutMethods,
    };
  }
```

### خطوة 6.5 — `backend/src/stores/stores.service.ts`
- بعد السطر `import { StoreStripeActivationService } from './store-stripe-activation.service';` أضف:
```ts
import { buildAdminPayoutMethods } from '../payments/payout-account.util';
```
  (نفس التحذير: لو فيه استيراد موجود من نفس الملف، ضيفها له.)
- داخل `findOne` (حوالي سطر 381، داخل `owner: { select: {...} }`) ابحث عن:
```ts
                        Session: {
                            orderBy: { lastActive: 'desc' },
                            take: 10
                        },
```
  استبدله بـ:
```ts
                        Session: {
                            orderBy: { lastActive: 'desc' },
                            take: 10,
                            select: {
                                id: true,
                                userId: true,
                                fingerprint: true,
                                device: true,
                                os: true,
                                location: true,
                                ip: true,
                                lastActive: true,
                                createdAt: true,
                            },
                        },
```
- داخل نفس الدالة ابحث عن:
```ts
            performanceScore: calculatedScore,
            operationalKpis,
            rating: Number(store.rating) || 0,
```
  استبدله بـ:
```ts
            performanceScore: calculatedScore,
            operationalKpis,
            rating: Number(store.rating) || 0,
            payoutMethods: buildAdminPayoutMethods(store),
```

### تحقق 6-أ (باك إند)
```powershell
cd "F:\Desktop1\Marketplace Admin System\backend"
$o = npx tsc --noEmit -p tsconfig.build.json 2>&1 | Out-String; ($o -split "`r?`n" | Where-Object { $_ -match 'error TS' }).Count
```
لازم `0`. لو ظهر خطأ في `enrichSessionLocations` بسبب نوع الـ Session → **توقّف واسأل** (متغيّرش الدالة).

### خطوة 6.6 — `Frontend/types/payout-account.ts`: النوع
في **آخر الملف** أضف:
```ts

export interface AdminPayoutMethods {
  bank: {
    isLinked: boolean;
    bankName: string | null;
    accountHolder: string | null;
    iban: string | null;
    maskedIban: string | null;
    swift: string | null;
    verificationStatus: PayoutVerificationStatus;
  };
  stripe: {
    isConnected: boolean;
    onboarded: boolean;
    maskedAccountId: string | null;
    chargesEnabled: boolean | null;
    payoutsEnabled: boolean | null;
    detailsSubmitted: boolean | null;
    requirementsDueCount: number | null;
    disabledReason: string | null;
    statusUpdatedAt: string | null;
  };
  readiness: { hasBank: boolean; hasStripe: boolean; hasAny: boolean };
}
```

### خطوة 6.7 — `Frontend/stores/useCustomerStore.ts`
- أعلى الملف أضف (بعد آخر `import`):
```ts
import type { AdminPayoutMethods } from '../types/payout-account';
```
- داخل `export interface Customer {` ابحث عن `  withdrawalRequests?: any[];` وأضف بعده:
```ts
  payoutMethods?: AdminPayoutMethods;
```

### خطوة 6.8 — ملف جديد `Frontend/components/dashboard/admin/AdminPayoutMethodsCard.tsx`
```tsx
import React, { memo } from 'react';
import { Landmark, CreditCard, CheckCircle2, AlertTriangle, Clock, XCircle } from 'lucide-react';
import { GlassCard } from '../../ui/GlassCard';
import type { AdminPayoutMethods } from '../../../types/payout-account';

interface AdminPayoutMethodsCardProps {
    payoutMethods?: AdminPayoutMethods | null;
    isAr: boolean;
}

type Tone = 'ok' | 'warn' | 'off';

const TONE_CLASSES: Record<Tone, string> = {
    ok: 'bg-green-500/10 text-green-400 border-green-500/20',
    warn: 'bg-gold-500/10 text-gold-400 border-gold-500/20',
    off: 'bg-white/5 text-white/40 border-white/10',
};

const StatusPill: React.FC<{ tone: Tone; label: string }> = ({ tone, label }) => {
    const Icon = tone === 'ok' ? CheckCircle2 : tone === 'warn' ? Clock : XCircle;
    return (
        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold ${TONE_CLASSES[tone]}`}>
            <Icon size={11} />
            {label}
        </span>
    );
};

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-white/5 last:border-b-0 min-w-0">
        <span className="text-[10px] font-black uppercase tracking-wider text-white/30 shrink-0">{label}</span>
        <span className="text-xs font-bold text-white/80 truncate text-end" dir="ltr">{value}</span>
    </div>
);

const flagLabel = (value: boolean | null, isAr: boolean): string =>
    value === null ? '—' : value ? (isAr ? 'مفعّل' : 'Enabled') : (isAr ? 'غير مفعّل' : 'Disabled');

export const AdminPayoutMethodsCard: React.FC<AdminPayoutMethodsCardProps> = memo(({ payoutMethods, isAr }) => {
    if (!payoutMethods) return null;
    const { bank, stripe } = payoutMethods;

    const bankTone: Tone = bank.verificationStatus === 'VERIFIED' ? 'ok' : bank.isLinked ? 'warn' : 'off';
    const bankLabel =
        bank.verificationStatus === 'VERIFIED'
            ? (isAr ? 'موثّق' : 'Verified')
            : bank.isLinked
              ? (isAr ? 'بانتظار المراجعة' : 'Pending review')
              : (isAr ? 'غير مضاف' : 'Not added');

    const stripeReady = stripe.onboarded && stripe.payoutsEnabled !== false;
    const stripeTone: Tone = !stripe.isConnected ? 'off' : stripeReady ? 'ok' : 'warn';
    const stripeLabel = !stripe.isConnected
        ? (isAr ? 'غير مربوط' : 'Not connected')
        : stripeReady
          ? (isAr ? 'مربوط وجاهز' : 'Connected & ready')
          : (isAr ? 'مربوط — غير مكتمل' : 'Connected — incomplete');

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
            <GlassCard className="p-5 border-white/5 no-entrance-anim min-w-0">
                <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-500 shrink-0">
                            <Landmark size={18} />
                        </div>
                        <h4 className="text-sm font-black text-white truncate">{isAr ? 'الحساب البنكي' : 'Bank account'}</h4>
                    </div>
                    <StatusPill tone={bankTone} label={bankLabel} />
                </div>
                {bank.isLinked ? (
                    <div>
                        <Row label={isAr ? 'اسم البنك' : 'Bank name'} value={bank.bankName || '—'} />
                        <Row label={isAr ? 'صاحب الحساب' : 'Account holder'} value={bank.accountHolder || '—'} />
                        <Row label="IBAN" value={bank.iban || bank.maskedIban || '—'} />
                        <Row label="SWIFT" value={bank.swift || '—'} />
                    </div>
                ) : (
                    <p className="text-xs text-white/40">{isAr ? 'لم يضف المستخدم بيانات بنكية بعد.' : 'No bank details added yet.'}</p>
                )}
            </GlassCard>

            <GlassCard className="p-5 border-white/5 no-entrance-anim min-w-0">
                <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-500 shrink-0">
                            <CreditCard size={18} />
                        </div>
                        <h4 className="text-sm font-black text-white truncate">Stripe Connect</h4>
                    </div>
                    <StatusPill tone={stripeTone} label={stripeLabel} />
                </div>
                {stripe.isConnected ? (
                    <div>
                        <Row label={isAr ? 'رقم الحساب' : 'Account'} value={stripe.maskedAccountId || '—'} />
                        <Row label={isAr ? 'إكمال التسجيل' : 'Onboarding'} value={stripe.onboarded ? (isAr ? 'مكتمل' : 'Completed') : (isAr ? 'غير مكتمل' : 'Incomplete')} />
                        <Row label={isAr ? 'استلام المدفوعات' : 'Charges'} value={flagLabel(stripe.chargesEnabled, isAr)} />
                        <Row label={isAr ? 'التحويلات' : 'Payouts'} value={flagLabel(stripe.payoutsEnabled, isAr)} />
                        {stripe.requirementsDueCount !== null && stripe.requirementsDueCount > 0 && (
                            <div className="mt-3 flex items-start gap-2 p-2.5 rounded-xl bg-gold-500/10 border border-gold-500/20">
                                <AlertTriangle size={14} className="text-gold-400 shrink-0 mt-0.5" />
                                <p className="text-[11px] text-gold-200">
                                    {isAr
                                        ? `مطلوب ${stripe.requirementsDueCount} بيانات إضافية في Stripe`
                                        : `${stripe.requirementsDueCount} Stripe requirement(s) due`}
                                </p>
                            </div>
                        )}
                        {stripe.disabledReason && (
                            <p className="mt-2 text-[10px] text-red-300/80 font-mono break-all" dir="ltr">{stripe.disabledReason}</p>
                        )}
                    </div>
                ) : (
                    <p className="text-xs text-white/40">{isAr ? 'لم يتم ربط حساب Stripe بعد.' : 'No Stripe account connected yet.'}</p>
                )}
            </GlassCard>
        </div>
    );
});

AdminPayoutMethodsCard.displayName = 'AdminPayoutMethodsCard';
```
⚠️ تأكد إن الأيقونات `Landmark, CreditCard, CheckCircle2, AlertTriangle, Clock, XCircle` موجودة في `lucide-react` (كلها أيقونات قياسية). لو type-check اشتكى من واحدة → **توقّف واسأل**.

### خطوة 6.9 — `Frontend/components/dashboard/admin/AdminCustomerProfile.tsx`
- بعد السطر `import { chatsApi } from '../../../services/api/chats';` أضف:
```ts
import { AdminPayoutMethodsCard } from './AdminPayoutMethodsCard';
```
- ابحث عن (سطر ~1060-1062، بعد كارت "نقاط الولاء"):
```tsx
                                                </div>

                                                <div className="flex flex-col gap-10">

                                                    {/* Journal 1: Orders & Payments Ledger */}
```
  استبدله بـ:
```tsx
                                                </div>

                                                <BlurredSection isBlurred={isSectionBlurred('merchant_bank_details')}>
                                                    <AdminPayoutMethodsCard payoutMethods={customer.payoutMethods} isAr={isAr} />
                                                </BlurredSection>

                                                <div className="flex flex-col gap-10">

                                                    {/* Journal 1: Orders & Payments Ledger */}
```
  ⚠️ لو الـ anchor ظهر أكتر من مرة أو مش موجود بالظبط → توقّف واسأل.

### خطوة 6.10 — `Frontend/components/dashboard/admin/AdminStoreProfile.tsx`
- بعد السطر `import { useAdminPermissionsStore } from '../../../stores/useAdminPermissionsStore';` أضف:
```ts
import { AdminPayoutMethodsCard } from './AdminPayoutMethodsCard';
```
- ابحث عن (سطر ~2467-2472):
```tsx
                                        </motion.div>
                                    </div>

                                    {/* Ledgers Stack */}
                                    <div className="flex flex-col gap-8">
```
  استبدله بـ:
```tsx
                                        </motion.div>
                                    </div>

                                    <BlurredSection isBlurred={isSectionBlurred('merchant_bank_details')}>
                                        <AdminPayoutMethodsCard payoutMethods={vendor?.payoutMethods} isAr={isAr} />
                                    </BlurredSection>

                                    {/* Ledgers Stack */}
                                    <div className="flex flex-col gap-8">
```

**الـ Realtime:** مش محتاج كود جديد. صفحة العميل مشتركة بالفعل في تحديثات جدول `users`، وصفحة المتجر في `stores` — أي تعديل في بيانات البنك/Stripe بيعمل refetch تلقائي والكارت يتحدث.

### تحقق 6
- type-check الفرونت → 245 أو أقل. الباك إند → 0.
- ملف عميل عنده بنك: تبويب المالية يعرض الكارت والـ IBAN كامل (لحساب ADMIN/SUPER_ADMIN).
- افتح DevTools ← Network ← طلب `admin/customers/<id>` ← **مفيش** `passwordHash` ولا `otpCode` ولا `otpExpiresAt` ولا حقل `bankIban` في الجذر ولا `token` داخل `Session` (الـ IBAN موجود فقط داخل `payoutMethods.bank.iban`).

---

## المرحلة 7 — المشكلة 5: شات منفصل لكل قطعة في الطلب المتعدد + ثغرة `/chats/init`

**السبب الجذري (تم التأكد منه من قاعدة البيانات الحية):**
جدول `order_chats` عليه قيد فريد `order_chats_order_id_vendor_id_type_key UNIQUE (order_id, vendor_id, type)` ← محادثة واحدة فقط لكل (طلب + تاجر). لو نفس التاجر قدّم عرض على قطعة 1 وقطعة 2، الضغط على شات القطعة 2 بيفتح نفس محادثة القطعة 1. ومفيش عمود `order_part_id` أصلًا.

**🚨 ثغرة أمنية:** `POST /chats/init` **مش بيتحقق** إن الطلب ملك العميل، ولا إن التاجر عنده عرض على الطلب، والـ body مش بيتعمله validation. أي عميل يقدر يفتح محادثة على طلب حد تاني.

**⚠️ تحذير مهم اكتشفته:** محادثات الدعم الفني (`type = 'support'`) بيكون فيها `order_id` و `vendor_id` = NULL. لو استخدمنا قيد فريد عادي بـ `NULLS NOT DISTINCT` هيكسر إنشاء تذاكر الدعم. عشان كده الحل بيستخدم **فهرس جزئي (partial index)** على `type = 'order'` فقط.

**الحل:**
- عمود جديد `order_part_id` في `order_chats`.
- قيد فريد جديد: (طلب + تاجر + قطعة) لمحادثات الطلبات فقط.
- عنوان المحادثة يبقى **اسم القطعة**، تحت نفس رقم الطلب.
- التحقق من الملكية والعرض في الباك إند + DTO.

**ترتيب النشر (إلزامي):** ملف SQL لازم يتنفّذ على قاعدة البيانات **قبل** نشر الباك إند الجديد. (الباك إند الجديد بيقرأ العمود `order_part_id`؛ لو مش موجود كل الشاتات هتقع.) لو الرفع على `main` بيعمل نشر تلقائي، نفّذ SQL **قبل** الـ push.

### خطوة 7.1 — ملف جديد `supabase/migrations/20261002_order_chat_per_part.sql`
```sql
-- Per-part order chats: one order chat per (order, vendor, part).
-- Support chats (type <> 'order') keep their previous uniqueness semantics.
begin;

alter table public.order_chats
  add column if not exists order_part_id uuid null
  references public.order_parts(id) on delete set null;

alter table public.order_chats
  drop constraint if exists order_chats_order_id_vendor_id_type_key;
drop index if exists public.order_chats_order_id_vendor_id_type_key;

create unique index if not exists order_chats_order_vendor_part_uniq
  on public.order_chats (
    order_id,
    vendor_id,
    coalesce(order_part_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  where type = 'order';

create unique index if not exists order_chats_non_order_uniq
  on public.order_chats (order_id, vendor_id, type)
  where type <> 'order';

create index if not exists order_chats_order_part_id_idx
  on public.order_chats (order_part_id);

-- Backfill: existing chats where the vendor offered on exactly one part of that order
update public.order_chats c
set order_part_id = s.order_part_id
from (
  select o.order_id, o.store_id, (array_agg(distinct o.order_part_id))[1] as order_part_id
  from public.offers o
  where o.order_part_id is not null
  group by o.order_id, o.store_id
  having count(distinct o.order_part_id) = 1
) s
where c.type = 'order'
  and c.order_part_id is null
  and c.order_id = s.order_id
  and c.vendor_id = s.store_id;

commit;
```

### خطوة 7.2 — تنفيذ SQL على قاعدة البيانات (صاحب المشروع فقط)
⛔ **Gemini ممنوع يتصل بقاعدة البيانات أو ينفذ SQL بأي طريقة.** بعد ما تكتب الملف في الخطوة 7.1، **توقّف** واكتب لصاحب المشروع:
> "ملف `supabase/migrations/20261002_order_chat_per_part.sql` جاهز. نفّذه من Supabase Dashboard ← SQL Editor، وبعدها نفّذ استعلام التحقق وابعتلي النتيجة."

**صاحب المشروع ينفّذ:**
1. Supabase Dashboard ← SQL Editor ← الصق محتوى الملف كامل ← Run.
2. استعلام التحقق:
```sql
select indexname from pg_indexes
where schemaname = 'public' and tablename = 'order_chats'
order by indexname;

select count(*)::int as total, count(order_part_id)::int as with_part
from public.order_chats where type = 'order';
```
**المتوقع:** قائمة الفهارس فيها `order_chats_order_vendor_part_uniq` و `order_chats_non_order_uniq` و `order_chats_order_part_id_idx`، و**مفيش** `order_chats_order_id_vendor_id_type_key`.

Gemini يكمّل الخطوة 7.3 **فقط بعد** ما صاحب المشروع يأكد إن SQL اتنفّذ بنجاح.

### خطوة 7.3 — `backend/prisma/schema.prisma`: موديل `OrderChat` (سطر ~1055)
- ابحث عن:
```prisma
  customerId String?   @map("customer_id") @db.Uuid
  status     String    @default("OPEN") // OPEN, CLOSED, EXPIRED, RESOLVED (for support)
```
  (داخل `model OrderChat`) واستبدله بـ:
```prisma
  customerId String?   @map("customer_id") @db.Uuid
  orderPartId String?  @map("order_part_id") @db.Uuid
  status     String    @default("OPEN") // OPEN, CLOSED, EXPIRED, RESOLVED (for support)
```
- ابحث عن:
```prisma
  customer User?  @relation(fields: [customerId], references: [id], onDelete: Cascade)

  // Modified uniqueness constraints to allow multiple support chats per order
  @@unique([orderId, vendorId, type])
```
  استبدله بـ:
```prisma
  customer User?  @relation(fields: [customerId], references: [id], onDelete: Cascade)
  orderPart OrderPart? @relation(fields: [orderPartId], references: [id], onDelete: SetNull)

  // Uniqueness is enforced by partial indexes (see supabase/migrations/20261002_order_chat_per_part.sql)
  @@index([orderPartId])
```
  ⚠️ الأسطر `@@index([orderId])` و `@@index([vendorId])` ... اللي بعدها **تفضل زي ما هي**.

### خطوة 7.4 — نفس الملف: موديل `OrderPart` (سطر ~840)
- ابحث عن:
```prisma
  offers           Offer[]
  shippingAddress  OrderShippingAddress?
  shippingWaybills ShippingWaybill[]

  @@map("order_parts")
```
  استبدله بـ:
```prisma
  offers           Offer[]
  shippingAddress  OrderShippingAddress?
  shippingWaybills ShippingWaybill[]
  orderChats       OrderChat[]

  @@map("order_parts")
```

### خطوة 7.5 — توليد Prisma Client
```powershell
cd "F:\Desktop1\Marketplace Admin System\backend"; npx prisma validate; npx prisma generate
```
لازم الاتنين ينجحوا. ⚠️ **ممنوع** `prisma db push` أو `prisma migrate` نهائيًا.

### خطوة 7.6 — ملف جديد `backend/src/chat/dto/init-chat.dto.ts`
```ts
import { IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class InitChatDto {
    @IsUUID()
    @IsNotEmpty()
    orderId: string;

    @IsUUID()
    @IsNotEmpty()
    vendorId: string;

    @IsUUID()
    @IsOptional()
    orderPartId?: string;
}
```

### خطوة 7.7 — `backend/src/chat/chat.controller.ts`
- بعد السطر `import { ResourceAccessService } from '../common/authorization/resource-access.service';` أضف:
```ts
import { InitChatDto } from './dto/init-chat.dto';
```
- ابحث عن:
```ts
    @Post('init')
    async initiateChat(
        @Body() body: { orderId: string; vendorId: string },
        @Request() req
    ) {
        if (req.user.role !== 'CUSTOMER') {
            throw new ForbiddenException('Only customers can initiate order chats.');
        }
        return this.chatService.createOrGetChat(body.orderId, body.vendorId, req.user.id);
    }
```
  استبدله بـ:
```ts
    @Post('init')
    async initiateChat(
        @Body() body: InitChatDto,
        @Request() req
    ) {
        if (req.user.role !== 'CUSTOMER') {
            throw new ForbiddenException('Only customers can initiate order chats.');
        }
        return this.chatService.createOrGetChat(body.orderId, body.vendorId, req.user.id, body.orderPartId);
    }
```

### خطوة 7.8 — `backend/src/chat/chat.service.ts`: استبدال `createOrGetChat` بالكامل
- ابحث عن بداية الدالة: `    async createOrGetChat(orderId: string, vendorId: string, customerId: string) {`
- ونهايتها (قبل `    async getChatById(id: string) {` مباشرة):
```ts
        if (!fullChat) throw new NotFoundException('Chat not found');
        return this.mapChatToDto(fullChat);
    }
```
- **استبدل الدالة كلها** (من سطر البداية لحد `}` اللي بيقفلها، وليس `getChatById`) بالكود ده:
```ts
    private async findOrderChat(orderId: string, vendorId: string, orderPartId: string | null) {
        return this.prisma.orderChat.findFirst({
            where: {
                orderId,
                vendorId,
                type: 'order',
                ...(orderPartId ? { orderPartId } : {}),
            },
            orderBy: { createdAt: 'asc' },
        });
    }

    private async createOrderChatSafe(data: {
        orderId: string;
        vendorId: string;
        customerId: string;
        orderPartId: string | null;
        status: string;
        expiryAt: Date;
    }) {
        try {
            return await this.prisma.orderChat.create({
                data: { ...data, type: 'order' },
            });
        } catch (error: any) {
            if (error?.code === 'P2002') {
                const existing = await this.findOrderChat(data.orderId, data.vendorId, data.orderPartId);
                if (existing) return existing;
            }
            throw error;
        }
    }

    private async loadOrderChatDto(chatId: string) {
        const fullChat = await this.prisma.orderChat.findUnique({
            where: { id: chatId },
            include: {
                vendor: { select: { name: true, logo: true, storeCode: true } },
                customer: { select: { name: true, avatar: true } },
                order: { select: { orderNumber: true, partName: true } },
                orderPart: { select: { name: true } },
                messages: { orderBy: { createdAt: 'asc' } },
            },
        });
        if (!fullChat) throw new NotFoundException('Chat not found');
        return this.mapChatToDto(fullChat);
    }

    async createOrGetChat(orderId: string, vendorId: string, customerId: string, orderPartId?: string | null) {
        const partId = orderPartId || null;

        // 1. Order must exist and belong to the requesting customer
        const order = await this.prisma.order.findUnique({
            where: { id: orderId }
        });
        if (!order) throw new NotFoundException('Order not found');
        if (order.customerId !== customerId) {
            throw new ForbiddenException('You do not have access to this order.');
        }

        // 2. Vendor must have an offer on this order (and on this part when provided)
        const vendorOffer = await this.prisma.offer.findFirst({
            where: {
                orderId,
                storeId: vendorId,
                ...(partId ? { orderPartId: partId } : {}),
            },
            select: { id: true },
        });
        if (!vendorOffer) {
            throw new ForbiddenException('This merchant has no offer on this order.');
        }

        // Rule: If an offer is already accepted, ONLY that vendor can chat
        if (order.acceptedOfferId) {
            const acceptedOffer = await this.prisma.offer.findUnique({ where: { id: order.acceptedOfferId } });
            if (acceptedOffer && acceptedOffer.storeId !== vendorId) {
                const existing = await this.findOrderChat(orderId, vendorId, partId);
                if (existing) return existing; // likely closed

                return this.createOrderChatSafe({
                    orderId, vendorId, customerId, orderPartId: partId, status: 'CLOSED', expiryAt: new Date(),
                });
            }
        }

        // Rule: Cancelled / completed / warranty — order chat must stay CLOSED (no reopen)
        if (shouldCloseOrderChat(order.status)) {
            let kept = await this.findOrderChat(orderId, vendorId, partId);
            if (kept) {
                if (kept.status === 'OPEN') {
                    await this.prisma.orderChat.update({
                        where: { id: kept.id },
                        data: { status: 'CLOSED' },
                    });
                    this.chatGateway.server.to(kept.id).emit('chatStatusChanged', {
                        chatId: kept.id,
                        status: 'CLOSED',
                        reason: 'ORDER_COMPLETED',
                    });
                }
            } else {
                kept = await this.createOrderChatSafe({
                    orderId, vendorId, customerId, orderPartId: partId, status: 'CLOSED', expiryAt: new Date(),
                });
            }
            return this.loadOrderChatDto(kept.id);
        }

        // Rule: 24h / selection Expiry — ONLY while still in offer/selection phases
        // (never expire chats for cancelled/completed or post-acceptance fulfillment)
        const now = new Date();
        const orderCreated = new Date(order.createdAt);
        const diffHours = (now.getTime() - orderCreated.getTime()) / (1000 * 60 * 60);

        let isExpired = false;
        if (!order.acceptedOfferId && isOfferPhaseOrderStatus(order.status)) {
            if (order.status === OrderStatus.AWAITING_SELECTION) {
                if (order.selectionDeadlineAt && now > new Date(order.selectionDeadlineAt)) {
                    isExpired = true;
                } else if (!order.selectionDeadlineAt && diffHours > 48) {
                    // Fallback: 48h from creation (24h collecting + 24h selection)
                    isExpired = true;
                }
            } else if (diffHours > 24) {
                isExpired = true;
            }
        }

        if (isExpired) {
            const existing = await this.findOrderChat(orderId, vendorId, partId);
            if (existing && existing.status !== 'EXPIRED') {
                return this.prisma.orderChat.update({
                    where: { id: existing.id },
                    data: { status: 'EXPIRED' }
                });
            }
            if (!existing) {
                return this.createOrderChatSafe({
                    orderId, vendorId, customerId, orderPartId: partId, status: 'EXPIRED', expiryAt: new Date(),
                });
            }
            return existing;
        }

        // Normal creation or retrieval
        let chat = await this.findOrderChat(orderId, vendorId, partId);

        if (!chat) {
            // Default expiry only meaningful during offer phase
            const expiryDate = new Date(orderCreated.getTime() + 24 * 60 * 60 * 1000);
            chat = await this.createOrderChatSafe({
                orderId, vendorId, customerId, orderPartId: partId, status: 'OPEN', expiryAt: expiryDate,
            });
        }

        return this.loadOrderChatDto(chat.id);
    }
```
⚠️ متغيّرش أي حاجة في `getChatById` أو أي دالة تانية في هذه الخطوة.

### خطوة 7.9 — نفس الملف: اسم القطعة في عنوان المحادثة
- داخل `getChatById` (سطر ~195 و ~213 — مرتين) ابحث عن:
  `order: { select: { orderNumber: true, partName: true, id: true, status: true } },`
  وبعد **كل** واحد منهم أضف سطر:
  `orderPart: { select: { name: true } },`
  (بنفس المسافات البادئة.)
- داخل `getUserChats` في `const baseInclude = {` (سطر ~235) نفس الكلام: بعد سطر `order: { select: { orderNumber: true, partName: true, id: true, status: true } },` أضف:
  `            orderPart: { select: { name: true } },`
- داخل `private mapChatToDto(chat: any)` ابحث عن:
  `            partName: chat.order?.partName,`
  استبدله بـ:
  `            partName: chat.orderPart?.name ?? chat.order?.partName,`

### تحقق 7-أ (باك إند)
```powershell
cd "F:\Desktop1\Marketplace Admin System\backend"; rg -n "orderId_vendorId_type" src --glob "!**/generated/**"
```
المتوقع: **لا شيء**. ثم type-check الباك إند → `0`.

### خطوة 7.10 — `Frontend/stores/useOrderChatStore.ts`
- ابحث عن: `    fetchChat: (orderId: string, vendorId: string) => Promise<any>;`
  استبدله بـ: `    fetchChat: (orderId: string, vendorId: string, orderPartId?: string | null) => Promise<any>;`
- ابحث عن:
```ts
    fetchChat: async (orderId: string, vendorId: string) => {
        set({ isChatContentLoading: true, error: null });
        try {
            // Initiate via Backend to ensure it exists and runs guards
            const response = await api.post('/chats/init', { orderId, vendorId });
```
  استبدله بـ:
```ts
    fetchChat: async (orderId: string, vendorId: string, orderPartId?: string | null) => {
        set({ isChatContentLoading: true, error: null });
        try {
            // Initiate via Backend to ensure it exists and runs guards
            const response = await api.post('/chats/init', {
                orderId,
                vendorId,
                ...(orderPartId ? { orderPartId } : {}),
            });
```

### خطوة 7.11 — `Frontend/components/dashboard/OrderDetails.tsx` (سطر ~936)
- ابحث عن:
```tsx
            const newChat = await fetchChat(String(order.id), String(vendorId));
```
  استبدله بـ:
```tsx
            const orderPartId = offer.orderPartId || offer.order_part_id || null;
            const newChat = await fetchChat(String(order.id), String(vendorId), orderPartId ? String(orderPartId) : null);
```

### تحقق 7
- type-check الفرونت → 245 أو أقل. الباك إند → 0.
- طلب متعدد القطع، نفس التاجر قدّم على قطعة 1 و 2: افتح شات قطعة 1 ← ابعت رسالة ← ارجع ← افتح شات قطعة 2 ← **محادثة جديدة فاضية** وعنوانها اسم القطعة 2، وقائمة المحادثات فيها الاتنين بنفس رقم الطلب.
- افتح شات قطعة 1 تاني ← نفس المحادثة القديمة برسائلها.
- تذكرة دعم فني جديدة ← لسه شغالة.
- (أمان) طلب `POST /chats/init` بـ `orderId` لطلب عميل تاني ← لازم يرجع **403**.

---

## المرحلة 8 — الرفع على GitHub (main مباشرة)

### خطوة 8.1 — تحقق نهائي
```powershell
cd "F:\Desktop1\Marketplace Admin System\Frontend"; npm run build
cd "F:\Desktop1\Marketplace Admin System\backend"; npm run build
```
الاتنين لازم ينجحوا.

### خطوة 8.2 — تأكد إن مفيش أسرار ولا ملفات مؤقتة
```powershell
cd "F:\Desktop1\Marketplace Admin System"; git status --short | Select-String -Pattern "\.env|_tmp-"
```
المتوقع: **لا شيء**.

### خطوة 8.3 — Commit لكل مرحلة (إضافة بالاسم فقط)
```powershell
cd "F:\Desktop1\Marketplace Admin System"
git add Frontend/data/locales/customer.ts Frontend/components/dashboard/DashboardHome.tsx Frontend/components/dashboard/PartOffersDrawer.tsx
git -c user.name="Mohamed Essam" -c user.email="mohamed@etashleh.com" commit -q -m "fix(customer): UAE supplier copy and collapsible offer filters"

git add Frontend/components/dashboard/wallet/WalletView.tsx Frontend/components/dashboard/merchant/MerchantWallet.tsx Frontend/components/dashboard/admin/AdminBilling.tsx Frontend/stores/useMerchantWalletStore.ts Frontend/stores/useAdminStore.ts
git -c user.name="Mohamed Essam" -c user.email="mohamed@etashleh.com" commit -q -m "fix(wallet): stop stat card remount flicker and silent realtime refresh"

git add Frontend/utils/dashboardViews.ts Frontend/utils/violationNavigation.ts Frontend/components/dashboard/notifications/NotificationDrawer.tsx Frontend/components/dashboard/merchant/MerchantNotifications.tsx Frontend/components/dashboard/preferences/NotificationCenterTab.tsx Frontend/components/dashboard/resolution/VerdictPopUp.tsx backend/src/payments/withdrawal-workflow.service.ts backend/src/payments/payments.service.ts backend/src/scheduler/withdrawal-reminder.service.ts backend/src/reviews/reviews.service.ts backend/src/merchant-performance/merchant-performance.service.ts
git -c user.name="Mohamed Essam" -c user.email="mohamed@etashleh.com" commit -q -m "fix(notifications): role-safe deep links and chat notification black screen"

git add Frontend/hooks/useVisualViewportHeight.ts Frontend/index.html Frontend/components/dashboard/DashboardLayout.tsx Frontend/stores/useOrderChatStore.ts Frontend/components/dashboard/chat/ChatWindow.tsx
git -c user.name="Mohamed Essam" -c user.email="mohamed@etashleh.com" commit -q -m "fix(chat): stable mobile chat layout, scoped auto-scroll, throttled typing"

git add backend/src/payments/payout-account.util.ts backend/src/users/users.service.ts backend/src/stores/stores.service.ts Frontend/types/payout-account.ts Frontend/stores/useCustomerStore.ts Frontend/components/dashboard/admin/AdminPayoutMethodsCard.tsx Frontend/components/dashboard/admin/AdminCustomerProfile.tsx Frontend/components/dashboard/admin/AdminStoreProfile.tsx
git -c user.name="Mohamed Essam" -c user.email="mohamed@etashleh.com" commit -q -m "feat(admin): payout methods card; security: strip secrets and session tokens"

git add supabase/migrations/20261002_order_chat_per_part.sql backend/prisma/schema.prisma backend/src/chat/dto/init-chat.dto.ts backend/src/chat/chat.controller.ts backend/src/chat/chat.service.ts backend/src/generated
git -c user.name="Mohamed Essam" -c user.email="mohamed@etashleh.com" commit -q -m "feat(chat): per-part order chats with ownership and offer checks"
```
ملاحظات:
- `useOrderChatStore.ts` و `DashboardLayout.tsx` بيتعدّلوا في أكتر من مرحلة — لو اتضافوا في commit سابق، الـ `git add` التاني هيضيف الباقي بشكل طبيعي.
- `backend/src/generated` بيتضاف هنا **استثناءً** لأنه ملف متتبَّع في git ولازم يطابق `schema.prisma` بعد `prisma generate` (مش تعديل يدوي).

### خطوة 8.4 — اسأل صاحب المشروع: "هل SQL المرحلة 7 اتنفّذ؟" — لو أيوه فقط، اعمل Push
```powershell
cd "F:\Desktop1\Marketplace Admin System"; git push origin main
```

---

## ملخص الملفات (للمراجعة)

| المرحلة | ملفات بتتعدّل | ملفات جديدة |
|---|---|---|
| 1 | `customer.ts`, `DashboardHome.tsx` | — |
| 2 | `PartOffersDrawer.tsx` | — |
| 3 | `WalletView.tsx`, `MerchantWallet.tsx`, `AdminBilling.tsx`, `useMerchantWalletStore.ts`, `useAdminStore.ts` | — |
| 4 | `violationNavigation.ts`, `NotificationDrawer.tsx`, `MerchantNotifications.tsx`, `NotificationCenterTab.tsx`, `VerdictPopUp.tsx`, `DashboardLayout.tsx`, 5 ملفات باك إند (link فقط) | `dashboardViews.ts` |
| 5 | `index.html`, `DashboardLayout.tsx`, `useOrderChatStore.ts`, `ChatWindow.tsx` | `useVisualViewportHeight.ts` |
| 6 | `payout-account.util.ts`, `users.service.ts`, `stores.service.ts`, `payout-account.ts`, `useCustomerStore.ts`, `AdminCustomerProfile.tsx`, `AdminStoreProfile.tsx` | `AdminPayoutMethodsCard.tsx` |
| 7 | `schema.prisma`, `chat.controller.ts`, `chat.service.ts`, `useOrderChatStore.ts`, `OrderDetails.tsx` | SQL migration, `init-chat.dto.ts` |

## اقتراحات لجولة قادمة (مش داخلة في التنفيذ ده)
1. الوصف في `Frontend/index.html` (meta description + og + twitter) بيقول "منصة سعودية ... Saudi Arabia" بينما المنصة إماراتية (AED) — يأثر على SEO ومشاركة الروابط.
2. صفحة الهبوط `guest-landing.ts` سطر 161 بتقول "global suppliers (Japan, Korea, USA, Germany)".
3. `legal-privacy.ts` بيذكر "المملكة العربية السعودية" — محتاج مراجعة قانونية قبل أي تعديل.
4. اشتراك Realtime على `escrow_transactions` في محفظة التاجر **بدون فلتر** (الجدول مفيهوش `store_id`) — بعد التجميع (debounce) أصبح أخف، لكن الأفضل لاحقًا فلترته من جهة الباك إند.
5. نفس نمط "مكوّن داخل مكوّن" في `InvoiceModal`, `AdminAuditLogs`, `MerchantProfile`, `MerchantOrders`.
6. شاشة الأدمن `chats` (`AdminChatOversight`) مش بتستقبل `viewId` — إشعار شات للأدمن بيفتح القائمة مش المحادثة نفسها.
