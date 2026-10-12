# خطة نظام المطابقة الميدانية — Marketplace Admin (2026)

> **للتنفيذ:** استخدم Gemini Flash **مرحلة واحدة في كل مرة**. لا تنتقل للمرحلة التالية إلا بعد اختبار المرحلة الحالية.

---

## 1. المشكلة الحالية (Gap Analysis)

### ما هو موجود ويعمل
| المكوّن | الحالة |
|---------|--------|
| المتجر يرفع التوثيق (`POST /orders/:id/verification`) | ✅ |
| حالة الطلب `VERIFICATION` + إشعار الأدمن | ✅ |
| مراجعة الأدمن للوثائق + توقيع (`PATCH .../verification/review`) | ✅ |
| فترة تصحيح 48 ساعة + إعادة إرسال + إلغاء بعد رفضين | ✅ |
| جداول `verification_tasks`, `verification_links`, `verification_activity_logs` | ✅ (SQL يدوي) |
| NestJS `VerificationTasksModule` (إسناد، رابط، بدء، صور، إنهاء) | ✅ جزئياً |
| واجهات `VerificationForm`, `VerificationReviewPanel`, `VerificationTask*` | ✅ جزئياً |

### ما هو ناقص أو غير موصول (يُصلح في هذا المشروع)
| # | الفجوة | الأولوية |
|---|--------|----------|
| 1 | مسارات `App.tsx` لـ `verification-tasks` غير مربوطة | P0 |
| 2 | `VERIFICATION_OFFICER` لا يدخل من `AdminLogin` | P0 |
| 3 | `admin_token` بدل `access_token` في مهام المطابقة | P0 |
| 4 | لا صفحة `/verify/:token` | P0 |
| 5 | الرابط يتطلب JWT قبل فتحه (خطأ في التصميم) | P0 |
| 6 | لا OTP مرتبط بالرابط (`otp_verified_at`) | P1 |
| 7 | قرار الموظف لا يغيّر حالة الطلب (NON_MATCHING → تصحيح) | P0 |
| 8 | لا PDF تقرير (`report_url`) | P1 |
| 9 | لا إسناد تلقائي لموظف عند رفع التوثيق | P1 |
| 10 | مراجعة الأدمن لا تعرض قرار الموظف الميداني | P1 |
| 11 | إشعارات غير مكتملة بين موظف/تاجر/أدمن | P2 |
| 12 | Realtime على `verification_tasks` | P2 |

### هل نحذف نموذج التوثيق الحالي؟
**لا.** يبقى `VerificationForm` (توثيق المتجر + توقيع المندوب).  
**نضيف** طبقة مهام ميدانية فوقه — لا استبدال.

### هل نضيف Tab جديد؟
**نعم:** تبويب **«مهام المطابقة الميدانية»** في لوحة الأدمن (موجود في القائمة، يحتاج ربط مسار).  
داخل **تفاصيل الطلب:** بطاقة `VerificationTaskManager` + لوحة المراجعة الحالية.

---

## 2. الـ Workflow المستهدف (مقارنة بالحالي)

```
[متجر] PREPARED → رفع توثيق → VERIFICATION (العميل: قيد التوثيق)
                    ↓
         [نظام] إنشاء VerificationTask + إشعار أدمن + إسناد موظف (تلقائي/يدوي)
                    ↓
         [أدمن] إنشاء رابط/QR مؤقت (مدة يحددها الأدمن)
                    ↓
         [موظف] /verify/:token → تسجيل + OTP → فتح المهمة (صلاحيات محدودة)
                    ↓
         [موظف] بدء المطابقة → IN_PROGRESS + GPS + جهاز
                    ↓
         [موظف] فحص + صور إلزامية → مطابق | غير مطابق
                    ↓
    مطابق: task=AWAITING_ADMIN_APPROVAL، order يبقى VERIFICATION
    غير مطابق: task=AWAITING_ADMIN_APPROVAL + order→CORRECTION_PERIOD (48h)
                    ↓
         [أدمن] مراجعة تقرير + وثائق → اعتماد + بوليصة → VERIFICATION_SUCCESS → شحن
```

**عند التصحيح:** دورة `cycle_number` جديدة، سجل سابق محفوظ، رابط جديد من الأدمن.

---

## 3. مراحل التنفيذ (Phases) — لـ Gemini

### Phase 0 — تشغيل SQL يدوياً (أنت، ليس Gemini)
```sql
-- شغّل الملف كاملاً في Supabase SQL Editor:
migration_verification_system.sql
```
**اختبار:** `SELECT * FROM verification_tasks LIMIT 1;`

---

### Phase 1 — ربط الواجهة الأساسية (Frontend فقط)
**الملفات:**
- `Frontend/App.tsx` — أضف:
  - `verification-tasks` → `AdminHome subPath`
  - `verification-task-details` → `AdminHome subPath + viewId`
- `Frontend/utils/auth.ts` — `VERIFICATION_OFFICER` → `admin`
- `Frontend/components/auth/AdminLogin.tsx` — السماح بالدور
- `Frontend/stores/useAdminStore.ts` — `AdminRole` يشمل `VERIFICATION_OFFICER`
- `Frontend/components/dashboard/admin/Verification*.tsx` — استخدم `access_token` أو `services/api/verificationTasks.ts`

**اختبار:**
1. سجّل دخول موظف مطابقة
2. افتح `/dashboard/verification-tasks`
3. قائمة المهام تظهر

**لا تفعل:** تغيير Backend، حذف VerificationForm.

---

### Phase 2 — صفحة الرابط المؤقت `/verify/:token`
**الملفات:**
- `Frontend/utils/useNavigationHistory.ts` — `parseUrlToState` لـ `/verify/:token`
- `Frontend/components/verify/VerifyLinkPage.tsx` (جديد)
- `Frontend/App.tsx` — عرض الصفحة عند `view === 'verify-link'`

**السلوك:**
1. `GET /verification-tasks/public/link/:token` (بدون JWT)
2. إن لم يكن مسجّل → `admin-login` مع `returnUrl`
3. بعد OTP → `POST /verification-tasks/link/:token/activate`
4. توجيه → `verification-task-details/:taskId`

**اختبار:** افتح رابط من QR، سجّل، وصل للمهمة.

---

### Phase 3 — Backend: رابط عام + OTP + ربط الطلب
**الملفات:**
- `verification-tasks.controller.ts` — endpoints عامة + activate
- `verification-tasks.service.ts`:
  - `validatePublicLink` — لا يستهلك الرابط
  - `activateLink` — بعد JWT + OTP
  - `completeVerification` — NON_MATCHING → `OrderStatus.CORRECTION_PERIOD`
  - `submitVerification` (orders.service) — إسناد أول موظف متاح
  - `generateReport` — HTML/PDF → `report_url`

**اختبار Postman:**
- public link 200
- complete NON_MATCHING → order `CORRECTION_PERIOD`
- complete MATCHING → order يبقى `VERIFICATION`

---

### Phase 4 — لوحة الأدمن: إسناد + مدة الرابط
**الملفات:**
- `VerificationTaskManager.tsx` — dropdown موظفين، مدة ساعات، زر إنشاء مهمة
- `AdminOrderDetails.tsx` — عرض قرار الموظف + تقرير PDF

**اختبار:** أدمن يعيّن موظف، يولّد رابط 12h، الموظف ينهي المهمة.

---

### Phase 5 — مراجعة الأدمن الموحّدة
**الملفات:**
- `VerificationReviewPanel.tsx` — قسم «تقرير المطابقة الميدانية»
- `adminReviewVerification` — يتطلب `task.status === AWAITING_ADMIN_APPROVAL` عند تفعيل الميزة

**اختبار:** لا يصدر بوليصة إلا بعد اعتماد الوثائق + مهمة ميدانية (إن وُجدت).

---

### Phase 6 — إشعارات + Realtime
**الملفات:**
- `useNotificationStore.ts` — أنواع `VERIFICATION_*`
- Supabase channel على `verification_tasks`
- كل انتقال حالة في `verification-tasks.service.ts` → `notifications.create`

**الأحداث الإلزامية:**
| الحدث | مستلمون |
|-------|---------|
| رفع توثيق | أدمن |
| إسناد مهمة | موظف |
| إنشاء رابط | موظف |
| بدء مطابقة | أدمن |
| مطابق/غير مطابق | أدمن + تاجر |
| اعتماد أدمن | تاجر + عميل |
| إلغاء + استرداد | عميل + تاجر |

---

### Phase 7 — أمان وصلاحيات
- `PermissionGuard` — موظف: `verification-tasks` فقط (view + execute)
- منع `financials`, `users`, `access-control` لـ `VERIFICATION_OFFICER`
- Rate limit على `/public/link/:token`
- تعطيل الروابط عند `ADMIN_APPROVED` / `CANCELLED` / إغلاق المهمة

---

### Phase 8 — اختبار E2E يدوي
Checklist في نهاية الملف (قسم 6).

---

## 4. صلاحيات موظف المطابقة (مرجع)

| مسموح | ممنوع |
|-------|-------|
| مهامه فقط | طلبات أخرى |
| بدء/صور/مطابق/غير مطابق | بوليصة، مالية |
| ملاحظات | تعديل صور بعد الإرسال |

**الأدمن فقط:** تعديل/حذف صور، إعادة فتح مهمة، استرداد.

---

## 5. ملفات SQL إضافية (إن لزم)

```sql
-- بعد Phase 3 إن فشل enum:
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'VERIFICATION_OFFICER';
```

---

## 6. Checklist اختبار نهائي

- [ ] متجر يرفع توثيق → VERIFICATION
- [ ] أدمن يرى مهمة + يولّد QR
- [ ] موظف يفتح الرابط + OTP + يبدأ + GPS
- [ ] صورة قطعة إلزامية عند الإنهاء
- [ ] غير مطابق → CORRECTION_PERIOD + إشعار تاجر
- [ ] تاجر يصحح ويعيد إرسال → دورة 2
- [ ] رفض ثانٍ → إلغاء + إشعار عميل استرداد
- [ ] مطابق → أدمن يعتمد → بوليصة → شحن

---

## 7. ترتيب التنفيذ الموصى به لـ Gemini Flash

```
Phase 0 (يدوي SQL) → Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8
```

**قاعدة ذهبية:** ملف واحد أو مجلد واحد لكل prompt. انسخ قسم «الملفات» و«الاختبار» فقط.
