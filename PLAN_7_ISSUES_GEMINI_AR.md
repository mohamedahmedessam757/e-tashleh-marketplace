# خطة إصلاح المشاكل السبعة — مخصصة للتنفيذ بواسطة Gemini 3 Flash

> **اقرأ القسم 0 كاملاً قبل أي تعديل.** كل خطوة صغيرة ومحددة. لا تنفّذ أي شيء غير مكتوب هنا.
> لو وجدت أن الكود الفعلي مختلف عن المكتوب (رقم سطر أو اسم متغير)، **توقف واكتب ما وجدته** ولا تخمّن.

---

## 0) قواعد ذهبية (إلزامية في كل المراحل)

1. **ممنوع** `git add .` و `git add -A` و `git commit -a`. نضيف الملفات بالاسم فقط (القائمة في المرحلة 11).
2. **ممنوع** فتح أو طباعة أو تعديل أو رفع أي ملف `.env` أو أي ملف أسرار (`*.pem`، `*key*`، `credentials*`).
3. **ممنوع** تعديل أي ملف داخل `backend/src/generated/` يدوياً. هذه الملفات تتولّد فقط بالأمر `npx prisma generate`.
4. **ممنوع** حذف أو إعادة تسمية أي ملف موجود، وممنوع تعديل أي ملف غير مذكور في هذه الخطة.
5. بعد كل تعديل بأداة الاستبدال: **أعد قراءة الملف** وتأكد أن التعديل موجود فعلاً (بالبحث عن نص فريد من الكود الجديد).
6. بعد كل مرحلة Backend شغّل:
   `cd "F:\Desktop1\Marketplace Admin System\backend"; npx tsc --noEmit -p tsconfig.build.json`
   ويجب أن تكون النتيجة **0 أخطاء**. لو ظهر خطأ أصلحه قبل الانتقال.
7. بعد كل مرحلة Frontend شغّل:
   `cd "F:\Desktop1\Marketplace Admin System\Frontend"; npm run build`
   ويجب أن ينجح.
8. أي نص يراه المستخدم يُكتب بالعربي والإنجليزي بنفس أسلوب الملف (`isAr ? 'عربي' : 'English'`).
9. نفس الألوان والكلاسات الموجودة: ذهبي `gold-500`، كهرماني `amber`، برتقالي `orange`، أحمر `rose`/`red`، زجاجي `bg-white/5 border-white/10`. لا ألوان جديدة.
10. أي سكربت مؤقت يُنشأ في `backend/scripts/` باسم يبدأ بـ `_tmp-` **ويُحذف بعد الاستخدام**.

---

## 1) ملخص المشاكل وأسبابها الجذرية (تم التحقق منها في الكود وبيانات الطلبين الحقيقية — قراءة فقط)

| # | المشكلة | السبب الجذري المؤكد |
|---|---|---|
| 1 | قطعة «صدام» في ORD-2609-00002 انتهت مهلة تأخير تجهيزها ولم يحدث شيء، والعداد اختفى وزر «تأكيد تجهيز القطعة» ما زال ظاهراً | مهلات التجهيز والتأخير **على مستوى الطلب فقط**. الـ cron `handlePreparationDelays` يقرأ الطلبات `PREPARATION` فقط، و`handleCriticalPreparationFailures` يقرأ `DELAYED_PREPARATION` فقط. الطلب أصبح `PARTIALLY_SHIPPED` لأن قطعاً أخرى شُحنت، فلم تعد قطعة الصدام تُعالج إطلاقاً. البيانات الحية: العرض `739d9e98` حالته `IN_PREPARATION` ومهلة التأخير على الطلب `2026-10-03T14:34Z` انتهت. الواجهة تعرض العداد فقط إذا كانت حالة الطلب `PREPARATION/DELAYED_PREPARATION` (`PartPreparationAlert.tsx` سطر 16–26). الزر يعتمد على `fulfillmentStatus === IN_PREPARATION` فقط، والسيرفر لا يتحقق من المهلة. |
| 2 | كل قطعة في الطلب المجمّع تحتاج عداداً خاصاً بها لكل مرحلة | لا توجد أعمدة مواعيد على مستوى العرض (offer). العداد الوحيد هو `activeSla` على مستوى الطلب. |
| 3 | تبويب «البوليصة» لا يظهر للتاجر | `MarketplaceOfferDetails.tsx` سطر 1455 وسطر 1477: قائمة 12 حالة ثابتة لا تحتوي `PARTIALLY_SHIPPED` ولا `PARTIALLY_DELIVERED` ولا حالات التصحيح والتأخير. |
| 4 | عداد مهلة التصحيح لقطعة «مكينة» لا يظهر | البيانات الحية: العرض `2d948f9f` حالته `VERIFICATION`، ومستنده `REJECTED` بمهلة `2026-10-04T14:28Z`، والطلب `PARTIALLY_SHIPPED`. الدالة `merchantOfferAdminRejected` في `Frontend/utils/offerFulfillmentHelpers.ts` سطر 407 ترجع `false` لأن `PARTIALLY_SHIPPED` موجودة في `POST_VERIFICATION_SUCCESS_STATUSES`، فيختفي العداد وزر التصحيح عند الثلاثة. في السيرفر: مسار الانتهاء يعمل، لكن فيه ثغرتان: (أ) لو التاجر أرسل تصحيحاً قبل المهلة ولم يراجعه الأدمن، تُلغى القطعة رغم ذلك. (ب) `take: 50` بدون ترتيب، فتتراكم مستندات قديمة وتُتخطى مستندات حقيقية. |
| 5 | الحكم بخطأ شركة الشحن: إضافة سعر القطعة الأصلي على التزامات الشركة | `adjudication-financial.util.ts` سطر 157–167: الالتزام = شحن ذهاب وعودة + رسوم (اختياري) فقط. البيانات الحية: الالتزام 15.30 = 10 شحن + 5.30 رسوم، والاسترداد 106 غير محسوب على الشركة. |
| 6 | قطعتان استُرجعتا بخطأ التاجر، وتظهر واحدة فقط في دفع الرسوم والشحن | السيرفر سليم (كل قضية لها سجل). الخطأ في الواجهة: `MarketplaceOfferDetails.tsx` سطر 339–366 يستخدم `cases.find(...)` (أول قضية فقط)، وسطر 1414–1434 يخفي باقي البطاقات بشرط `!activeSettlementCase`. البيانات الحية لـ ORD-2609-00001: إرجاع `cd68cf11` (دبل) + نزاع `9784a71f` (دفرنس). |
| 7 | الأدمن لا يرى أن قطعة معينة عليها نزاع أو إرجاع | `AdminOrderDetails.tsx` لا يعرض أي شارة قضية لكل قطعة. ملخص `fulfillment-summary` يحتوي `hasOpenCase` لكنه لا يُعرض، ويستبعد القطع المسترجعة (المدفوعة فقط). |

**قرارات صاحب المشروع (نهائية):**
- مواعيد كل قطعة تُحفظ في **أعمدة جديدة على جدول `offers`**.
- خيار «سعر القطعة على شركة الشحن» **مفعّل تلقائياً فقط عند اختيار شركة الشحن كمذنب**، والأدمن يقدر يقفله.
- مبلغ سعر القطعة عند سداده من شركة الشحن **يذهب للمنصة** (لأنها ردّت المبلغ للعميل) ويُسجَّل **كمعاملة مستقلة جديدة**.
- بعد انتهاء مهلة التأخير، التاجر **ممنوع** من تأكيد التجهيز (واجهة + سيرفر) ويظهر «جارٍ الإلغاء».

---

## المرحلة 0 — تجهيز وأمان (بدون أي تعديل)

1. شغّل `cd "F:\Desktop1\Marketplace Admin System"; git status --short | Select-String -NotMatch "^\?\?"` واحفظ الناتج. هذه هي الملفات المعدّلة قبل البدء. المتوقع اثنان فقط: `backend/src/generated/prisma/models/OrderChat.ts` و `OrderPart.ts`.
2. شغّل `git rev-parse HEAD` واحفظ رقم الـ commit (للرجوع عند الحاجة).
3. لا تكمل إذا ظهرت ملفات معدّلة أخرى غير المتوقعة. اسأل صاحب المشروع.

---

## المرحلة 1 — قاعدة البيانات (Migration آمن: إضافة أعمدة فقط)

### 1.1 إنشاء ملف الـ migration
أنشئ الملف `backend/prisma/migrations/20261003_offer_sla_and_carrier_part_price.sql` بهذا المحتوى حرفياً:

```sql
-- Per-part (offer) preparation SLA + carrier part-price liability. Additive only.
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS preparation_deadline_at timestamptz;
ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS delayed_prep_deadline_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_offers_inprep_prep_deadline
  ON public.offers (preparation_deadline_at)
  WHERE fulfillment_status = 'IN_PREPARATION';
CREATE INDEX IF NOT EXISTS idx_offers_inprep_delayed_deadline
  ON public.offers (delayed_prep_deadline_at)
  WHERE fulfillment_status = 'IN_PREPARATION';

ALTER TABLE public.shipping_company_obligations
  ADD COLUMN IF NOT EXISTS part_price_amount numeric(14,2) NOT NULL DEFAULT 0;

-- Backfill in-preparation offers from their order-level deadlines.
UPDATE public.offers f
   SET preparation_deadline_at = o.preparation_deadline_at
  FROM public.orders o
 WHERE f.order_id = o.id
   AND lower(f.status) = 'accepted'
   AND f.fulfillment_status = 'IN_PREPARATION'
   AND f.preparation_deadline_at IS NULL
   AND o.preparation_deadline_at IS NOT NULL;

UPDATE public.offers f
   SET delayed_prep_deadline_at = o.delayed_prep_deadline_at
  FROM public.orders o
 WHERE f.order_id = o.id
   AND lower(f.status) = 'accepted'
   AND f.fulfillment_status = 'IN_PREPARATION'
   AND f.delayed_prep_deadline_at IS NULL
   AND o.delayed_prep_deadline_at IS NOT NULL;
```

### 1.2 فحص قبل التطبيق (قراءة فقط) — مهم جداً
بعد التطبيق والنشر، أي قطعة `IN_PREPARATION` مهلة تأخيرها منتهية **ستُلغى ويُرد مبلغها خلال دقيقة**. لذلك قبل التطبيق أنشئ `backend/scripts/_tmp-precheck.cjs` (اتصال pg بنفس طريقة السكربتات السابقة: احذف `sslmode` من الرابط واستخدم `ssl: { rejectUnauthorized: false }`) ونفّذ الاستعلام:

```sql
SELECT o.order_number, p.name AS part, o.status::text AS order_status,
       o.preparation_deadline_at, o.delayed_prep_deadline_at
  FROM offers f
  JOIN orders o ON o.id = f.order_id
  LEFT JOIN order_parts p ON p.id = f.order_part_id
 WHERE lower(f.status) = 'accepted'
   AND f.fulfillment_status = 'IN_PREPARATION'
   AND lower(coalesce(o.request_type,'')) = 'multiple'
   AND o.status NOT IN ('PREPARATION','DELAYED_PREPARATION','CANCELLED','CLOSED','REFUNDED','COMPLETED','RESOLVED')
 ORDER BY o.order_number;
```

**اعرض النتيجة على صاحب المشروع وانتظر موافقته.** المتوقع على الأقل: ORD-2609-00002 / صدام. احذف السكربت بعدها.

### 1.3 تطبيق الـ migration
`cd "F:\Desktop1\Marketplace Admin System\backend"; node scripts/apply-sql-migration.mjs prisma/migrations/20261003_offer_sla_and_carrier_part_price.sql`

### 1.4 تجميد قطعة الصدام فوراً (حتى لا تُلغى قبل الاختبار)
أنشئ `backend/scripts/_tmp-reset-bumper.cjs`. يأخذ عدد الدقائق من `process.argv[2]` (الافتراضي 10)، وينفّذ داخل transaction:

```sql
UPDATE offers f
   SET delayed_prep_deadline_at = now() + ($1 || ' minutes')::interval,
       preparation_deadline_at  = coalesce(f.preparation_deadline_at, o.preparation_deadline_at)
  FROM orders o, order_parts p
 WHERE f.order_id = o.id
   AND p.id = f.order_part_id
   AND o.order_number = 'ORD-2609-00002'
   AND trim(p.name) = 'صدام'
   AND lower(f.status) = 'accepted'
   AND f.fulfillment_status = 'IN_PREPARATION'
RETURNING f.id, f.delayed_prep_deadline_at;
```

- يجب أن يرجع **صفاً واحداً بالضبط**. لو رجع 0 أو أكثر من 1: نفّذ `ROLLBACK` واطبع رسالة خطأ.
- شغّله الآن بقيمة **120** دقيقة (تجميد مؤقت): `node "F:\Desktop1\Marketplace Admin System\backend\scripts\_tmp-reset-bumper.cjs" 120`
- **لا تحذف هذا السكربت الآن**. سيُستخدم مرة ثانية في المرحلة 10.

### 1.5 تعديل `backend/prisma/schema.prisma`
- في `model Offer` بعد السطر `fulfillmentStatus OfferFulfillmentStatus @default(AWAITING_PAYMENT) @map("fulfillment_status")` أضف:
```prisma
  preparationDeadlineAt        DateTime? @map("preparation_deadline_at") @db.Timestamptz
  delayedPreparationDeadlineAt DateTime? @map("delayed_prep_deadline_at") @db.Timestamptz
```
- في `model ShippingCompanyObligation` بعد سطر `refundAmount ...` أضف:
```prisma
  partPriceAmount Decimal  @default(0) @map("part_price_amount") @db.Decimal(14, 2)
```

### 1.6 توليد الـ client
`cd "F:\Desktop1\Marketplace Admin System\backend"; npx prisma generate` ثم `npx tsc --noEmit -p tsconfig.build.json` (0 أخطاء).

---

## المرحلة 2 — Backend: مهلات التجهيز لكل قطعة (المشكلة 1 + أساس المشكلة 2)

### 2.1 منع تأكيد التجهيز بعد انتهاء المهلة — `backend/src/orders/offer-fulfillment.service.ts`
- في الدالة `markOfferPrepared` (حوالي سطر 587) **تحقق أولاً** أن `assertMerchantOffer` يرجع كل الحقول. لو يستخدم `select`، أضف `delayedPreparationDeadlineAt: true`.
- بعد كتلة `if (offer.fulfillmentStatus !== IN_PREPARATION && ... !== PREPARED) { throw ... }` مباشرة وقبل `// Conditional claim`، أضف:
```ts
        const delayedDeadline = (offer as { delayedPreparationDeadlineAt?: Date | null })
            .delayedPreparationDeadlineAt;
        if (
            offer.fulfillmentStatus === OfferFulfillmentStatus.IN_PREPARATION &&
            delayedDeadline &&
            delayedDeadline.getTime() <= Date.now()
        ) {
            throw new BadRequestException(
                'انتهت مهلة التجهيز الإضافية لهذه القطعة وجارٍ إلغاؤها تلقائياً. / The extra preparation grace for this part has ended; it is being cancelled automatically.',
            );
        }
```

### 2.2 نسخ مهلة التأخير إلى القطع عند دخول الطلب في التأخير — `backend/src/orders/orders.service.ts`
في `enforceExpiredSla`، فرع PREPARATION (حوالي سطر 1826)، **بعد** تعريف `const lateOffers = order.offers.filter(...)` مباشرة و**قبل** `const storesToWarn`، أضف:
```ts
            if (isMultiPrep && lateOffers.length) {
                await this.prisma.offer.updateMany({
                    where: {
                        id: { in: lateOffers.map((o: any) => o.id as string) },
                        delayedPreparationDeadlineAt: null,
                    },
                    data: { delayedPreparationDeadlineAt: delayedDeadline },
                });
            }
```

### 2.3 استخراج منطق «إلغاء القطع المتأخرة» إلى دالة عامة — نفس الملف
**الهدف:** نفس الإلغاء والاسترداد والمخالفة والإشعارات تُستخدم من المسار القديم ومن الـ cron الجديد، بدون تكرار كود.

1. أضف دالة عامة جديدة داخل `OrdersService` (ضعها مباشرة قبل `async refundCancelledCorrectionOffers(`):
```ts
    /**
     * Multi-part: cancel parts whose delayed-preparation grace expired, refund (or defer),
     * record LATE_PREPARATION_AUTO_CANCEL and notify merchant + customer.
     */
    async cancelLateOffersAfterDelayedPrep(
        orderId: string,
        offerIds: string[],
        opts?: { skipRefund?: boolean },
    ): Promise<{ cancelledOfferIds: string[]; pendingRefundOfferIds: string[]; nextStatus: OrderStatus | null }> {
        const order: any = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: { offers: true, parts: { select: { id: true, name: true } } },
        });
        if (!order) return { cancelledOfferIds: [], pendingRefundOfferIds: [], nextStatus: null };
        const cancelReason =
            'System: Exceeded extra grace period for preparation. Order abandoned by merchant.';
        // ⬇️ ضع هنا الكود المنقول (الخطوة 2)
    }
```
2. **انقل** (قص ثم لصق) من فرع `DELAYED_PREPARATION` الموجود الكود الذي يبدأ من السطر:
   `const { cancelledOfferIds, nextStatus } =` (حوالي 1914)
   وينتهي عند `.catch(() => undefined);` الذي يسبق مباشرة `if (nextStatus === OrderStatus.CANCELLED) {` (حوالي 2020).
   الصقه داخل الدالة الجديدة مكان التعليق، مع هذه التعديلات **فقط**:
   - استبدل `lateOfferIds` بـ `offerIds`.
   - كتلة `if (!cancelledOfferIds.length) { ... return {...} }` استبدلها بـ:
     `if (!cancelledOfferIds.length) return { cancelledOfferIds: [], pendingRefundOfferIds: [], nextStatus };`
   - في آخر الدالة أضف: `return { cancelledOfferIds, pendingRefundOfferIds, nextStatus };`
3. في مكان الكود المقصوص داخل `enforceExpiredSla` ضع:
```ts
                const { cancelledOfferIds, pendingRefundOfferIds, nextStatus } =
                    await this.cancelLateOffersAfterDelayedPrep(orderId, lateOfferIds, {
                        skipRefund: opts?.skipRefund,
                    });

                // Concurrent enforce may win the cancel race — never notify/refund with empty ids.
                if (!cancelledOfferIds.length) {
                    const refreshed = await this.prisma.order.findUnique({ where: { id: orderId } });
                    return {
                        changed: true,
                        order: refreshed ?? order,
                        reason: 'delayed_prep_already_cancelled',
                    };
                }
```
4. **تحقق:** الكود بعد ذلك (`if (nextStatus === OrderStatus.CANCELLED) {...}` و `return {... pendingRefundOfferIds}`) يجب أن يبقى كما هو ويعمل بالمتغيرات الجديدة. شغّل `tsc` ويجب أن تكون النتيجة 0 أخطاء.
5. **تحقق نصي:** ابحث في الملف عن `LATE_PREPARATION_AUTO_CANCEL`. يجب أن يظهر في الدالة الجديدة، وفي مسار assembly القديم (حوالي سطر 1787) كما هو.

### 2.4 Cron جديد لكل قطعة — `backend/src/scheduler/order-cleanup.service.ts`
1. في `handleCron` بعد السطر `await this.handleCriticalPreparationFailures(pending);` أضف:
```ts
                await this.handleOfferPreparationDeadlines(pending).catch((err) =>
                    this.logger.error('handleOfferPreparationDeadlines failed (continuing cleanup):', err),
                );
```
2. أضف الدالة التالية مباشرة بعد نهاية الدالة `handleCriticalPreparationFailures`. **تأكد أن `OfferFulfillmentStatus` و `OrderStatus` مستوردان** في أعلى الملف (هما مستخدمان أصلاً في الملف):
```ts
    /**
     * Multi-part orders: per-part prep / delayed-prep SLA, including when the order-level
     * status no longer tracks preparation (e.g. PARTIALLY_SHIPPED after sibling parts shipped).
     */
    private async handleOfferPreparationDeadlines(
        pendingRefunds: Array<{
            orderId: string;
            offerIds: string[];
            previousStatus?: string | null;
            reason?: string;
        }>,
    ) {
        const now = new Date();
        const cfg = await this.orderDurationConfig.getConfig();
        const prepMs = this.orderDurationConfig.hoursToMs(cfg.preparationHours);
        const graceMs = this.orderDurationConfig.hoursToMs(cfg.delayedPreparationGraceHours);
        const terminal = [
            OrderStatus.CANCELLED,
            OrderStatus.CLOSED,
            OrderStatus.REFUNDED,
            OrderStatus.COMPLETED,
            OrderStatus.RESOLVED,
        ];
        const inPrepMulti = (excludeStatuses: OrderStatus[]) => ({
            status: { in: ['accepted', 'ACCEPTED'] },
            fulfillmentStatus: OfferFulfillmentStatus.IN_PREPARATION,
            order: {
                requestType: { equals: 'multiple', mode: 'insensitive' as const },
                status: { notIn: excludeStatuses },
            },
        });

        // A) Fill missing per-part prep deadlines (all non-terminal multi orders).
        const missing = await this.prisma.offer.findMany({
            where: { ...inPrepMulti(terminal), preparationDeadlineAt: null },
            select: {
                id: true,
                order: { select: { preparationDeadlineAt: true } },
                payments: {
                    where: { status: 'SUCCESS' },
                    orderBy: { createdAt: 'asc' },
                    take: 1,
                    select: { paidAt: true, createdAt: true },
                },
            },
            take: 200,
        });
        for (const o of missing) {
            const pay = o.payments?.[0];
            const paidAt = pay?.paidAt || pay?.createdAt;
            const deadline =
                o.order?.preparationDeadlineAt ??
                (paidAt ? new Date(new Date(paidAt).getTime() + prepMs) : null);
            if (!deadline) continue;
            await this.prisma.offer.updateMany({
                where: { id: o.id, preparationDeadlineAt: null },
                data: { preparationDeadlineAt: deadline },
            });
        }

        // Order-level flow still owns PREPARATION / DELAYED_PREPARATION orders.
        const gapExclusions = [
            ...terminal,
            OrderStatus.PREPARATION,
            OrderStatus.DELAYED_PREPARATION,
        ];

        // B) Base prep expired → start delayed-prep grace for that part only.
        const toDelay = await this.prisma.offer.findMany({
            where: {
                ...inPrepMulti(gapExclusions),
                preparationDeadlineAt: { lte: now },
                delayedPreparationDeadlineAt: null,
            },
            select: {
                id: true,
                storeId: true,
                orderId: true,
                order: { select: { orderNumber: true } },
            },
            orderBy: { preparationDeadlineAt: 'asc' },
            take: 100,
        });
        for (const o of toDelay) {
            try {
                const claimed = await this.prisma.offer.updateMany({
                    where: {
                        id: o.id,
                        delayedPreparationDeadlineAt: null,
                        fulfillmentStatus: OfferFulfillmentStatus.IN_PREPARATION,
                    },
                    data: { delayedPreparationDeadlineAt: new Date(now.getTime() + graceMs) },
                });
                if (claimed.count === 0 || !o.storeId) continue;
                const store = await this.prisma.store.findUnique({
                    where: { id: o.storeId },
                    select: { id: true, ownerId: true },
                });
                const orderNumber = o.order?.orderNumber || '';
                if (store) {
                    await this.violationsService
                        .autoIssue({
                            code: 'LATE_SHIPPING',
                            targetUserId: store.ownerId,
                            targetStoreId: store.id,
                            targetType: ViolationTargetType.MERCHANT,
                            orderId: o.orderId,
                            reason: `Order #${orderNumber}: part preparation SLA exceeded. Extra grace started before auto-cancel.`,
                            metadata: {
                                orderNumber,
                                phase: 'DELAYED_PREPARATION',
                                graceHours: cfg.delayedPreparationGraceHours,
                                offerId: o.id,
                            },
                            dedupSuffix: `${store.id}:prep48:${o.id}`,
                        })
                        .catch((e) => this.logger.warn(`part prep delay violation failed: ${e?.message || e}`));
                }
                await this.notificationsService
                    .notifyMerchantByStoreId(o.storeId, {
                        titleAr: '⚠ تنبيه: تأخر تجهيز قطعة',
                        titleEn: 'Warning: Late part preparation',
                        messageAr: `تأخر تجهيز قطعة في الطلب #${orderNumber}. تم تسجيل مخالفة، ولديك مهلة إضافية قدرها ${cfg.delayedPreparationGraceHours} ساعة. عند انتهائها ستُلغى القطعة ويُرد مبلغها للعميل مع تطبيق الرسوم على المتجر.`,
                        messageEn: `A part on order #${orderNumber} is late. A violation was recorded and you have ${cfg.delayedPreparationGraceHours} extra hours. After that the part is cancelled, refunded, and merchant fees apply.`,
                        type: 'VIOLATION',
                        link: `/merchant/orders/${o.orderId}`,
                        metadata: {
                            orderId: o.orderId,
                            orderNumber,
                            offerId: o.id,
                            waEvent: 'ORDER_STATUS',
                            status: 'DELAYED_PREPARATION',
                        },
                    })
                    .catch(() => undefined);
            } catch (err: any) {
                this.logger.error(`part delayed-prep start failed for offer ${o.id}: ${err?.message || err}`);
            }
        }

        // C) Delayed-prep grace expired → cancel + refund (deferred) that part only.
        const expired = await this.prisma.offer.findMany({
            where: {
                ...inPrepMulti(gapExclusions),
                delayedPreparationDeadlineAt: { lte: now },
            },
            select: { id: true, orderId: true },
            orderBy: { delayedPreparationDeadlineAt: 'asc' },
            take: 100,
        });
        const byOrder = new Map<string, string[]>();
        for (const o of expired) {
            const list = byOrder.get(o.orderId) || [];
            list.push(o.id);
            byOrder.set(o.orderId, list);
        }
        for (const [orderId, offerIds] of byOrder) {
            try {
                const r = await this.ordersService.cancelLateOffersAfterDelayedPrep(orderId, offerIds, {
                    skipRefund: true,
                });
                if (r.pendingRefundOfferIds.length) {
                    pendingRefunds.push({
                        orderId,
                        offerIds: r.pendingRefundOfferIds,
                        previousStatus: OrderStatus.DELAYED_PREPARATION,
                        reason: 'System: Exceeded extra grace period for preparation. Part abandoned by merchant.',
                    });
                }
            } catch (err: any) {
                this.logger.error(`part delayed-prep cancel failed for ${orderId}: ${err?.message || err}`);
            }
        }
    }
```
3. **تحقق:** `ViolationTargetType` مستورد في الملف؟ لو غير مستورد، استورده من نفس المكان الذي يستورد منه `orders.service.ts`. لا تخمّن المسار، انسخه كما هو.
4. شغّل `tsc` ويجب أن تكون النتيجة 0 أخطاء.

> **لماذا هذا آمن؟** الطلبات في `PREPARATION/DELAYED_PREPARATION` مستثناة من B وC، فيبقى المسار القديم يعالجها كما هو، ولا يحدث تكرار. كل تحديث محمي بشرط (`delayedPreparationDeadlineAt: null` أو `fulfillmentStatus: {not: CANCELLED}` داخل `cancelOffersFulfillment`)، فلو اشتغل مرتين لا يلغي أو يرد مرتين. الاسترداد يتم بعد تحرير قفل الـ cron، بنفس النمط الحالي.

---

## المرحلة 3 — Backend: ثغرات انتهاء مهلة التصحيح (المشكلة 4)

الملف: `backend/src/scheduler/order-cleanup.service.ts`، الدالة `handleExpiredOfferCorrectionDocs` (حوالي سطر 1138).

1. داخل `where` الخاص بـ `verificationDocument.findMany` أضف بعد `offerId: { not: null },`:
```ts
                offer: {
                    is: {
                        fulfillmentStatus: {
                            in: [OfferFulfillmentStatus.VERIFICATION, OfferFulfillmentStatus.PREPARED],
                        },
                    },
                },
```
2. غيّر `select` ليصبح: `select: { id: true, orderId: true, offerId: true, createdAt: true, order: { select: { status: true } } },`
3. بعد `take: 50,` أضف `orderBy: { correctionDeadlineAt: 'asc' },`
4. داخل الحلقة `for (const doc of expiredDocs) {`، بعد السطر `if (!doc.offerId) continue;` مباشرة، أضف:
```ts
            // Merchant already re-submitted a correction (newer doc) — wait for admin review.
            const newerDoc = await this.prisma.verificationDocument.findFirst({
                where: { offerId: doc.offerId, createdAt: { gt: doc.createdAt } },
                select: { id: true },
            });
            if (newerDoc) continue;
```
5. `tsc` يجب أن ينتهي بـ 0 أخطاء.

---

## المرحلة 4 — Frontend: عدادات لكل قطعة (المشاكل 1 و2 و4)

### 4.1 نوع العرض
ابحث في `Frontend/types` عن تعريف الـ Offer (`interface Offer` أو `type Offer`) وأضف:
```ts
    preparationDeadlineAt?: string | null;
    delayedPreparationDeadlineAt?: string | null;
```

### 4.2 إصلاح عداد التصحيح — `Frontend/utils/offerFulfillmentHelpers.ts`
في `merchantOfferAdminRejected` استبدل:
```ts
    if (isPostVerificationSuccessOrderStatus(orderStatus)) {
        return false;
    }
```
بـ:
```ts
    const os = String(orderStatus || '').toUpperCase();
    // PARTIALLY_* only happen on multi-part orders: a sibling shipped, this part is still in correction.
    const partialMulti = os === 'PARTIALLY_SHIPPED' || os === 'PARTIALLY_DELIVERED';
    if (!partialMulti && isPostVerificationSuccessOrderStatus(orderStatus)) {
        return false;
    }
```

### 4.3 منع زر «تأكيد تجهيز القطعة» بعد انتهاء المهلة — نفس الملف
1. استبدل الدالة `merchantCanMarkPrepared` بالكامل بـ:
```ts
export function merchantCanMarkPrepared(
    fulfillmentStatus?: string,
    orderStatus?: string | null,
    offer?: { delayedPreparationDeadlineAt?: string | Date | null } | null,
    nowMs: number = Date.now(),
): boolean {
    if (isMerchantFulfillmentLocked(orderStatus)) return false;
    // Hard gate: payment must have moved the offer into IN_PREPARATION first.
    // Never allow Prepare while still AWAITING_PAYMENT (or missing status).
    if (String(fulfillmentStatus || '').toUpperCase() !== 'IN_PREPARATION') return false;
    return !isOfferDelayedPrepExpired(offer, nowMs);
}

/** Delayed-prep grace ended for this part (server will cancel within ~1 minute). */
export function isOfferDelayedPrepExpired(
    offer?: { delayedPreparationDeadlineAt?: string | Date | null } | null,
    nowMs: number = Date.now(),
): boolean {
    const raw = offer?.delayedPreparationDeadlineAt;
    if (!raw) return false;
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) && nowMs >= ms;
}
```
2. في `Frontend/components/dashboard/merchant/MarketplaceOfferDetails.tsx` ابحث عن **كل** استدعاءات `merchantCanMarkPrepared(`. في كل استدعاء أضف وسيطاً ثالثاً هو نفس كائن العرض الذي يُؤخذ منه `fulfillmentStatus`، ورابعاً `getServerNowMs()`. استورد `getServerNowMs` من `../../../utils/serverClock` إذا لم يكن مستورداً.
3. بجانب الزر (حوالي سطر 2147–2158) أضف حالة بديلة: إذا `isOfferDelayedPrepExpired(offer, getServerNowMs())` و `fulfillmentStatus === 'IN_PREPARATION'`، اعرض شارة بدل الزر:
```tsx
<span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-200 text-xs font-black">
    {isAr ? 'انتهت المهلة — جارٍ إلغاء القطعة واسترجاع المبلغ' : 'Deadline ended — part is being cancelled & refunded'}
</span>
```
   استخدم نفس النمط الموجود لـ `merchantOfferCorrectionExpiredPendingCancel` (حوالي سطر 2180–2195) كمرجع للشكل.

### 4.4 عداد التجهيز/التأخير لكل قطعة — `Frontend/components/dashboard/shared/PartPreparationAlert.tsx`
1. أضف الاستيرادات:
```ts
import { CorrectionCountdown } from './PartCorrectionStatus';
import { getServerNowMs } from '../../../utils/serverClock';
import { isMerchantFulfillmentLocked } from '../../../utils/offerFulfillmentHelpers';
```
   (`normalizeOfferFulfillmentStatus` مستورد بالفعل من نفس الملف. ادمج الاستيرادين في سطر واحد.)
2. أضف `requestType?: string | null;` إلى `type OrderLike`.
3. أضف دالة جديدة تحت `isPartInActivePreparation`:
```ts
type PartPrepOffer = {
  preparationDeadlineAt?: string | Date | null;
  delayedPreparationDeadlineAt?: string | Date | null;
} | null | undefined;

/** Multi-part: per-part deadline from the offer row (works for any non-terminal order status). */
export function resolvePartPrepDeadline(
  order: OrderLike | null | undefined,
  fulfillmentStatus: string | null | undefined,
  offer: PartPrepOffer,
): { deadlineAt: string; delayed: boolean } | null {
  if (!order || String(order.requestType || '').toLowerCase() !== 'multiple') return null;
  if (normalizeOfferFulfillmentStatus(fulfillmentStatus) !== 'IN_PREPARATION') return null;
  if (isMerchantFulfillmentLocked(order.status)) return null;
  const raw = offer?.delayedPreparationDeadlineAt || offer?.preparationDeadlineAt;
  if (!raw) return null;
  const ms = new Date(raw).getTime();
  if (!Number.isFinite(ms)) return null;
  return { deadlineAt: new Date(ms).toISOString(), delayed: !!offer?.delayedPreparationDeadlineAt };
}
```
4. أضف إلى `PartPreparationAlertProps`: `offer?: PartPrepOffer;`، وأضف `offer` إلى تفكيك الـ props.
5. في بداية جسم المكوّن (قبل `if (!isPartInActivePreparation(...))`) أضف:
```tsx
  const partDeadline = resolvePartPrepDeadline(order, fulfillmentStatus, offer);
  if (partDeadline) {
    const copy = partPrepCopy(partDeadline.delayed ? 'DELAYED_PREPARATION' : 'PREPARATION', isAr);
    const Icon = copy.icon;
    const expired = new Date(partDeadline.deadlineAt).getTime() <= getServerNowMs();
    return (
      <div className={`rounded-xl border px-3 py-2.5 space-y-2 ${copy.badgeClass} ${className}`} role="status">
        <div className="flex items-start gap-2">
          <Icon size={16} className="shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-wide flex items-center gap-1.5">
              <Clock size={12} className="opacity-80" />
              {copy.title}
            </p>
            <p className="text-[11px] font-bold opacity-80 mt-0.5 leading-snug">
              {expired
                ? isAr
                  ? 'انتهت المهلة — جارٍ إلغاء هذه القطعة واسترجاع مبلغها تلقائياً.'
                  : 'Deadline ended — this part is being cancelled and refunded automatically.'
                : copy.desc}
            </p>
          </div>
        </div>
        {showTimer && (
          <div className="rounded-lg bg-black/20 px-3 py-2">
            <CorrectionCountdown deadlineAt={partDeadline.deadlineAt} isAr={isAr} labeled />
          </div>
        )}
      </div>
    );
  }
```
   (المكوّن القديم يبقى كما هو للطلبات الفردية، أو لو الأعمدة لم تُملأ بعد.)
6. ملاحظة: `CorrectionCountdown` يعمل بساعة السيرفر (`getServerNowMs`) ويتحدّث كل ثانية بمؤقت واحد، فهو خفيف. **لا تضف مؤقتات أخرى.**

### 4.5 تمرير `offer` للمكوّن في الصفحات الثلاث
في كل مكان فيه `<PartPreparationAlert`:
- العميل `Frontend/components/dashboard/OrderDetails.tsx` (حوالي 2044)
- التاجر `MarketplaceOfferDetails.tsx` (حوالي 2290)
- الأدمن `AdminOrderDetails.tsx` (حوالي 1043)

اقرأ الأسطر المحيطة واعرف أي متغير يُمرَّر منه `fulfillmentStatus={X.fulfillmentStatus}`، ثم أضف `offer={X}` بنفس المتغير. **لا تغيّر أي prop آخر.**

### 4.6 عداد مهلة الإرجاع لكل قطعة عند التاجر والأدمن (المشكلة 2)
1. اقرأ `Frontend/components/dashboard/shared/PartReturnWindowCard.tsx` بالكامل.
2. أضف prop اختياري `readOnly?: boolean` (الافتراضي `false`). عندما يكون `true` أخفِ أي أزرار إجراء للعميل (فتح إرجاع/نزاع) واترك العداد والنص فقط.
3. اعرضه في بطاقة كل قطعة عند التاجر (بجانب `PartCorrectionStatus` حوالي 2297) وعند الأدمن (حوالي 1048) بنفس props العميل (سطر 2171 في `OrderDetails.tsx`) مع `readOnly`، وفقط عندما `order.requestType === 'multiple'`.
4. لو الـ props المطلوبة غير متاحة في صفحة التاجر أو الأدمن: **توقف واكتب ما الناقص** ولا تخترع بيانات.

---

## المرحلة 5 — تبويب البوليصة للتاجر (المشكلة 3)

1. أنشئ الملف `Frontend/utils/waybillTabVisibility.ts`:
```ts
/** Order statuses where a waybill can already exist (single or multi-part). */
const WAYBILL_TAB_STATUSES = new Set([
    'PREPARED',
    'VERIFICATION',
    'VERIFICATION_SUCCESS',
    'READY_FOR_SHIPPING',
    'PARTIALLY_SHIPPED',
    'PARTIALLY_DELIVERED',
    'SHIPPED',
    'DELIVERED',
    'COMPLETED',
    'DISPUTED',
    'RETURNED',
    'RETURN_REQUESTED',
    'RETURN_APPROVED',
    'REFUNDED',
    'RESOLVED',
    'WARRANTY_ACTIVE',
    'WARRANTY_EXPIRED',
    'NON_MATCHING',
    'CORRECTION_PERIOD',
    'CORRECTION_SUBMITTED',
]);

export function shouldShowWaybillTab(order?: {
    status?: string | null;
    shippingWaybills?: unknown[] | null;
} | null): boolean {
    if (!order) return false;
    if ((order.shippingWaybills?.length ?? 0) > 0) return true;
    return WAYBILL_TAB_STATUSES.has(String(order.status || '').toUpperCase());
}
```
2. في `MarketplaceOfferDetails.tsx` استبدل الشرط في الموضعين (حوالي 1455 و 1477):
   `{['VERIFICATION_SUCCESS', 'READY_FOR_SHIPPING', ... 'WARRANTY_EXPIRED'].includes(order.status) && (`
   بـ `{shouldShowWaybillTab(order) && (`، واستورد `shouldShowWaybillTab` من `../../../utils/waybillTabVisibility`.
3. **لا تغيّر** صفحة الأدمن ولا العميل في هذه المرحلة.
4. الخصوصية: `OrderWaybillsPanel` مع `role="MERCHANT"` يمرّ بـ `redactWaybillForMerchant` في السيرفر (تم سابقاً). لا تغيّر ذلك.

---

## المرحلة 6 — سعر القطعة على التزامات شركة الشحن (المشكلة 5)

### 6.1 `backend/src/returns/adjudication-financial.util.ts`
1. في `AdjudicationFinancialInput` أضف:
```ts
    /** Merchant's original part price (offer.unitPrice) — carrier-fault liability only. */
    partOriginalPrice?: number;
    /** SHIPPING_COMPANY fault: add the part price to carrier liability. Default true. */
    includePartPriceInCarrierLiability?: boolean;
```
2. في `AdjudicationFinancialResult` أضف:
```ts
    /** Part-price portion inside shippingCompanyLiability (0 when toggle off). */
    shippingCompanyPartPriceInLiability: number;
    includePartPriceInCarrierLiability: boolean;
```
3. بعد `const includePlatformFeesInCarrierLiability = resolveIncludeFeesOnCarrier(...)` أضف:
```ts
    const includePartPriceInCarrierLiability = resolveIncludeFeesOnCarrier(
        fault,
        input.includePartPriceInCarrierLiability,
    );
    const partOriginalPrice = roundMoney2(Math.max(0, Number(input.partOriginalPrice) || 0));
```
4. بعد `let shippingCompanyFeesInLiability = 0;` أضف `let shippingCompanyPartPriceInLiability = 0;`
5. في `applyShippingCompanyLiability` استبدل:
```ts
        shippingCompanyLiability = roundMoney2(
            shippingRoundtrip + shippingCompanyFeesInLiability,
        );
```
بـ:
```ts
        shippingCompanyPartPriceInLiability = includePartPriceInCarrierLiability
            ? partOriginalPrice
            : 0;
        shippingCompanyLiability = roundMoney2(
            shippingRoundtrip + shippingCompanyFeesInLiability + shippingCompanyPartPriceInLiability,
        );
```
6. في كائن الـ return بعد `includePlatformFeesInCarrierLiability,` أضف:
```ts
        shippingCompanyPartPriceInLiability: roundMoney2(shippingCompanyPartPriceInLiability),
        includePartPriceInCarrierLiability,
```
7. حدّث تعليق المصفوفة أعلى الملف (سطر 9–12) ليذكر: `+ (optional, default on) merchant part price`.

### 6.2 `backend/src/returns/dto/admin-verdict.dto.ts`
بعد `includePlatformFeesInCarrierLiability?: boolean;` أضف:
```ts

  /** When SHIPPING_COMPANY fault: include the merchant's original part price in carrier liability (default true). */
  @IsOptional()
  @IsBoolean()
  includePartPriceInCarrierLiability?: boolean;
```

### 6.3 `backend/src/returns/returns.service.ts`
1. أضف دالة خاصة (ضعها قبل `private async resolveAdjudicationOrderAmount(`):
```ts
    /** Merchant's original part price for a part-scoped case (0 when unknown). */
    private async resolveCasePartOriginalPrice(offerId?: string | null): Promise<number> {
        if (!offerId) return 0;
        const offer = await this.prisma.offer.findUnique({
            where: { id: offerId },
            select: { unitPrice: true },
        });
        const n = Number(offer?.unitPrice ?? 0);
        return Number.isFinite(n) && n > 0 ? n : 0;
    }
```
   (تم التحقق: `Offer.unitPrice` موجود من نوع `Decimal`، وهو سعر التاجر الأصلي.)
2. في **الاستدعاءات الثلاثة** لـ `computeAdjudicationFinancials(` (حوالي السطور 192 و 1802 و 1954) أضف داخل الكائن:
```ts
            partOriginalPrice: await this.resolveCasePartOriginalPrice(caseRecord.offerId),
```
   وفي الاستدعاءين 1802 و1954 أضف أيضاً:
```ts
            includePartPriceInCarrierLiability:
                extra?.includePartPriceInCarrierLiability === undefined
                    ? undefined
                    : Boolean(extra.includePartPriceInCarrierLiability),
```
3. في `rebuildFinFromCase` (سطر 181–201) الاستنتاج الحالي `includeFees = storedLiability > shippingRoundtrip + 0.009` سيصبح خطأً بعد إضافة سعر القطعة. استبدل كتلة `const includeFees = ...` بـ:
```ts
        const isCarrierFault =
            String(caseRecord.faultParty || '').toUpperCase() === 'SHIPPING_COMPANY';
        const obligation = isCarrierFault && caseRecord.id
            ? await (this.prisma as any).shippingCompanyObligation.findUnique({
                  where: { caseId: caseRecord.id },
                  select: { stripeFeesAmount: true, partPriceAmount: true },
              })
            : null;
        const includeFees = isCarrierFault
            ? obligation
                ? Number(obligation.stripeFeesAmount || 0) > 0.009
                : storedLiability > shippingRoundtrip + 0.009
            : undefined;
        const includePartPrice = isCarrierFault
            ? obligation
                ? Number(obligation.partPriceAmount || 0) > 0.009
                : false
            : undefined;
```
   وفي `computeAdjudicationFinancials({...})` داخلها أضف `includePartPriceInCarrierLiability: includePartPrice,`.
4. عند إنشاء الالتزام (حوالي سطر 2476 `shippingCompanyObligation.create`):
   - أضف `partPriceAmount: Number(refundFinancials.shippingCompanyPartPriceInLiability || 0),` بعد `stripeFeesAmount: stripeFeesInLiability,`
   - داخل `metadata` أضف:
     `includePartPriceInCarrierLiability: refundFinancials.includePartPriceInCarrierLiability,`
     و `partPriceAmount: Number(refundFinancials.shippingCompanyPartPriceInLiability || 0),`
5. حساب `stripeFeesInLiability` الاحتياطي (سطر 2451–2462) يطرح الشحن من الإجمالي. بعد الإضافة يجب طرح سعر القطعة أيضاً، فاستبدل `Number(shipObligation || 0) +` بـ:
   `Number(shipObligation || 0) - Number(refundFinancials.shippingCompanyPartPriceInLiability || 0) +`
   انتبه للإشارة: الصيغة النهائية = liability − ship − partPrice.
6. وصف معاملة `SHIPPING_COMPANY_LIABILITY` (سطر 2540–2543): استبدله بنص يجمع الأجزاء:
```ts
                                        description: `Shipping company liability — Case #${caseId.substring(0, 8)} (RT shipping${
                                            stripeFeesInLiability > 0 ? ' + Stripe fees' : ''
                                        }${
                                            Number(refundFinancials.shippingCompanyPartPriceInLiability || 0) > 0
                                                ? ' + part price'
                                                : ''
                                        })`,
```
   وأضف في `metadata` الخاصة بها: `partPriceAmount: Number(refundFinancials.shippingCompanyPartPriceInLiability || 0),`

### 6.4 تسجيل سداد سعر القطعة كمعاملة مستقلة للمنصة — `backend/src/payments/admin-financial.service.ts`
في دالة تسجيل سداد شركة الشحن (حوالي سطر 1600–1810):
1. بعد إنشاء `walletTx` (حوالي سطر 1682) أضف:
```ts
      // Part-price portion goes to the platform (it refunded the customer). Allocated first.
      const partPriceTotal = roundMoney(Number(obligation.partPriceAmount || 0));
      const priorSettlements = await txAny.shippingCompanySettlement.findMany({
        where: { obligationId },
        select: { metadata: true },
      });
      const partAlreadyRecovered = roundMoney(
        priorSettlements.reduce(
          (sum: number, s: any) => sum + Number((s.metadata as any)?.partPriceRecovered || 0),
          0,
        ),
      );
      const partPriceRecovered = roundMoney(
        Math.max(0, Math.min(amount, partPriceTotal - partAlreadyRecovered)),
      );
      if (partPriceRecovered > 0.009) {
        await tx.walletTransaction.create({
          data: {
            userId: adminId,
            role: 'PLATFORM',
            type: 'CREDIT',
            transactionType: 'SHIPPING_COMPANY_PART_PRICE_RECOVERY',
            amount: partPriceRecovered,
            currency: obligation.currency || 'AED',
            balanceAfter: balAfter,
            description: `Part price recovered from shipping company — case ${String(obligation.caseId).substring(0, 8)}`,
            metadata: {
              obligationId,
              caseId: obligation.caseId,
              caseType: obligation.caseType,
              orderId: obligation.orderId,
              settlementWalletTxId: walletTx.id,
            },
          },
        });
      }
```
2. (تم التحقق) في `WalletTransaction`: `balanceAfter` إلزامي (لذلك نمرّر `balAfter` المعرّف سابقاً في نفس الدالة)، و`role` و`transactionType` نصوص حرة وليست enum، فلا تحتاج أي تعديل في الـ schema.
3. في `shippingCompanySettlement.create` → `metadata` أضف `partPriceRecovered,`.
4. في بنود الفاتورة `lineItems` قسّم السطر إلى بندين عندما `partPriceRecovered > 0`:
   - البند الأول الموجود: `amount: roundMoney(amount - partPriceRecovered)`.
   - أضف بنداً ثانياً: `{ kind: 'SHIPPING_COMPANY_PART_PRICE_RECOVERY', amount: partPriceRecovered, payer: 'SHIPPING_COMPANY', obligationId, caseId: obligation.caseId }`.
   - واجعل `subtotal: partPriceRecovered` و `shipping: roundMoney(amount - partPriceRecovered)`، ويبقى `total: amount`.
   - **مهم:** حساب `partPriceRecovered` يجب أن يكون **قبل** كود إنشاء الفاتورة. لو الفاتورة تُنشأ قبل `walletTx`، انقل كتلة الحساب (بدون إنشاء المعاملة) إلى ما قبل الفاتورة.
5. ابحث في نفس الملف عن `stripeFeesAmount` في أي `select` أو map لقائمة الالتزامات، وأضف `partPriceAmount` بجانبه بنفس الطريقة.

### 6.5 واجهة الأدمن — `Frontend/utils/adjudicationFinancial.ts`
كرّر نفس تعديلات 6.1 حرفياً (input + result + الحساب + return) حتى تطابق المعاينة السيرفر.

### 6.6 واجهة الأدمن — `Frontend/components/dashboard/admin/AdminDisputeDetails.tsx`
1. بجانب `const [includePlatformFeesInCarrierLiability, ...] = useState(...)` (سطر 128) أضف:
   `const [includePartPriceInCarrierLiability, setIncludePartPriceInCarrierLiability] = useState(true);`
2. في الأماكن التي يُمرَّر فيها `includePlatformFeesInCarrierLiability` إلى `computeAdjudicationPreview` (سطر 214 و 237) أضف:
   `includePartPriceInCarrierLiability,` و `partOriginalPrice: <سعر القطعة>`، حيث سعر القطعة = نفس `offer.unitPrice` المستخدم في حساب `paidTotal` (سطر 183–192). اقرأ تلك الأسطر واستخدم نفس المتغير. لا تخترع.
3. في الـ payload (سطر 502–503) أضف:
```ts
            includePartPriceInCarrierLiability:
                faultParty === 'SHIPPING_COMPANY' ? includePartPriceInCarrierLiability : undefined,
```
4. انسخ كتلة الـ toggle الخاصة بالرسوم (سطر 1268–1300) والصقها **مباشرة تحتها** كـ toggle ثانٍ بنفس الشكل والكلاسات، مع:
   - العنوان: `isAr ? 'إضافة سعر القطعة الأصلي للتاجر على التزامات شركة الشحن' : "Add the merchant's original part price to the carrier's liability"`
   - الوصف: `isAr ? 'المبلغ يُسجَّل للمنصة عند سداد شركة الشحن (المنصة ردّت المبلغ للعميل).' : 'Recovered to the platform when the carrier pays (the platform refunded the customer).'`
   - يظهر فقط عند `faultParty === 'SHIPPING_COMPANY'` (نفس شرط toggle الرسوم).
   - اعرض المبلغ بجانبه: `preview.shippingCompanyPartPriceInLiability` بنفس تنسيق المبالغ الموجود.
5. في ملخص الالتزام (حوالي 1390–1410 و 1673–1680) أضف سطراً «سعر القطعة / Part price» يظهر عندما يكون المبلغ أكبر من 0.
6. ابحث في `Frontend` عن `stripeFeesAmount` (صفحة دفتر التزامات شركات الشحن) وأضف عموداً أو سطراً لـ `partPriceAmount` بنفس الشكل، بعنوان `isAr ? 'سعر القطعة' : 'Part price'`.

### 6.7 اختبارات وحدة (دائمة) — `backend/src/returns/adjudication-financial.util.spec.ts`
أضف 3 حالات:
- `SHIPPING_COMPANY + REFUND_CUSTOMER` مع `partOriginalPrice: 100` بدون تحديد الـ toggle: الالتزام = شحن + رسوم + 100، و`includePartPriceInCarrierLiability === true`.
- نفس الحالة مع `includePartPriceInCarrierLiability: false`: الالتزام بدون الـ 100.
- `MERCHANT + REFUND_CUSTOMER` مع `partOriginalPrice: 100`: `shippingCompanyLiability === 0` و `shippingCompanyPartPriceInLiability === 0`.

شغّل: `cd backend; npx jest --testMatch "**/adjudication-financial.util.spec.ts"`. يجب أن تنجح كل الاختبارات (القديمة والجديدة).

---

## المرحلة 7 — ظهور كل قضايا التاجر المستحقة الدفع (المشكلة 6)

الملف: `Frontend/components/dashboard/merchant/MarketplaceOfferDetails.tsx`

1. **قبل التعديل** ابحث في الملف عن `activeShippingCase` و `activeAdjudicationFeeCase` و `activeSettlementCase`، وسجّل كل الأماكن المستخدمة فيها.
2. حوّل الشروط إلى دوال (ضعها مكان التعريفات الثلاثة، سطر 339–366):
```tsx
    const isShippingDueCase = (c: any) => {
        if (String(c.orderId) !== String(orderId)) return false;
        if (c.shippingPayee !== 'MERCHANT') return false;
        if (isMerchantCombinedSettlementDue(c) || isMerchantCombinedSettlementPaid(c)) return false;
        const amount = Number(c.shippingRefund || c.shippingRoundtrip || 0);
        if (amount <= 0) return false;
        if (['CLOSED', 'CANCELLED'].includes(c.status)) return false;
        if (c.shippingPaymentStatus === 'PENDING' || c.shippingPaymentStatus === 'INSUFFICIENT_FUNDS') {
            return true;
        }
        return c.shippingPaymentStatus === 'PAID' && !c.shippingPaymentMethod;
    };
    const isAdjudicationFeeCase = (c: any) => {
        if (String(c.orderId) !== String(orderId)) return false;
        if (c.adjudicationFeePayee !== 'MERCHANT') return false;
        if (Number(c.adjudicationFeeAmount || 0) <= 0) return false;
        if (isMerchantCombinedSettlementDue(c) || isMerchantCombinedSettlementPaid(c)) return false;
        return (
            c.adjudicationFeePaymentStatus === 'PENDING' ||
            c.adjudicationFeePaymentStatus === 'PAID'
        );
    };
    const isSettlementCase = (c: any) =>
        String(c.orderId) === String(orderId) &&
        (isMerchantCombinedSettlementDue(c) || isMerchantCombinedSettlementPaid(c));

    /** Every merchant payment case on this order (one per refunded part), unpaid first. */
    const merchantPaymentCases = useMemo(() => {
        const list = cases.filter(
            (c) => isSettlementCase(c) || isShippingDueCase(c) || isAdjudicationFeeCase(c),
        );
        const isUnpaid = (c: any) =>
            isMerchantCombinedSettlementDue(c) ||
            c.shippingPaymentStatus === 'PENDING' ||
            c.shippingPaymentStatus === 'INSUFFICIENT_FUNDS' ||
            c.adjudicationFeePaymentStatus === 'PENDING';
        return [...list].sort((a, b) => Number(isUnpaid(b)) - Number(isUnpaid(a)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cases, orderId]);

    const activeShippingCase = cases.find(isShippingDueCase);
    const activeAdjudicationFeeCase = cases.find(isAdjudicationFeeCase);
    const activeSettlementCase = cases.find(isSettlementCase);
```
   (المتغيرات الثلاثة القديمة تبقى بنفس الاسم حتى لا ينكسر أي استخدام آخر وجدته في الخطوة 1.)
3. استبدل كتلة العرض (سطر 1414–1434) بالكامل بـ:
```tsx
                    {merchantPaymentCases.map((c: any) => {
                        const partName = order.parts?.find(
                            (p: any) => String(p.id) === String(c.orderPartId),
                        )?.name;
                        return (
                            <div key={`${c.type}-${c.id}`} className="space-y-2">
                                {merchantPaymentCases.length > 1 && partName && (
                                    <p className="text-xs font-black text-gold-500/80 px-1">
                                        {isAr ? `القطعة: ${partName}` : `Part: ${partName}`}
                                    </p>
                                )}
                                {isSettlementCase(c) ? (
                                    <MerchantSettlementPaymentCard
                                        caseRecord={c}
                                        role="MERCHANT"
                                        onSuccess={() => fetchCases('merchant')}
                                    />
                                ) : (
                                    <>
                                        {isShippingDueCase(c) && (
                                            <ShippingPaymentCard
                                                caseRecord={c}
                                                role="MERCHANT"
                                                onSuccess={() => fetchCases('merchant')}
                                            />
                                        )}
                                        {isAdjudicationFeeCase(c) && (
                                            <AdjudicationFeePaymentCard
                                                caseRecord={c}
                                                role="MERCHANT"
                                                onSuccess={() => fetchCases('merchant')}
                                            />
                                        )}
                                    </>
                                )}
                            </div>
                        );
                    })}
```
4. **تحقق:** هل `c.orderPartId` موجود في كائن القضية في `useResolutionStore`؟ ابحث عن `orderPartId` في `Frontend/stores/useResolutionStore.ts`. لو غير موجود في الـ mapping، أضفه من الـ API بنفس طريقة الحقول الأخرى. لا تكتب اسم القطعة إذا لم يتوفر الحقل.
5. `useMemo` مستورد في الملف؟ تأكد.

---

## المرحلة 8 — شارات القضايا لكل قطعة عند الأدمن + realtime (المشكلة 7)

### 8.1 Backend: قائمة القضايا في الملخص — `backend/src/orders/orders.service.ts`
استبدل `getOfferFulfillmentSummary` (سطر 2781–2793) بـ:
```ts
    async getOfferFulfillmentSummary(orderId: string) {
        const paidOffers = await this.offerFulfillment.getPaidAcceptedOffers(orderId);
        const [enriched, returns, disputes] = await Promise.all([
            Promise.all(
                paidOffers.map(async (o) => ({
                    ...o,
                    hasOpenCase: await this.offerFulfillment.hasOpenCaseForOffer(
                        o.id,
                        o.orderPartId,
                    ),
                })),
            ),
            this.prisma.returnRequest.findMany({
                where: { orderId },
                select: { id: true, offerId: true, orderPartId: true, status: true, caseReference: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.dispute.findMany({
                where: { orderId },
                select: { id: true, offerId: true, orderPartId: true, status: true, caseReference: true, createdAt: true },
                orderBy: { createdAt: 'desc' },
            }),
        ]);
        const cases = [
            ...returns.map((r) => ({ ...r, type: 'return' as const })),
            ...disputes.map((d) => ({ ...d, type: 'dispute' as const })),
        ];
        return { ...this.offerFulfillment.getFulfillmentSummary(enriched), cases };
    }
```
(استعلامان إضافيان فقط، مفهرسان على `order_id`. لا يوجد استعلام لكل قطعة.)

### 8.2 Frontend: النوع
في `Frontend/components/ui/StatusTimeline.tsx` (مصدر `FulfillmentSummaryHint`) أضف:
```ts
    cases?: Array<{
        id: string;
        type: 'return' | 'dispute';
        offerId?: string | null;
        orderPartId?: string | null;
        status: string;
        caseReference?: string | null;
        createdAt?: string;
    }>;
```

### 8.3 Frontend: الشارة في بطاقة القطعة — `AdminOrderDetails.tsx`
1. أنشئ `Frontend/components/dashboard/shared/PartCaseBadge.tsx`:
```tsx
import React from 'react';
import { RotateCcw, Scale } from 'lucide-react';

type PartCase = {
  id: string;
  type: 'return' | 'dispute';
  offerId?: string | null;
  orderPartId?: string | null;
  status: string;
  caseReference?: string | null;
};

const OPEN_RETURN_EXCLUDED = new Set(['CANCELLED', 'REJECTED', 'REFUNDED', 'RESOLVED']);
const OPEN_DISPUTE_EXCLUDED = new Set(['CLOSED', 'RESOLVED']);

function caseStatusLabel(status: string, isAr: boolean): string {
  const s = String(status || '').toUpperCase();
  const map: Record<string, [string, string]> = {
    PENDING: ['قيد المراجعة', 'Pending'],
    OPEN: ['مفتوح', 'Open'],
    AWAITING_ADMIN: ['بانتظار الإدارة', 'Awaiting admin'],
    APPROVED: ['مقبول', 'Approved'],
    REJECTED: ['مرفوض', 'Rejected'],
    REFUNDED: ['تم الاسترداد', 'Refunded'],
    RESOLVED: ['تم الحل', 'Resolved'],
    CLOSED: ['مغلق', 'Closed'],
    CANCELLED: ['ملغي', 'Cancelled'],
  };
  const pair = map[s];
  return pair ? (isAr ? pair[0] : pair[1]) : s;
}

export const PartCaseBadges: React.FC<{
  cases?: PartCase[] | null;
  offerId?: string | null;
  orderPartId?: string | null;
  isAr: boolean;
}> = ({ cases, offerId, orderPartId, isAr }) => {
  const mine = (cases || []).filter(
    (c) =>
      (offerId && String(c.offerId) === String(offerId)) ||
      (orderPartId && String(c.orderPartId) === String(orderPartId)),
  );
  if (!mine.length) return null;
  return (
    <>
      {mine.map((c) => {
        const isReturn = c.type === 'return';
        const open = isReturn
          ? !OPEN_RETURN_EXCLUDED.has(String(c.status).toUpperCase())
          : !OPEN_DISPUTE_EXCLUDED.has(String(c.status).toUpperCase());
        const Icon = isReturn ? RotateCcw : Scale;
        return (
          <span
            key={`${c.type}-${c.id}`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-black ${
              open
                ? 'border-orange-500/40 bg-orange-500/15 text-orange-200'
                : 'border-white/15 bg-white/5 text-white/60'
            }`}
            title={c.caseReference || undefined}
          >
            <Icon size={10} />
            {isReturn ? (isAr ? 'إرجاع' : 'Return') : isAr ? 'نزاع' : 'Dispute'}
            {' · '}
            {caseStatusLabel(c.status, isAr)}
            {c.caseReference ? <span className="font-mono opacity-70">#{c.caseReference}</span> : null}
          </span>
        );
      })}
    </>
  );
};
```
2. في `AdminOrderDetails.tsx` داخل `<div className="mt-1.5 flex flex-wrap items-center gap-2">` (سطر 949)، بعد كتلة شارة `primaryOffer?.fulfillmentStatus` (التي تنتهي حوالي سطر 979)، أضف:
```tsx
                                                            <PartCaseBadges
                                                                cases={fulfillmentSummary?.cases}
                                                                offerId={primaryOffer?.id}
                                                                orderPartId={p.id}
                                                                isAr={isAr}
                                                            />
```
   واستورد `PartCaseBadges` من `../shared/PartCaseBadge`.
3. **ملاحظة مهمة:** `useOrderFulfillmentSummary` يرجع `null` للطلبات الفردية، وهذا مقبول (الطلب الفردي يظهر قضيته في البانر الحالي).

### 8.4 Realtime حقيقي لصفحات التفاصيل الثلاث
1. `backend/src/notifications/notifications.gateway.ts` في `emitOrderUpdated` أضف قبل الحلقة:
   `this.server.to('admins').emit('order_updated', event);`
2. `backend/src/notifications/shipments-realtime-relay.service.ts`:
   - غيّر نوع `onOrderRow(table: 'orders' | 'offers', ...)` إلى `table: 'orders' | 'offers' | 'returns' | 'disputes' | 'verification_documents'`.
   - داخلها استبدل `else { if (String(row.status ...` بـ:
```ts
        } else if (table === 'offers') {
            if (String(row.status || '').toLowerCase() !== 'accepted') return;
            orderId = row.order_id ?? null;
        } else {
            orderId = row.order_id ?? null;
        }
```
   - أضف قبل `.subscribe(` ثلاثة اشتراكات:
```ts
            .on('postgres_changes', { event: '*', schema: 'public', table: 'returns' }, (p) =>
                this.onOrderRow('returns', p),
            )
            .on('postgres_changes', { event: '*', schema: 'public', table: 'disputes' }, (p) =>
                this.onOrderRow('disputes', p),
            )
            .on('postgres_changes', { event: '*', schema: 'public', table: 'verification_documents' }, (p) =>
                this.onOrderRow('verification_documents', p),
            )
```
3. **تحقق (قراءة فقط):** بسكربت مؤقت `_tmp-pub.cjs` نفّذ:
   `SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime' ORDER BY 1;`
   لو `returns` أو `disputes` أو `verification_documents` غير موجودة، أضف لملف migration جديد `20261003_realtime_publication_cases.sql`:
   `ALTER PUBLICATION supabase_realtime ADD TABLE public.returns;` (وكذلك للجدولين الآخرين، فقط الناقص منها) وطبّقه بـ `apply-sql-migration.mjs`. احذف السكربت المؤقت.
4. `Frontend/stores/useNotificationStore.ts` استبدل معالج `socket.on('order_updated', ...)` (سطر 418–420) بـ:
```ts
    socket.on('order_updated', (payload: { orderId?: string }) => {
      window.dispatchEvent(new CustomEvent('order-updated', { detail: payload || {} }));
      const oid = payload?.orderId ? String(payload.orderId) : '';
      if (!oid) return;
      void Promise.all([import('./useOrderStore'), import('../utils/fulfillmentSummarySync')]).then(
        ([{ useOrderStore }, { bumpFulfillmentSummary }]) => {
          const store = useOrderStore.getState();
          if (store.activeOrderId && String(store.activeOrderId) === oid) {
            void store.fetchOrder(oid).finally(() => bumpFulfillmentSummary(oid));
          }
        },
      );
    });
```
   (يحدّث فقط الطلب المفتوح حالياً، بدون إعادة تحميل القوائم، فلا يوجد ضغط على المتصفح أو السيرفر. السيرفر يجمّع الأحداث كل 400ms.)
5. **تحقق:** الصفحات الثلاث تستدعي `useOrderRealtimeSync(orderId)` الذي يضبط `activeOrderId`؟ ابحث عن `useOrderRealtimeSync(` في الصفحات الثلاث. لو صفحة لا تستخدمه، اكتب ذلك في التقرير ولا تغيّر شيئاً.

---

## المرحلة 9 — التحقق الشامل

1. Backend: `cd backend; npx tsc --noEmit -p tsconfig.build.json` → 0 أخطاء.
2. Backend tests:
   - `npx jest customer-wallet-metrics shipping-review offer-action-policy` (32 اختباراً يجب أن تنجح)
   - `npx jest --testMatch "**/adjudication-financial.util.spec.ts"`
3. Frontend: `cd Frontend; npm run build` → ينجح.
4. Frontend tsc للملفات المعدّلة فقط:
   `npx tsc --noEmit --ignoreDeprecations 6.0 2>&1 | Select-String "PartPreparationAlert|PartCaseBadge|waybillTabVisibility|offerFulfillmentHelpers|adjudicationFinancial|AdminDisputeDetails|AdminOrderDetails|MarketplaceOfferDetails|OrderDetails|PartReturnWindowCard|useNotificationStore|StatusTimeline"`
   يجب ألا تظهر أخطاء جديدة. الأخطاء القديمة في ملفات أخرى لا علاقة لنا بها.
5. اختبارات يدوية بعد النشر (المرحلة 10):

| السيناريو | المتوقع |
|---|---|
| قطعة الصدام: عميل/تاجر/أدمن | عداد برتقالي «تأخير التجهيز على هذه القطعة» يعدّ تنازلياً ~10 دقائق في بطاقة القطعة عند الثلاثة |
| عند وصول العداد للصفر | نص «انتهت المهلة — جارٍ الإلغاء»، والزر يختفي عند التاجر، والسيرفر يرفض التأكيد |
| خلال ≤ دقيقة بعد الصفر | القطعة `CANCELLED`، استرداد مبلغها للعميل، مخالفة `LATE_PREPARATION_AUTO_CANCEL`، رسوم بوابة الدفع على المتجر، إشعارات للتاجر والعميل، وتتحدّث الصفحات تلقائياً |
| قطعة المكينة | عداد «مهلة التصحيح» ظاهر عند الثلاثة حتى `2026-10-04T14:28Z`، وزر التصحيح ظاهر للتاجر |
| تبويب البوليصة للتاجر في ORD-2609-00001/00002 | ظاهر ويعرض البيانات بدون هاتف/إيميل/عنوان العميل |
| ORD-2609-00001 عند التاجر | بطاقتا دفع (دبل + دفرنس) كل واحدة باسم قطعتها |
| حكم جديد بخطأ شركة الشحن | toggle سعر القطعة مفعّل افتراضياً، والمعاينة = شحن + رسوم + سعر القطعة، والالتزام يحفظ `part_price_amount` |
| تسجيل سداد شركة الشحن | معاملة جديدة `SHIPPING_COMPANY_PART_PRICE_RECOVERY` للمنصة |
| الأدمن: تفاصيل ORD-2609-00001 | شارات «إرجاع · مقبول» على دبل، «نزاع · تم الاسترداد» على دفرنس، «نزاع · تم الحل» على كرونة |
| الموبايل (375px) والتابلت | الشارات تلتف (`flex-wrap`) والعدادات لا تخرج عن البطاقة |

---

## المرحلة 10 — النشر وإعادة ضبط قطعة الصدام لعشر دقائق

1. ادفع الكود (المرحلة 11) ثم على السيرفر (Hostinger VPS):
   `git pull` ثم build للـ backend ثم `pm2 restart e-tashleh-api` ثم build للـ frontend بنفس طريقة النشر المعتادة (`docs/PHASE_2_HOSTINGER_VPS.md`).
2. **فور** انتهاء الـ restart شغّل من الجهاز المحلي:
   `node "F:\Desktop1\Marketplace Admin System\backend\scripts\_tmp-reset-bumper.cjs" 10`
   يجب أن يطبع صفاً واحداً بمهلة = الآن + 10 دقائق.
3. افتح الطلب ORD-2609-00002 كعميل وتاجر وأدمن، وراقب السيناريو حسب جدول المرحلة 9.
4. بعد التأكد: احذف `backend/scripts/_tmp-reset-bumper.cjs`.
5. (اختياري، بموافقة صاحب المشروع فقط) لتجربة انتهاء التصحيح على المكينة فوراً بدل انتظار 2026-10-04: سكربت مؤقت يضبط `verification_documents.correction_deadline_at = now() + interval '10 minutes'` للمستند `REJECTED` الخاص بالعرض الذي يبدأ بـ `2d948f9f` في ORD-2609-00001 (يجب أن يكون صفاً واحداً فقط)، ثم يُحذف السكربت.

---

## المرحلة 11 — الرفع على GitHub (main مباشرة) بدون أسرار

1. `git status --short` وراجع القائمة.
2. أضف الملفات **بالاسم فقط**:
```
git add backend/prisma/migrations/20261003_offer_sla_and_carrier_part_price.sql
git add backend/prisma/schema.prisma
git add backend/src/orders/offer-fulfillment.service.ts
git add backend/src/orders/orders.service.ts
git add backend/src/scheduler/order-cleanup.service.ts
git add backend/src/returns/adjudication-financial.util.ts
git add backend/src/returns/adjudication-financial.util.spec.ts
git add backend/src/returns/dto/admin-verdict.dto.ts
git add backend/src/returns/returns.service.ts
git add backend/src/payments/admin-financial.service.ts
git add backend/src/notifications/notifications.gateway.ts
git add backend/src/notifications/shipments-realtime-relay.service.ts
git add Frontend/utils/offerFulfillmentHelpers.ts
git add Frontend/utils/waybillTabVisibility.ts
git add Frontend/utils/adjudicationFinancial.ts
git add Frontend/components/dashboard/shared/PartPreparationAlert.tsx
git add Frontend/components/dashboard/shared/PartCaseBadge.tsx
git add Frontend/components/dashboard/shared/PartReturnWindowCard.tsx
git add Frontend/components/dashboard/merchant/MarketplaceOfferDetails.tsx
git add Frontend/components/dashboard/OrderDetails.tsx
git add Frontend/components/dashboard/admin/AdminOrderDetails.tsx
git add Frontend/components/dashboard/admin/AdminDisputeDetails.tsx
git add Frontend/components/ui/StatusTimeline.tsx
git add Frontend/stores/useNotificationStore.ts
```
   + ملف الـ types الذي عدّلته في 4.1 + ملف صفحة دفتر التزامات شركات الشحن من 6.6 + ملف `useResolutionStore.ts` إن عُدّل + ملف migration الـ publication إن أُنشئ.
   + ملفات Prisma المولّدة: شغّل `git status --short backend/src/generated` وأضف كل ملف معدّل منها **بالاسم**.
3. **فحص الأسرار** (يجب أن يكون الناتج فارغاً):
```
git diff --cached -U0 | Select-String "^\+" | Select-String -Pattern "service_role_key\s*=|eyJhbGci|sk_live|sk_test|api[_-]?key\s*[:=]\s*['""][A-Za-z0-9]|password\s*[:=]\s*['""][^'""]+|DATABASE_URL=|postgres(ql)?://[^:]+:[^@]+@|-----BEGIN"
git diff --cached --name-only | Select-String -Pattern "\.env|secret|credential|\.pem$|\.key$"
```
4. تأكد أن `git diff --cached --name-only` **لا يحتوي** أي `_tmp-` ولا `PLAN_7_ISSUES_GEMINI_AR.md`.
5. Commit ثم push:
```
git -c user.name="Mohamed Essam" -c user.email="mohamed@etashleh.com" commit -m "fix(orders): per-part prep/delayed-prep SLA & timers, correction timer on partial orders, merchant waybill tab, multi-case merchant payments, admin part case badges, carrier part-price liability"
git push origin main
```
   (رسالة `NativeCommandError` من PowerShell أثناء الـ push طبيعية إذا ظهر بعدها `main -> main`.)

---

## المرحلة 12 — خطة التراجع (عند حدوث مشكلة)

- **الكود:** `git revert <commit>` ثم `git push origin main` ثم إعادة النشر. لا تستخدم `reset --hard` على main.
- **قاعدة البيانات:** الأعمدة الجديدة لا تؤثر على الكود القديم (nullable / default 0)، فلا داعي لحذفها عند التراجع.

---

## 13) اقتراحات نسيتها (غير مطلوبة الآن — تُنفَّذ بموافقتك فقط)

1. **صفحة العميل فيها نفس خطأ المشكلة 6** (`OrderDetails.tsx` سطر 411–424 و 1652–1663: قضية واحدة فقط لكل طلب). الإصلاح بنفس طريقة المرحلة 7.
2. **رفض التحقق عبر المندوب الميداني** (`adminReviewFieldVerification` في `verification-tasks.service.ts`) لا يضع `correctionDeadlineAt`، فلا تنتهي مهلة تصحيحه أبداً.
3. **مرحلة NON_MATCHING → CORRECTION_PERIOD** على مستوى الطلب فقط. قطعة غير مطابقة في طلب `PARTIALLY_SHIPPED` لن تنتقل تلقائياً. تحتاج cron لكل قطعة بنفس نمط المرحلة 2.
4. **عداد سلة التجميع لكل قطعة** (`READY_FOR_SHIPPING` + `paidAt + assemblyCartDays`) عند التاجر والأدمن.
5. **توحيد شرط تبويب البوليصة** عند العميل والأدمن باستخدام `shouldShowWaybillTab`.
6. **عرض `CLOSED`** في `Badge.tsx` له لون خاص، ونصه الحالي «قضية مغلقة» لا يناسب الطلب.
