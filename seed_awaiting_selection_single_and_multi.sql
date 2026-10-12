-- =====================================================================
-- Seed: 6 طلبات — AWAITING_SELECTION
-- شغّل في Supabase SQL Editor (مشروع yhasbbmieqcgyjktgyro / دور postgres)
-- تاريخ السياق: 2026-08-06 — كل التواريخ نسبية لـ NOW() عند التشغيل في SQL Editor
-- (created_at / offers_stop_at / reveal / selection_deadline تتحدّث تلقائياً حسب يوم التشغيل)
-- =====================================================================
-- ما الذي يُنشأ؟
--   1) ORD-TEST-AS-SINGLE    → طلب مفرد | BMW X6 2023 | مساعد أمامي + عرض
--   2) ORD-TEST-AS-SINGLE-2  → طلب مفرد | Toyota Camry 2019 | دينمو + عرض
--   3) ORD-TEST-AS-SINGLE-3  → طلب مفرد | Hyundai Elantra 2020 | حساس مكيف + عرض
--   4) ORD-TEST-AS-MULTI     → طلب متعدد (قطعتين) | BMW X6 2021 | حساس مكيف + دينمو
--   5) ORD-TEST-AS-MULTI-2   → طلب متعدد (قطعتين) | Mercedes C200 2018 | مساعد أمامي + دينمو
--   6) ORD-TEST-AS-MULTI-3   → طلب متعدد (قطعتين) | Nissan Altima 2020 | حساس مكيف + مساعد أمامي
--
-- الحالة لكل الطلبات: AWAITING_SELECTION
--   • reveal_offers_at        ماضٍ (العروض ظاهرة للعميل)
--   • offers_stop_at          ماضٍ (انتهى جمع العروض)
--   • selection_deadline_at   مستقبلي (~21 ساعة) — SLA اختيار العرض 24س
--   • offer_id / accepted     NULL (لم يُقبل عرض بعد)
--
-- حسابات تُحل ديناميكياً عند التشغيل (لا تعتمد على UUID قديم):
--   عميل   masdweq346@gmail.com  (+966576835475)  — Mohamed_essam / CUSTOMER / ACTIVE
--   تاجر   joodelyad@gmail.com   (+966589865279)  — mohamed_essam / VENDOR
--   متجر   Merchant_Kit (ACTIVE) — يُحل أولاً بمالك joodelyad@gmail.com ثم بالاسم
--
-- تم التحقق من DB بعد تصفير النظام (2026-08-06)
-- الصور = روابط عامة فعلية من Storage (marketplace-uploads / offer-attachments)
-- إعادة التشغيل آمنة: يحذف الطلبات السابقة بنفس order_number ثم يعيد إنشاءها
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0) تنظيف تشغيل سابق
-- ---------------------------------------------------------------------
DO $cleanup$
DECLARE
  order_nums CONSTANT TEXT[] := ARRAY[
    'ORD-TEST-AS-SINGLE',
    'ORD-TEST-AS-SINGLE-2',
    'ORD-TEST-AS-SINGLE-3',
    'ORD-TEST-AS-MULTI',
    'ORD-TEST-AS-MULTI-2',
    'ORD-TEST-AS-MULTI-3'
  ];
BEGIN
  UPDATE offers o
  SET cart_shipment_id = NULL,
      shipped_from_cart = false,
      shipped_from_cart_at = NULL
  FROM orders ord
  WHERE o.order_id = ord.id
    AND ord.order_number = ANY(order_nums);

  DELETE FROM wallet_transactions wt
  WHERE wt.payment_id IN (
    SELECT pt.id FROM payment_transactions pt
    JOIN orders ord ON ord.id = pt.order_id
    WHERE ord.order_number = ANY(order_nums)
  )
  OR wt.escrow_id IN (
    SELECT et.id FROM escrow_transactions et
    JOIN orders ord ON ord.id = et.order_id
    WHERE ord.order_number = ANY(order_nums)
  );

  DELETE FROM escrow_transactions et
  USING orders ord
  WHERE et.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM invoices inv
  USING orders ord
  WHERE inv.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM payment_transactions pt
  USING orders ord
  WHERE pt.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM shipment_status_logs ssl
  USING shipments sh, orders ord
  WHERE ssl.shipment_id = sh.id
    AND sh.order_id = ord.id
    AND ord.order_number = ANY(order_nums);

  DELETE FROM shipments sh
  USING orders ord
  WHERE sh.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM shipping_waybills sw
  USING orders ord
  WHERE sw.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM case_messages cm
  WHERE cm.case_id IN (
    SELECT r.id FROM returns r
    JOIN orders ord ON ord.id = r.order_id
    WHERE ord.order_number = ANY(order_nums)
  )
  OR cm.case_id IN (
    SELECT d.id FROM disputes d
    JOIN orders ord ON ord.id = d.order_id
    WHERE ord.order_number = ANY(order_nums)
  );

  DELETE FROM returns r
  USING orders ord
  WHERE r.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM disputes d
  USING orders ord
  WHERE d.order_id = ord.id AND ord.order_number = ANY(order_nums);

  UPDATE violations v
  SET order_id = NULL
  FROM orders ord
  WHERE v.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM verification_documents vd
  USING orders ord
  WHERE vd.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM verification_tasks vt
  USING orders ord
  WHERE vt.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM order_chat_messages ocm
  USING order_chats oc, orders ord
  WHERE ocm.chat_id = oc.id
    AND oc.order_id = ord.id
    AND ord.order_number = ANY(order_nums);

  DELETE FROM order_chats oc
  USING orders ord
  WHERE oc.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM order_shipping_addresses osa
  USING orders ord
  WHERE osa.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM reviews rev
  USING orders ord
  WHERE rev.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM audit_logs al
  USING orders ord
  WHERE al.order_id = ord.id AND ord.order_number = ANY(order_nums);

  -- فصل قبول العرض ثم حذف العروض/القطع صراحةً (آمن بعد تصفير النظام)
  UPDATE orders
  SET offer_id = NULL
  WHERE order_number = ANY(order_nums);

  DELETE FROM offer_rejections orej
  USING offers o, orders ord
  WHERE orej.offer_id = o.id
    AND o.order_id = ord.id
    AND ord.order_number = ANY(order_nums);

  DELETE FROM offers o
  USING orders ord
  WHERE o.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM order_parts op
  USING orders ord
  WHERE op.order_id = ord.id AND ord.order_number = ANY(order_nums);

  DELETE FROM orders
  WHERE order_number = ANY(order_nums);
END $cleanup$;

-- ---------------------------------------------------------------------
-- 1) حل العميل + متجر Merchant_Kit ديناميكياً (بالايميل أولاً بعد التصفير)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS seed_as_ctx;
CREATE TEMP TABLE seed_as_ctx (
  customer_id uuid NOT NULL,
  store_id uuid NOT NULL,
  customer_email text,
  store_name text,
  vendor_user_id uuid
);

DO $$
DECLARE
  v_customer_id uuid;
  v_customer_email text;
  v_customer_status text;
  v_store_id uuid;
  v_store_name text;
  v_store_status text;
  v_vendor_id uuid;
  detail text := '';
BEGIN
  -- عميل: بالإيميل أولاً، ثم بالهاتف إن لزم
  SELECT u.id, u.email, u.status::text
  INTO v_customer_id, v_customer_email, v_customer_status
  FROM users u
  WHERE lower(u.email) = lower('masdweq346@gmail.com')
    AND upper(u.role::text) = 'CUSTOMER'
  ORDER BY CASE WHEN upper(u.status::text) = 'ACTIVE' THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    SELECT u.id, u.email, u.status::text
    INTO v_customer_id, v_customer_email, v_customer_status
    FROM users u
    WHERE regexp_replace(coalesce(u.phone, ''), '\D', '', 'g') LIKE '%576835475'
      AND upper(u.role::text) = 'CUSTOMER'
    ORDER BY CASE WHEN upper(u.status::text) = 'ACTIVE' THEN 0 ELSE 1 END
    LIMIT 1;
  END IF;

  IF v_customer_id IS NULL THEN
    detail := detail || E'\n- عميل CUSTOMER غير موجود (masdweq346@gmail.com / +966576835475)';
  ELSIF upper(coalesce(v_customer_status, '')) <> 'ACTIVE' THEN
    detail := detail || format(
      E'\n- عميل %s موجود لكن status=%s (مطلوب ACTIVE)',
      coalesce(v_customer_email, 'masdweq346@gmail.com'),
      coalesce(v_customer_status, 'NULL')
    );
  END IF;

  -- متجر: أولاً بمالك joodelyad@gmail.com (الأوثق بعد التصفير)، ثم بالاسم Merchant_Kit
  SELECT s.id, s.name, s.status::text, s.owner_id
  INTO v_store_id, v_store_name, v_store_status, v_vendor_id
  FROM stores s
  JOIN users vu ON vu.id = s.owner_id
  WHERE lower(vu.email) = lower('joodelyad@gmail.com')
    AND upper(vu.role::text) = 'VENDOR'
  ORDER BY CASE WHEN upper(s.status::text) = 'ACTIVE' THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_store_id IS NULL THEN
    SELECT s.id, s.name, s.status::text, s.owner_id
    INTO v_store_id, v_store_name, v_store_status, v_vendor_id
    FROM stores s
    WHERE lower(replace(replace(s.name, ' ', ''), '_', '')) IN ('merchantkit', 'mrechantkit')
       OR s.name ILIKE '%merchant%kit%'
    ORDER BY
      CASE WHEN lower(replace(replace(s.name, ' ', ''), '_', '')) = 'merchantkit' THEN 0 ELSE 1 END,
      CASE WHEN upper(s.status::text) = 'ACTIVE' THEN 0 ELSE 1 END
    LIMIT 1;
  END IF;

  IF v_store_id IS NULL THEN
    detail := detail || E'\n- متجر Merchant_Kit غير موجود (ولا متجر لمالك joodelyad@gmail.com)';
  ELSIF upper(coalesce(v_store_status, '')) <> 'ACTIVE' THEN
    detail := detail || format(
      E'\n- متجر %s موجود لكن status=%s (مطلوب ACTIVE)',
      coalesce(v_store_name, 'Merchant_Kit'),
      coalesce(v_store_status, 'NULL')
    );
  END IF;

  IF detail <> '' THEN
    RAISE EXCEPTION 'متطلبات السيد غير متوفرة:%', detail;
  END IF;

  INSERT INTO seed_as_ctx (customer_id, store_id, customer_email, store_name, vendor_user_id)
  VALUES (v_customer_id, v_store_id, v_customer_email, v_store_name, v_vendor_id);

  RAISE NOTICE 'Seed AS ctx: customer=% (%) store=% (%) vendor=%',
    v_customer_email, v_customer_id, v_store_name, v_store_id, v_vendor_id;
END $$;

-- =============================================================================
-- الطلب 1 — مفرد (single / separate) | BMW X6 2023 | مساعد أمامي
-- مستوحى من ORD-2607-00002 + عروض حقيقية بنمط النظام
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000001',
  'ORD-TEST-AS-SINGLE',
  (SELECT customer_id FROM seed_as_ctx),
  NULL,
  'AWAITING_SELECTION',
  'BMW', 'X6', 2023, 'VIN-TEST-AS-SINGLE-2026',
  'مساعد أمامي',
  'طلب اختبار حقيقي — مساعد أمامي مستعمل لـ BMW X6 2023.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/a901e830-dfcc-4aee-b331-694b433392bb/orders/parts/6o9pko9zf/1784997432707_th7b9a.PNG"]'::jsonb,
  'used', true, 'single', 'separate',
  NOW() - INTERVAL '2 hours 30 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '16 hours 30 minutes',
  NOW() + INTERVAL '21 hours 30 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 15 minutes',
  NOW() - INTERVAL '2 hours 30 minutes'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES (
  'b1111111-29a1-4111-8111-000000000001',
  'a1111111-29a1-4111-8111-000000000001',
  'مساعد أمامي',
  'مساعد أمامي أصلي — BMW X6 2023',
  'يفضّل مستعمل بحالة نظيفة مع ضمان شهر على الأقل',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/a901e830-dfcc-4aee-b331-694b433392bb/orders/parts/6o9pko9zf/1784997432707_th7b9a.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 15 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 15 minutes'
);

-- عرض pending من متجر Merchant_kit
INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES
(
  'c1111111-29a1-4111-8111-000000000101', 'OFR-TEST-AS-S01',
  'a1111111-29a1-4111-8111-000000000001', 'b1111111-29a1-4111-8111-000000000001',
  (SELECT store_id FROM seed_as_ctx),
  850.00, 12.00, 90.00, true, '1month', 'd3_5', 'used_clean', 'standard',
  'مساعد أمامي مستعمل مفحوص — Merchant_kit',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.026829251412919475.png',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 15 minutes', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 15 minutes'
);

-- =============================================================================
-- الطلب 1ب — مفرد | Toyota Camry 2019 | دينمو
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000003',
  'ORD-TEST-AS-SINGLE-2',
  (SELECT customer_id FROM seed_as_ctx),
  NULL,
  'AWAITING_SELECTION',
  'Toyota', 'Camry', 2019, 'VIN-TEST-AS-SINGLE2-2026',
  'دينمو',
  'طلب اختبار حقيقي — دينمو / مولد كهرباء مستعمل لـ Toyota Camry 2019.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/mt2nsjij4/1785089823969_vhervh.PNG"]'::jsonb,
  'used', true, 'single', 'separate',
  NOW() - INTERVAL '1 hour 45 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '17 hours',
  NOW() + INTERVAL '22 hours 15 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes',
  NOW() - INTERVAL '1 hour 45 minutes'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES (
  'b1111111-29a1-4111-8111-000000000003',
  'a1111111-29a1-4111-8111-000000000003',
  'دينمو',
  'دينمو أصلي — Toyota Camry 2019',
  'يفضّل مستعمل مفحوص مع ضمان 3 أشهر',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/mt2nsjij4/1785089823969_vhervh.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes'
);

INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES
(
  'c1111111-29a1-4111-8111-000000000103', 'OFR-TEST-AS-S02',
  'a1111111-29a1-4111-8111-000000000003', 'b1111111-29a1-4111-8111-000000000003',
  (SELECT store_id FROM seed_as_ctx),
  920.00, 9.00, 95.00, true, '3months', 'd3_5', 'used_clean', 'standard',
  'دينمو مستعمل مفحوص — Merchant_kit',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.9692835320467281.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 30 minutes', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 10 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 30 minutes'
);

-- =============================================================================
-- الطلب 1ج — مفرد | Hyundai Elantra 2020 | حساس مكيف
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000004',
  'ORD-TEST-AS-SINGLE-3',
  (SELECT customer_id FROM seed_as_ctx),
  NULL,
  'AWAITING_SELECTION',
  'Hyundai', 'Elantra', 2020, 'VIN-TEST-AS-SINGLE3-2026',
  'حساس مكيف',
  'طلب اختبار حقيقي — حساس مكيف مستعمل لـ Hyundai Elantra 2020.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG"]'::jsonb,
  'used', true, 'single', 'separate',
  NOW() - INTERVAL '4 hours',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '15 hours 45 minutes',
  NOW() + INTERVAL '19 hours 50 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '8 hours 50 minutes',
  NOW() - INTERVAL '4 hours'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES (
  'b1111111-29a1-4111-8111-000000000004',
  'a1111111-29a1-4111-8111-000000000004',
  'حساس مكيف',
  'حساس مكيف أصلي — Hyundai Elantra 2020',
  'يفضّل مستعمل بحالة جيدة مع ضمان شهر',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '8 hours 50 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '8 hours 50 minutes'
);

INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES
(
  'c1111111-29a1-4111-8111-000000000104', 'OFR-TEST-AS-S03',
  'a1111111-29a1-4111-8111-000000000004', 'b1111111-29a1-4111-8111-000000000004',
  (SELECT store_id FROM seed_as_ctx),
  185.00, 0.70, 40.00, true, '1month', 'd1_3', 'used_clean', 'standard',
  'حساس مكيف مستعمل — Merchant_kit',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.5117265946420609.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '9 hours 40 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours'
);

-- =============================================================================
-- الطلب 2 — متعدد (multiple / combined) | BMW X6 2021 | قطعتان
-- مستوحى من ORD-2607-00003 (حساس مكيف + دينمو) بصور حقيقية من Storage
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000002',
  'ORD-TEST-AS-MULTI',
  (SELECT customer_id FROM seed_as_ctx),
  NULL,
  'AWAITING_SELECTION',
  'BMW', 'X6', 2021, 'VIN-TEST-AS-MULTI-2026',
  'طلب تجميع قطع مستعملة',
  'طلب اختبار متعدد — قطعتان (حساس مكيف + دينمو) — شحن تجميعي combined.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/mt2nsjij4/1785089823969_vhervh.PNG"]'::jsonb,
  'used', true, 'multiple', 'combined',
  NOW() - INTERVAL '3 hours 15 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '16 hours',
  NOW() + INTERVAL '20 hours 45 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '9 hours 30 minutes',
  NOW() - INTERVAL '3 hours 15 minutes'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES
(
  'b1111111-29a1-4111-8111-000000000201',
  'a1111111-29a1-4111-8111-000000000002',
  'حساس مكيف',
  'حساس مكيف — BMW X6 2021',
  'يفضّل أصلي مستعمل بحالة جيدة',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '9 hours 30 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '9 hours 30 minutes'
),
(
  'b1111111-29a1-4111-8111-000000000202',
  'a1111111-29a1-4111-8111-000000000002',
  'دينمو',
  'دينمو / مولد كهرباء — BMW X6 2021',
  'مستعمل مفحوص — يفضّل ضمان شهر',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/mt2nsjij4/1785089823969_vhervh.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '9 hours 30 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '9 hours 30 minutes'
);

-- عرض لكل قطعة (متجر Merchant_kit — شحن تجميعي combined)
INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES
(
  'c1111111-29a1-4111-8111-000000000201', 'OFR-TEST-AS-M01',
  'a1111111-29a1-4111-8111-000000000002', 'b1111111-29a1-4111-8111-000000000201',
  (SELECT store_id FROM seed_as_ctx),
  220.00, 0.80, 45.00, true, '1month', 'd1_3', 'used_clean', 'standard',
  'حساس مكيف مستعمل — جاهز للشحن',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.5117265946420609.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 45 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours'
),
(
  'c1111111-29a1-4111-8111-000000000202', 'OFR-TEST-AS-M02',
  'a1111111-29a1-4111-8111-000000000002', 'b1111111-29a1-4111-8111-000000000202',
  (SELECT store_id FROM seed_as_ctx),
  680.00, 8.50, 90.00, true, '3months', 'd3_5', 'used_clean', 'standard',
  'دينمو مستعمل مفحوص',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.9692835320467281.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 5 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes'
);

-- =============================================================================
-- الطلب 5 — متعدد (multiple / combined) | Mercedes C200 2018 | قطعتان
-- مساعد أمامي + دينمو
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000005',
  'ORD-TEST-AS-MULTI-2',
  (SELECT customer_id FROM seed_as_ctx),
  NULL,
  'AWAITING_SELECTION',
  'Mercedes', 'C200', 2018, 'VIN-TEST-AS-MULTI2-2026',
  'طلب تجميع قطع مستعملة',
  'طلب اختبار متعدد 2 — قطعتان (مساعد أمامي + دينمو) — شحن تجميعي combined.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/a901e830-dfcc-4aee-b331-694b433392bb/orders/parts/6o9pko9zf/1784997432707_th7b9a.PNG"]'::jsonb,
  'used', true, 'multiple', 'combined',
  NOW() - INTERVAL '2 hours 50 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '15 hours 45 minutes',
  NOW() + INTERVAL '21 hours 10 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 5 minutes',
  NOW() - INTERVAL '2 hours 50 minutes'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES
(
  'b1111111-29a1-4111-8111-000000000301',
  'a1111111-29a1-4111-8111-000000000005',
  'مساعد أمامي',
  'مساعد أمامي أصلي — Mercedes C200 2018',
  'يفضّل مستعمل بحالة نظيفة مع ضمان شهر',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/a901e830-dfcc-4aee-b331-694b433392bb/orders/parts/6o9pko9zf/1784997432707_th7b9a.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 5 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 5 minutes'
),
(
  'b1111111-29a1-4111-8111-000000000302',
  'a1111111-29a1-4111-8111-000000000005',
  'دينمو',
  'دينمو / مولد كهرباء — Mercedes C200 2018',
  'مستعمل مفحوص — يفضّل ضمان 3 أشهر',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/mt2nsjij4/1785089823969_vhervh.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 5 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 5 minutes'
);

INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES
(
  'c1111111-29a1-4111-8111-000000000301', 'OFR-TEST-AS-M03',
  'a1111111-29a1-4111-8111-000000000005', 'b1111111-29a1-4111-8111-000000000301',
  (SELECT store_id FROM seed_as_ctx),
  310.00, 4.20, 55.00, true, '1month', 'd1_3', 'used_clean', 'standard',
  'مساعد أمامي مستعمل — Mercedes C200',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.5117265946420609.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 15 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes'
),
(
  'c1111111-29a1-4111-8111-000000000302', 'OFR-TEST-AS-M04',
  'a1111111-29a1-4111-8111-000000000005', 'b1111111-29a1-4111-8111-000000000302',
  (SELECT store_id FROM seed_as_ctx),
  720.00, 9.00, 95.00, true, '3months', 'd3_5', 'used_clean', 'standard',
  'دينمو مستعمل مفحوص — Mercedes C200',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.9692835320467281.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 35 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours'
);

-- =============================================================================
-- الطلب 6 — متعدد (multiple / combined) | Nissan Altima 2020 | قطعتان
-- حساس مكيف + مساعد أمامي
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000006',
  'ORD-TEST-AS-MULTI-3',
  (SELECT customer_id FROM seed_as_ctx),
  NULL,
  'AWAITING_SELECTION',
  'Nissan', 'Altima', 2020, 'VIN-TEST-AS-MULTI3-2026',
  'طلب تجميع قطع مستعملة',
  'طلب اختبار متعدد 3 — قطعتان (حساس مكيف + مساعد أمامي) — شحن تجميعي combined.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG"]'::jsonb,
  'used', true, 'multiple', 'combined',
  NOW() - INTERVAL '1 hour 55 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '16 hours 10 minutes',
  NOW() + INTERVAL '22 hours 5 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes',
  NOW() - INTERVAL '1 hour 55 minutes'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES
(
  'b1111111-29a1-4111-8111-000000000401',
  'a1111111-29a1-4111-8111-000000000006',
  'حساس مكيف',
  'حساس مكيف — Nissan Altima 2020',
  'يفضّل أصلي مستعمل بحالة جيدة',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes'
),
(
  'b1111111-29a1-4111-8111-000000000402',
  'a1111111-29a1-4111-8111-000000000006',
  'مساعد أمامي',
  'مساعد أمامي — Nissan Altima 2020',
  'مستعمل نظيف — ضمان شهر مفضّل',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/a901e830-dfcc-4aee-b331-694b433392bb/orders/parts/6o9pko9zf/1784997432707_th7b9a.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes'
);

INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES
(
  'c1111111-29a1-4111-8111-000000000401', 'OFR-TEST-AS-M05',
  'a1111111-29a1-4111-8111-000000000006', 'b1111111-29a1-4111-8111-000000000401',
  (SELECT store_id FROM seed_as_ctx),
  195.00, 0.75, 42.00, true, '1month', 'd1_3', 'used_clean', 'standard',
  'حساس مكيف مستعمل — Nissan Altima',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.5117265946420609.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 30 minutes', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 5 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 30 minutes'
),
(
  'c1111111-29a1-4111-8111-000000000402', 'OFR-TEST-AS-M06',
  'a1111111-29a1-4111-8111-000000000006', 'b1111111-29a1-4111-8111-000000000402',
  (SELECT store_id FROM seed_as_ctx),
  265.00, 3.80, 50.00, true, '1month', 'd1_3', 'used_clean', 'standard',
  'مساعد أمامي مستعمل — Nissan Altima',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.9692835320467281.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 50 minutes', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 20 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 50 minutes'
);

-- ---------------------------------------------------------------------
-- سجل تدقيق (CREATE → AWAITING_SELECTION) مثل مسار النظام الحقيقي
-- ---------------------------------------------------------------------
INSERT INTO audit_logs (
  order_id, action, entity, actor_type, actor_id, actor_name,
  previous_state, new_state, reason, metadata, timestamp
) VALUES
(
  'a1111111-29a1-4111-8111-000000000001',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب مفرد AWAITING_SELECTION',
  '{"requestType":"single","shippingType":"separate","partsCount":1,"conditionPref":"used","seed":"ORD-TEST-AS-SINGLE"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 15 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000001',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — عروض جاهزة للاختيار',
  '{"offersCount":1}'::jsonb,
  NOW() - INTERVAL '2 hours 30 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000003',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب مفرد 2 AWAITING_SELECTION',
  '{"requestType":"single","shippingType":"separate","partsCount":1,"conditionPref":"used","seed":"ORD-TEST-AS-SINGLE-2"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000003',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — عروض جاهزة للاختيار',
  '{"offersCount":1}'::jsonb,
  NOW() - INTERVAL '1 hour 45 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000004',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب مفرد 3 AWAITING_SELECTION',
  '{"requestType":"single","shippingType":"separate","partsCount":1,"conditionPref":"used","seed":"ORD-TEST-AS-SINGLE-3"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '8 hours 50 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000004',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — عروض جاهزة للاختيار',
  '{"offersCount":1}'::jsonb,
  NOW() - INTERVAL '4 hours'
),
(
  'a1111111-29a1-4111-8111-000000000002',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب متعدد AWAITING_SELECTION',
  '{"requestType":"multiple","shippingType":"combined","partsCount":2,"conditionPref":"used","seed":"ORD-TEST-AS-MULTI"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '9 hours 30 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000002',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — طلب مجمّع قطعتين',
  '{"offersCount":2,"partsCount":2}'::jsonb,
  NOW() - INTERVAL '3 hours 15 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000005',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب متعدد 2 AWAITING_SELECTION',
  '{"requestType":"multiple","shippingType":"combined","partsCount":2,"conditionPref":"used","seed":"ORD-TEST-AS-MULTI-2"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 5 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000005',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — طلب مجمّع قطعتين (MULTI-2)',
  '{"offersCount":2,"partsCount":2}'::jsonb,
  NOW() - INTERVAL '2 hours 50 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000006',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب متعدد 3 AWAITING_SELECTION',
  '{"requestType":"multiple","shippingType":"combined","partsCount":2,"conditionPref":"used","seed":"ORD-TEST-AS-MULTI-3"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000006',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — طلب مجمّع قطعتين (MULTI-3)',
  '{"offersCount":2,"partsCount":2}'::jsonb,
  NOW() - INTERVAL '1 hour 55 minutes'
);

COMMIT;

-- ---------------------------------------------------------------------
-- ملخص بعد التشغيل — انسخ النتائج للتحقق
-- ---------------------------------------------------------------------
SELECT
  o.order_number,
  o.status,
  u.email AS customer_email,
  u.name AS customer_name,
  o.vehicle_make || ' ' || o.vehicle_model || ' ' || o.vehicle_year::text AS vehicle,
  o.request_type,
  o.shipping_type,
  o.condition_pref,
  (SELECT COUNT(*) FROM order_parts p WHERE p.order_id = o.id) AS parts_count,
  (SELECT COUNT(*) FROM offers f WHERE f.order_id = o.id AND f.status = 'pending') AS pending_offers,
  o.created_at,
  o.reveal_offers_at,
  o.selection_deadline_at,
  o.part_images
FROM orders o
JOIN users u ON u.id = o.customer_id
WHERE o.order_number IN (
  'ORD-TEST-AS-SINGLE',
  'ORD-TEST-AS-SINGLE-2',
  'ORD-TEST-AS-SINGLE-3',
  'ORD-TEST-AS-MULTI',
  'ORD-TEST-AS-MULTI-2',
  'ORD-TEST-AS-MULTI-3'
)
ORDER BY o.order_number;

SELECT
  o.order_number,
  op.name AS part_name,
  op.images AS part_images,
  off.offer_number,
  s.name AS store_name,
  vu.email AS vendor_email,
  off.unit_price,
  off.shipping_cost,
  off.condition,
  off.warranty_duration,
  off.delivery_days,
  off.offer_image,
  off.status
FROM offers off
JOIN orders o ON o.id = off.order_id
JOIN order_parts op ON op.id = off.order_part_id
JOIN stores s ON s.id = off.store_id
JOIN users vu ON vu.id = s.owner_id
WHERE o.order_number IN (
  'ORD-TEST-AS-SINGLE',
  'ORD-TEST-AS-SINGLE-2',
  'ORD-TEST-AS-SINGLE-3',
  'ORD-TEST-AS-MULTI',
  'ORD-TEST-AS-MULTI-2',
  'ORD-TEST-AS-MULTI-3'
)
ORDER BY o.order_number, op.name, off.created_at;
