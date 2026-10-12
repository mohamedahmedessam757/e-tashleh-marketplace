# 📋 تجهيز الباك اند – المرحلة الأولى (M1)

## هدف المستند

هذا الملف يوضّح **تجهيز الباك اند** و**تنفيذ مرحلة M1** و**ربطها بالفرونت اند**، بناءً على:
- `README.md`
- `ADMIN_PANEL_SPEC.md`، `VENDOR_PANEL_SPEC.md`، `CUSTOMER_PANEL_SPEC.md`
- `FRONTEND_CLIENT_ANALYSIS.md`
- مجلد `notes for project` (مرجع للمواصفات)
- تحليل الـ Frontend الحالي (مجلد `Frontend/`): Stores، مكونات Auth و Orders و Admin.

**لا يغطي الباك اند الكامل**، بل الإعداد + نطاق M1 فقط.

---

## 1️⃣ نطاق المرحلة الأولى (M1)

### من README – M1: Landing + Auth + Core Admin (25%)

| المجموعة | الصفحات / الميزات |
|----------|-------------------|
| **عامة** | Landing، About، How We Work، Terms، Privacy، Return Policy، Contact |
| **Auth** | Customer Login/Register + OTP، Vendor Login/Register، Vendor Onboarding (مستندات + عقد)، Admin Login، Forgot/Reset Password |
| **أدمن أساسي** | Dashboard (KPIs بسيطة)، Orders List، Order Details + Timeline + FSM، Audit Logs |

### تقنيات الباك اند (M1)

- **إعداد**: NestJS + Prisma + **PostgreSQL (Supabase)**
- **Schema**: Users، Stores، Orders، Offers، AuditLogs، StaticPages، StoreDocuments
- **Auth**: JWT + Refresh؛ OTP (WhatsApp/Email) للتحقق
- **Order FSM**: Service مركزية واحدة + **Guard** + **Audit Log** لكل تغيير حالة
- **APIs أساسية**: Auth، Orders CRUD، Order transition عبر FSM، Audit Logs، Static Pages

---

## 2️⃣ المتطلبات الإلزامية والحرجة

### FSM (إلزامي)

```
❌ ممنوع: تغيير order.status من Controller مباشرة
❌ ممنوع: تغيير order.status من استعلام DB أو SQL
❌ ممنوع: تغيير order.status عبر Script خارج FSM

✅ مطلوب: كل تغيير حالة يمر عبر Order State Machine Service فقط
```

### Audit Logs (إلزامي)

كل تغيير حالة يُسجّل في جدول مستقل:

- `order_id`، `previous_state`، `new_state`
- `actor_type`: `SYSTEM` | `ADMIN` | `CUSTOMER` | `VENDOR`
- `actor_id`، `reason`، `timestamp`، `metadata` (اختياري)

### Guard & Enforcement (إلزامي)

- منع تعديل `status` من أي نقطة غير FSM (مثلاً Guard على أي PATCH يحوي `status`).
- أي محاولة تجاوز تفشل في الـ Runtime أو في الاختبارات.

### أمان أساسي

- JWT + Refresh Tokens؛ RBAC (أدوار Admin / Vendor / Customer).
- التحقق من المدخلات (Zod / class-validator).
- عدم تعريض كلمات المرور؛ استخدام bcrypt للمقارنة والتخزين.

---

## 3️⃣ هيكل الملفات المقترح

### هيكل الباك اند (يُنشأ)

```
backend/
├── src/
│   ├── app.module.ts
│   ├── main.ts
│   ├── config/
│   │   └── configuration.ts
│   ├── common/
│   │   ├── decorators/
│   │   ├── filters/
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── roles.guard.ts
│   │   │   └── order-status-guard.ts    ← منع تعديل status خارج FSM
│   │   ├── interceptors/
│   │   └── pipes/
│   ├── database/
│   │   └── prisma/
│   │       ├── schema.prisma
│   │       └── migrations/
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── strategies/
│   │   │   └── dto/
│   │   ├── users/
│   │   ├── orders/
│   │   │   ├── orders.module.ts
│   │   │   ├── orders.controller.ts
│   │   │   ├── orders.service.ts
│   │   │   ├── fsm/
│   │   │   │   ├── order-state-machine.service.ts
│   │   │   │   ├── transitions.ts
│   │   │   │   └── guards.ts
│   │   │   └── dto/
│   │   ├── audit-logs/
│   │   │   ├── audit-logs.module.ts
│   │   │   ├── audit-logs.controller.ts
│   │   │   └── audit-logs.service.ts
│   │   ├── stores/
│   │   │   ├── stores.module.ts
│   │   │   ├── stores.controller.ts
│   │   │   └── stores.service.ts
│   │   ├── static-pages/
│   │   │   ├── static-pages.module.ts
│   │   │   ├── static-pages.controller.ts
│   │   │   └── static-pages.service.ts
│   └── integrations/
│       └── otp/           # OTP (WhatsApp / Email لاحقاً)
├── prisma/
│   └── schema.prisma
├── test/
├── .env.example
├── package.json
└── tsconfig.json
```

### ملاحظات هيكلية

- **FSM**: يعيش داخل `orders/fsm/`؛ الـ Controller يستدعي الـ FSM فقط وليس `prisma.order.update` مباشرة على `status`.
- **Audit**: مُستدعى من داخل FSM عند كل انتقال حالة.
- **Order Status Guard**: يمنع وجود `body.status` في أي endpoint تعديل طلب.

---

## 4️⃣ SQL لـ Supabase (PostgreSQL)

استخدم الـ SQL التالي في **Supabase → SQL Editor** لإنشاء الجداول والأدوار والـ Enum’s المطلوبة لـ M1.  
الباك اند (NestJS + Prisma) يتصل بقاعدة Supabase عبر **Connection string** الخاصة بـ PostgreSQL.

### 4.1 Enum’s

```sql
-- Enums
CREATE TYPE user_role AS ENUM ('CUSTOMER', 'VENDOR', 'ADMIN', 'SUPER_ADMIN', 'SUPPORT');
CREATE TYPE store_status AS ENUM ('PENDING_DOCUMENTS', 'PENDING_REVIEW', 'ACTIVE', 'SUSPENDED', 'BLOCKED', 'LICENSE_EXPIRED');
CREATE TYPE order_status AS ENUM (
  'AWAITING_OFFERS',
  'AWAITING_PAYMENT',
  'PREPARATION',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'RETURNED',
  'DISPUTED',
  -- Frontend Specific States (Added for Compatibility)
  'RETURN_REQUESTED',
  'RETURN_APPROVED',
  'REFUNDED',
  'RESOLVED'
);
CREATE TYPE actor_type AS ENUM ('SYSTEM', 'ADMIN', 'CUSTOMER', 'VENDOR');
CREATE TYPE doc_type AS ENUM ('CR', 'LICENSE', 'ID', 'IBAN', 'AUTH_LETTER');
```

### 4.2 جدول المستخدمين

```sql
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email             TEXT NOT NULL UNIQUE,
  phone             TEXT,
  password_hash     TEXT NOT NULL,
  role              user_role NOT NULL DEFAULT 'CUSTOMER',
  name              TEXT,
  email_verified_at TIMESTAMPTZ,
  otp_code          TEXT,
  otp_expires_at    TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
```

### 4.3 جدول المتاجر

```sql
CREATE TABLE stores (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  slug            TEXT UNIQUE,
  description     TEXT,
  category        TEXT,
  status          store_status NOT NULL DEFAULT 'PENDING_DOCUMENTS',
  license_expiry  DATE,
  balance         NUMERIC(14,2) NOT NULL DEFAULT 0,
  rating          NUMERIC(3,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_stores_owner ON stores(owner_id);
CREATE INDEX idx_stores_status ON stores(status);
```

### 4.4 مستندات المتجر (Vendor Onboarding)

```sql
CREATE TABLE store_documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id    UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  doc_type    doc_type NOT NULL,
  file_url    TEXT,
  status      TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  rejected_reason TEXT,
  expires_at  DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(store_id, doc_type)
);

CREATE INDEX idx_store_documents_store ON store_documents(store_id);
```

### 4.5 الطلبات

```sql
CREATE TABLE orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number    TEXT NOT NULL UNIQUE,
  customer_id     UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  store_id        UUID REFERENCES stores(id) ON DELETE SET NULL,
  status          order_status NOT NULL DEFAULT 'AWAITING_OFFERS',
  -- vehicle
  vehicle_make    TEXT NOT NULL,
  vehicle_model   TEXT NOT NULL,
  vehicle_year    SMALLINT NOT NULL,
  vin             TEXT,
  -- part
  part_name       TEXT NOT NULL,
  part_description TEXT,
  part_images     JSONB DEFAULT '[]',
  -- preferences
  condition_pref  TEXT, -- new | used
  warranty_preferred BOOLEAN DEFAULT false,
  -- financial (filled when offer accepted)
  total_amount    NUMERIC(14,2),
  offer_id        UUID,
  -- timestamps
  offers_deadline_at TIMESTAMPTZ,
  payment_deadline_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_store ON orders(store_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_order_number ON orders(order_number);
CREATE INDEX idx_orders_created ON orders(created_at DESC);
```

### 4.6 العروض

```sql
CREATE TABLE offers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  store_id      UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  unit_price    NUMERIC(14,2) NOT NULL,
  weight_kg     NUMERIC(8,2) NOT NULL,
  shipping_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  has_warranty  BOOLEAN NOT NULL DEFAULT false,
  delivery_days TEXT,
  condition     TEXT, -- new | used
  notes         TEXT,
  status        TEXT NOT NULL DEFAULT 'pending', -- pending | accepted | rejected
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_offers_order ON offers(order_id);
CREATE INDEX idx_offers_store ON offers(store_id);

-- ربط الطلب بالعرض المقبول (بعد إنشاء offers)
ALTER TABLE orders ADD CONSTRAINT fk_orders_accepted_offer
  FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE SET NULL;
```

### 4.7 Audit Logs (إلزامي)

```sql
CREATE TABLE audit_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id       UUID REFERENCES orders(id) ON DELETE SET NULL,
  action         TEXT NOT NULL, -- CREATE | UPDATE | STATUS_CHANGE | LOGIN | etc.
  entity         TEXT NOT NULL,
  actor_type     actor_type NOT NULL,
  actor_id       TEXT,
  actor_name     TEXT,
  previous_state TEXT,
  new_state      TEXT,
  reason         TEXT,
  metadata       JSONB,
  timestamp      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_order ON audit_logs(order_id);
CREATE INDEX idx_audit_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX idx_audit_actor ON audit_logs(actor_id);
```

### 4.8 الصفحات الثابتة (Terms, About, …)

```sql
CREATE TABLE static_pages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT NOT NULL UNIQUE,
  title_ar    TEXT,
  title_en    TEXT,
  content_ar  TEXT,
  content_en  TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO static_pages (slug, title_ar, title_en) VALUES
  ('about', 'من نحن', 'About Us'),
  ('how-we-work', 'كيف نعمل', 'How We Work'),
  ('terms', 'الشروط والأحكام', 'Terms & Conditions'),
  ('privacy', 'سياسة الخصوصية', 'Privacy Policy'),
  ('return-policy', 'سياسة الإرجاع', 'Return Policy'),
  ('contact', 'تواصل معنا', 'Contact Us');
```

### 4.9 دالة لتوليد رقم الطلب

```sql
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TEXT AS $$
DECLARE
  seq INT;
  yr  TEXT := to_char(now(), 'YY');
  mn  TEXT := to_char(now(), 'MM');
BEGIN
  SELECT (COUNT(*) + 1)::INT INTO seq FROM orders WHERE created_at >= date_trunc('month', now());
  RETURN 'ORD-' || yr || mn || '-' || lpad(seq::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;
```

### 4.10 (اختياري) RLS على Supabase

إذا استخدمت **Supabase Client** من الفرونت اند لاحقاً (مثلاً للقراءة فقط)، يمكنك تفعيل RLS.  
لباك اند NestJS يُوصى بالاتصال المباشر بـ Postgres عبر Prisma؛ عندها RLS قد لا يُستخدم لهذه المسارات.  
مثال للحماية حسب الدور:

```sql
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- مثال: المستخدم يرى طلباته فقط
CREATE POLICY orders_select_own ON orders
  FOR SELECT USING (auth.uid() = customer_id);
```

يمكن تأجيل تفاصيل RLS حسب اختيارك لـ Supabase Auth vs JWT من NestJS.

---

## 5️⃣ ربط Prisma بـ Supabase

في `backend/.env`:

```env
DATABASE_URL="postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres"
```

في `schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

بعد تطبيق الـ SQL أعلاه على Supabase، استخدم `prisma db pull` إن أردت توليد الـ schema من القاعدة، أو انسخ النماذج يدوياً من التصميم أعلاه ثم `prisma migrate dev`.

---

## 6️⃣ APIs المطلوبة لـ M1

### Auth

| Method | Endpoint | الوصف |
|--------|----------|--------|
| POST | `/auth/register/customer` | تسجيل عميل |
| POST | `/auth/register/vendor` | تسجيل تاجر (الخطوة الأولى) |
| POST | `/auth/login` | دخول (customer / vendor / admin) – يعيد JWT + role |
| POST | `/auth/refresh` | تحديث الـ Token |
| POST | `/auth/logout` | تسجيل الخروج |
| POST | `/auth/otp/send` | إرسال OTP (بريد أو واتساب) |
| POST | `/auth/otp/verify` | التحقق من OTP |
| POST | `/auth/forgot-password` | نسيان كلمة المرور |
| POST | `/auth/reset-password` | إعادة تعيين كلمة المرور |

### Vendor Onboarding

| Method | Endpoint | الوصف |
|--------|----------|--------|
| POST | `/stores/onboarding/documents` | رفع مستند (بديل: endpoint واحد لكل نوع) |
| GET | `/stores/me` | بيانات المتجر الحالي وحالة المستندات |
| PATCH | `/stores/onboarding` | تحديث بيانات المتجر أثناء التأهيل |

### Orders

| Method | Endpoint | الوصف |
|--------|----------|--------|
| GET | `/orders` | قائمة الطلبات (فلاتر: دور، حالة، تاريخ) |
| GET | `/orders/:id` | تفاصيل طلب |
| POST | `/orders` | إنشاء طلب (عميل) |
| PATCH | `/orders/:id/transition` | تغيير الحالة **عبر FSM فقط** |
| GET | `/orders/:id/timeline` | Timeline للتغييرات (من audit_logs) |

**ملاحظة**: لا يوجد `PATCH /orders/:id` يعدّل `status` مباشرة. الاعتماد فقط على `PATCH /orders/:id/transition` مع body مثل:

```json
{ "newStatus": "SHIPPED", "reason": "تم رفع بوليصة الشحن" }
```

### Audit Logs

| Method | Endpoint | الوصف |
|--------|----------|--------|
| GET | `/audit-logs` | قائمة السجلات (فلاتر: orderId، actor، تاريخ) |
| GET | `/audit-logs/order/:orderId` | سجل طلب معين |

### Static Pages

| Method | Endpoint | الوصف |
|--------|----------|--------|
| GET | `/static-pages` | قائمة الصفحات |
| GET | `/static-pages/:slug` | محتوى صفحة (مثل terms، about) |

---

## 7️⃣ ربط الفرونت اند بالباك اند

### 7.1 الملفات التي تحتاج استدعاء API

| الملف | الاستخدام الحالي | المطلوب |
|-------|------------------|---------|
| `LoginPage.tsx` | Simulate login | استدعاء `POST /auth/login` ثم `POST /auth/otp/verify` إن وُجد OTP |
| `CustomerRegister.tsx` | Simulate API | `POST /auth/register/customer` + OTP |
| `VendorRegister.tsx` | Simulate upload | `POST /auth/register/vendor` ثم onboarding APIs |
| `AdminLogin.tsx` | Mock login | `POST /auth/login` (admin) |
| `ForgotPassword.tsx` | Simulate | `POST /auth/forgot-password` |
| `ResetPassword.tsx` | Simulate | `POST /auth/reset-password` |
| `CreateOrderWizard` + `useCreateOrderStore` | `addOrder` محلي | `POST /orders` ثم إشعارات/تحديث قائمة الطلبات |
| `useOrderStore` | Mock orders، `transitionOrder` محلي | `GET /orders`، `GET /orders/:id`، `PATCH /orders/:id/transition` |
| `OrderControl.tsx` (Admin) | من `useOrderStore` | نفس الـ APIs أعلاه مع JWT Admin |
| `AdminOrderDetails.tsx` | `getOrder`، `transitionOrder`، `forceStatus` | `GET /orders/:id`، `PATCH /orders/:id/transition` |
| `AdminAuditLogs` | من `useAuditStore` | `GET /audit-logs` و `GET /audit-logs/order/:id` |
| `useAuditStore` | Mock logs | استبدال المصدر بـ API |
| `WaybillUploadModal` | `transitionOrder` محلي إلى SHIPPED | `PATCH /orders/:id/transition` مع `reason` + بيانات البوليصة إن وُجد |
| `MerchantOrders` | `transitionOrder` إلى DELIVERED | `PATCH /orders/:id/transition` |

### 7.2 إنشاء طبقة API في الفرونت اند

يُفضّل وجود ملف مركزي للـ API، مثلاً:

```
Frontend/
├── services/
│   ├── api/
│   │   ├── client.ts      # Axios/fetch instance + base URL + JWT
│   │   ├── auth.ts        # login, register, otp, forgot, reset
│   │   ├── orders.ts      # list, get, create, transition
│   │   └── audit.ts       # list, by order
│   └── ...
```

- **Base URL**: من `import.meta.env.VITE_API_URL` (مثلاً `http://localhost:3000`).
- إرفاق `Authorization: Bearer <token>` لجميع طلبات المسجّل.
- حفظ الـ token (والتحديث إن وُجد refresh) في الـ store أو ذاكرة مناسبة.

### 7.3 تخزين الجلسة والأدوار

- بعد `POST /auth/login` أو `verify`، حفظ `access_token` (و`refresh_token` إن وُجد) و`user.role`.
- توجيه الدخول حسب الدور: `customer` → لوحة العميل، `vendor` → لوحة التاجر، `admin` / `super_admin` / `support` → لوحة الأدمن.

---

## 8️⃣ ملخص الملفات التي تُنشأ vs التي تُربط

### تُنشأ (Backend)

- هيكل `backend/` كما في الفقرة 3.
- `schema.prisma` متوافق مع الجداول أعلاه.
- FSM، Audit، Order Status Guard، Auth، Orders، Audit-Logs، Static-Pages.

### تُربط (Frontend)

- **Auth**: `LoginPage`، `CustomerRegister`، `VendorRegister`، `AdminLogin`، `ForgotPassword`، `ResetPassword`، `OTPVerification`.
- **Orders**: `CreateOrderWizard`، `useCreateOrderStore`، `useOrderStore`، `OrderControl`، `AdminOrderDetails`، `MerchantOrders`، `WaybillUploadModal`.
- **Audit**: `useAuditStore`، `AdminAuditLogs`.
- **ثابت**: صفحات مثل Terms، About يمكن جلبها من `GET /static-pages/:slug` إن وُجدت واجهات لها.

---

## 9️⃣ خطوات عملية لبدء M1

1. إنشاء مشروع Supabase والحصول على Connection string.
2. تشغيل الـ SQL في الفقرة 4 داخل Supabase.
3. إعداد مشروع NestJS + Prisma وربطها بـ Supabase.
4. تنفيذ Auth (تسجيل، دخول، OTP، forgot/reset) ووحدة Users.
5. تنفيذ Orders مع FSM + Audit + Guard.
6. تنفيذ Audit Logs API وواجهة Static Pages.
7. إضافة طبقة `services/api` في الفرونت اند وربط المسارات والـ stores أعلاه بالـ APIs.
8. اختبار تدفق: تسجيل → إنشاء طلب → تغيير حالة من أدمن/تاجر → مراجعة Audit Log.

---

## 🔟 ملخص حرج

| البند | الإلزام |
|-------|---------|
| جميع تغييرات `order.status` عبر FSM فقط | ✅ إلزامي |
| Audit log لكل تغيير حالة | ✅ إلزامي |
| Guard يمنع تعديل `status` خارج FSM | ✅ إلزامي |
| JWT + RBAC لأدوار Admin / Vendor / Customer | ✅ إلزامي |
| SQL في Supabase كما هو موضح أعلاه | للتجهيز والسكema الأولي |
| ربط الفرونت اند بالـ APIs عبر طبقة موحدة | موصى به لـ M1 |

بمجرد إكمال هذه النقاط تكون البيئة جاهزة لتنفيذ **الباك اند الكامل** لاحقاً (M2: أتمتة، متاجر، عملاء؛ M3: Stripe، نزاعات، فواتير؛ إلخ) مع الحفاظ على نفس الـ FSM والـ Audit والـ Guard.

---

## 1️⃣1 إعداد البيئة (Backend)

### .env.example

```env
NODE_ENV=development
PORT=3000

# Supabase (PostgreSQL)
DATABASE_URL="postgresql://postgres:PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres"

# JWT
JWT_SECRET=your-jwt-secret-min-32-chars
JWT_REFRESH_SECRET=your-refresh-secret
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# CORS (Frontend)
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000

# OTP (اختياري في M1 – Mock أولاً)
# TWILIO_ACCOUNT_SID=
# TWILIO_AUTH_TOKEN=
# SENDGRID_API_KEY=
```

### توافق حالات الطلب (Frontend ↔ Backend)

الفرونت اند (`Badge` / `useOrderStore`) يستخدم `StatusType`. الـ API يعيد ويقبل القيم نفسها كنص:

| Frontend `StatusType` | Backend `order_status` | ملاحظة |
|-----------------------|------------------------|--------|
| `AWAITING_OFFERS`     | `AWAITING_OFFERS`      | |
| `AWAITING_PAYMENT`    | `AWAITING_PAYMENT`     | |
| `PREPARATION`         | `PREPARATION`          | |
| `SHIPPED`             | `SHIPPED`              | |
| `DELIVERED`           | `DELIVERED`            | |
| `COMPLETED`           | `COMPLETED`            | |
| `CANCELLED`           | `CANCELLED`            | |
| `RETURNED`            | `RETURNED`             | |
| `DISPUTED`            | `DISPUTED`             | |

في `PATCH /orders/:id/transition` أرسل `newStatus` بهذه القيم بالضبط (مثل `"SHIPPED"`).  
الفرونت اند يستخدم أيضاً `REFUNDED`، `RETURN_REQUESTED`، `RETURN_APPROVED`، `RESOLVED`؛ في M1 يمكن اعتماد الـ 9 حالات الأساسية فقط ومعالجة الباقي لاحقاً أو تحويلها داخلياً.

---

## 1️⃣2 ملخص Store → API (للمطور)

| Store | الدوال المستخدمة | API المقابل |
|-------|------------------|-------------|
| `useOrderStore` | `addOrder` | `POST /orders` |
| | `transitionOrder` | `PATCH /orders/:id/transition` |
| | `getOrder` / قائمة | `GET /orders`, `GET /orders/:id` |
| `useCreateOrderStore` | `submitOrder` | من الويزارد → `POST /orders` ثم تحديث `useOrderStore` |
| `useAuditStore` | `logAction` | يُستبدل بالكامل من الباك اند؛ القراءة من `GET /audit-logs` |
| | `getLogsByOrderId` | `GET /audit-logs/order/:orderId` |
| Auth (مختلفة الصفحات) | login / register / OTP | `POST /auth/*` |
| `useAdminStore` | `loginAdmin` | `POST /auth/login` مع تحديد admin |
| `useVendorStore` | رفع مستندات، حالة المتجر | `POST /stores/onboarding/documents`, `GET /stores/me` |

**ملاحظة**: `actor_type` في Audit يستخدم في الـ API القيم: `SYSTEM` | `ADMIN` | `CUSTOMER` | `VENDOR` (أحرف كبيرة). الفرونت اند يعرض "Admin", "Vendor" إلخ – يمكن التحويل عند العرض فقط.

---

## 📚 مصادر المستند

- `README.md`: نطاق M1، FSM، Audit، Guard، هيكل المشروع، Prisma schema.
- `ADMIN_PANEL_SPEC.md`، `VENDOR_PANEL_SPEC.md`، `CUSTOMER_PANEL_SPEC.md`: الصفحات والصلاحيات.
- `FRONTEND_CLIENT_ANALYSIS.md`: الـ Flow، الـ Data Types، التوصيات.
- مجلد `Frontend/`: `App.tsx`، `stores/*`، مكونات Auth و Orders و Admin (مثل `OrderControl`، `AdminOrderDetails`، `AdminAuditLogs`، `CreateOrderWizard`).
- ملاحظات المشروع في `notes for project/` (مرجع للمواصفات؛ المحتوى التفصيلي من الـ SPECs و README).

---

## 1️⃣3 التحقق والمطابقة مع المواصفات (Validation Analysis)

بناءً على تحليل `notes for project` و `ADMIN_PANEL_SPEC.md` و `useOrderStore.ts`، تم التحقق من النقاط التالية:

### 1. مطابقة حالات الطلب (FSM)
- **الفرونت اند**: يستخدم 13 حالة (بما في ذلك حالات المرتجعات التفصيلية مثل `RETURN_REQUESTED`).
- **الباك اند**: تم تحديث `order_status` ENUM ليشمل جميع حالات الفرونت اند لضمان عدم حدوث أخطاء عند الربط.
- **التوافق**: `TRANSITION_RULES` في الباك اند يجب أن تطابق القواعد الموجودة في `useOrderStore.ts`.

### 2. هيكلة بيانات الورشه والسيارة
- **الفرونت اند**: يستخدم كائنات مبسطة (`car`, `part`).
- **الباك اند**: يستخدم هيكلة مفصلة (`vehicle_make`, `vehicle_model`, `vehicle_year`, `part_name`).
- **الحل**: عند استقبال `POST /orders`، يجب على الباك اند تفكيك نص `car` (مثلاً "Toyota Camry 2023") إلى حقول منفصلة أو استقبالها منفصلة من الفرونت اند (يُفضل تحديث الـ Order Wizard لإرسالها مفصّلة). حالياً الـ Wizard يرسل `car` كنص، لذا سيقوم الباك اند بمعالجة النص مؤقتاً أو تخزينه كما هو في حقل إضافي إذا لزم الأمر، لكن الافضل هو التخزين المفصل.

### 3. المتطلبات الحرجة (Critical Requirements)
- **RTL**: التصميم يدعم العربية، والباك اند يدعم UTF-8 وحقول `_ar` / `_en`.
- **License Expiry**: الجدول `stores` يحتوي على `license_expiry` لدعم التنبيهات المطلوبة في الـ Notes.
- **Dispute Locking**: حقل `status` في الطلبات يدعم `DISPUTED` مما سيسمح بتنفيذ منطق "تجميد الأموال" في الباك اند.

### 4. الخلاصة
الملف الحالي يغطي كافة متطلبات M1 المذكورة في الملاحظات وملفات الـ Spec، مع التركيز على الأساسيات (Auth, Orders FSM, Admin Dashboard foundation).
