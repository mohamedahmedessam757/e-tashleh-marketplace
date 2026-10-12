-- =====================================================================
-- Seed: طلبان مفردان جديدان — AWAITING_SELECTION | BMW فقط
-- شغّل في Supabase SQL Editor
-- 1) ORD-TEST-AS-SINGLE-BMW-1  → BMW X5 2022  | مبرد ماء
-- 2) ORD-TEST-AS-SINGLE-BMW-2  → BMW 320i 2021 | كمبروسر مكيف
-- السعر النهائي للعميل = 200.00 درهم لكل عرض:
--   unit_price 80 + shipping_cost 20 + عمولة المنصة 100 (حد أدنى) = 200
--   العمولة = max(round(unit_price * 25%), 100) — لا تُخزَّن في offers
-- إعادة التشغيل آمنة: يحذف الطلبين بنفس order_number ثم يعيد إنشاءهما
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0) تنظيف تشغيل سابق لهذين الطلبين فقط
-- ---------------------------------------------------------------------
DO $cleanup$
DECLARE
  order_nums CONSTANT TEXT[] := ARRAY[
    'ORD-TEST-AS-SINGLE-BMW-1',
    'ORD-TEST-AS-SINGLE-BMW-2'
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
-- 1) حل العميل + متجر Merchant_Kit
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS seed_as_bmw_ctx;
CREATE TEMP TABLE seed_as_bmw_ctx (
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

  INSERT INTO seed_as_bmw_ctx (customer_id, store_id, customer_email, store_name, vendor_user_id)
  VALUES (v_customer_id, v_store_id, v_customer_email, v_store_name, v_vendor_id);

  RAISE NOTICE 'Seed BMW AS ctx: customer=% (%) store=% (%) vendor=%',
    v_customer_email, v_customer_id, v_store_name, v_store_id, v_vendor_id;
END $$;

-- =============================================================================
-- الطلب 1 — مفرد | BMW X5 2022 | مبرد ماء
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000007',
  'ORD-TEST-AS-SINGLE-BMW-1',
  (SELECT customer_id FROM seed_as_bmw_ctx),
  NULL,
  'AWAITING_SELECTION',
  'BMW', 'X5', 2022, 'VIN-TEST-AS-BMW1-2026',
  'مبرد ماء',
  'طلب اختبار حقيقي — مبرد ماء مستعمل لـ BMW X5 2022.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/a901e830-dfcc-4aee-b331-694b433392bb/orders/parts/6o9pko9zf/1784997432707_th7b9a.PNG"]'::jsonb,
  'used', true, 'single', 'separate',
  NOW() - INTERVAL '2 hours 10 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '16 hours 20 minutes',
  NOW() + INTERVAL '21 hours 50 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 40 minutes',
  NOW() - INTERVAL '2 hours 10 minutes'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES (
  'b1111111-29a1-4111-8111-000000000007',
  'a1111111-29a1-4111-8111-000000000007',
  'مبرد ماء',
  'مبرد ماء أصلي — BMW X5 2022',
  'يفضّل مستعمل بحالة نظيفة مع ضمان شهر على الأقل',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/a901e830-dfcc-4aee-b331-694b433392bb/orders/parts/6o9pko9zf/1784997432707_th7b9a.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 40 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 40 minutes'
);

INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES (
  'c1111111-29a1-4111-8111-000000000107', 'OFR-TEST-AS-BMW-S01',
  'a1111111-29a1-4111-8111-000000000007', 'b1111111-29a1-4111-8111-000000000007',
  (SELECT store_id FROM seed_as_bmw_ctx),
  80.00, 7.50, 20.00, true, '1month', 'd3_5', 'used_clean', 'standard',
  'مبرد ماء مستعمل مفحوص — Merchant_kit — BMW X5',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.026829251412919475.png',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 20 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '11 hours 40 minutes'
);

-- =============================================================================
-- الطلب 2 — مفرد | BMW 320i 2021 | كمبروسر مكيف
-- =============================================================================
INSERT INTO orders (
  id, order_number, customer_id, store_id, status,
  vehicle_make, vehicle_model, vehicle_year, vin,
  part_name, part_description, part_images,
  condition_pref, warranty_preferred, request_type, shipping_type,
  reveal_offers_at, offers_stop_at, selection_deadline_at,
  created_at, updated_at
) VALUES (
  'a1111111-29a1-4111-8111-000000000008',
  'ORD-TEST-AS-SINGLE-BMW-2',
  (SELECT customer_id FROM seed_as_bmw_ctx),
  NULL,
  'AWAITING_SELECTION',
  'BMW', '320i', 2021, 'VIN-TEST-AS-BMW2-2026',
  'كمبروسر مكيف',
  'طلب اختبار حقيقي — كمبروسر مكيف مستعمل لـ BMW 320i 2021.',
  '["https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG"]'::jsonb,
  'used', true, 'single', 'separate',
  NOW() - INTERVAL '1 hour 35 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '17 hours 10 minutes',
  NOW() + INTERVAL '22 hours 25 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 5 minutes',
  NOW() - INTERVAL '1 hour 35 minutes'
);

INSERT INTO order_parts (id, order_id, name, description, notes, images, quantity, created_at, updated_at)
VALUES (
  'b1111111-29a1-4111-8111-000000000008',
  'a1111111-29a1-4111-8111-000000000008',
  'كمبروسر مكيف',
  'كمبروسر مكيف أصلي — BMW 320i 2021',
  'يفضّل مستعمل مفحوص مع ضمان 3 أشهر',
  ARRAY[
    'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG'
  ]::text[],
  1,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 5 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 5 minutes'
);

INSERT INTO offers (
  id, offer_number, order_id, order_part_id, store_id,
  unit_price, weight_kg, shipping_cost, has_warranty, warranty_duration,
  delivery_days, condition, part_type, notes, offer_image, status, can_edit_until,
  is_withdrawn, created_at, updated_at
) VALUES (
  'c1111111-29a1-4111-8111-000000000108', 'OFR-TEST-AS-BMW-S02',
  'a1111111-29a1-4111-8111-000000000008', 'b1111111-29a1-4111-8111-000000000008',
  (SELECT store_id FROM seed_as_bmw_ctx),
  80.00, 11.00, 20.00, true, '3months', 'd3_5', 'used_clean', 'standard',
  'كمبروسر مكيف مستعمل مفحوص — Merchant_kit — BMW 320i',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.9692835320467281.PNG',
  'pending',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '13 hours', false,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 40 minutes',
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '13 hours'
);

-- ---------------------------------------------------------------------
-- سجل تدقيق
-- ---------------------------------------------------------------------
INSERT INTO audit_logs (
  order_id, action, entity, actor_type, actor_id, actor_name,
  previous_state, new_state, reason, metadata, timestamp
) VALUES
(
  'a1111111-29a1-4111-8111-000000000007',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_bmw_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب مفرد BMW X5 AWAITING_SELECTION',
  '{"requestType":"single","shippingType":"separate","partsCount":1,"conditionPref":"used","seed":"ORD-TEST-AS-SINGLE-BMW-1"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '10 hours 40 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000007',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — عروض جاهزة للاختيار',
  '{"offersCount":1}'::jsonb,
  NOW() - INTERVAL '2 hours 10 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000008',
  'CREATE', 'Order', 'CUSTOMER', (SELECT customer_id FROM seed_as_bmw_ctx), 'Mohamed_essam',
  NULL, 'COLLECTING_OFFERS', 'Seed: طلب مفرد BMW 320i AWAITING_SELECTION',
  '{"requestType":"single","shippingType":"separate","partsCount":1,"conditionPref":"used","seed":"ORD-TEST-AS-SINGLE-BMW-2"}'::jsonb,
  (date_trunc('day', NOW()) - INTERVAL '1 day') + INTERVAL '12 hours 5 minutes'
),
(
  'a1111111-29a1-4111-8111-000000000008',
  'STATUS_CHANGE', 'Order', 'SYSTEM', 'system-scheduler', 'System Scheduler',
  'COLLECTING_OFFERS', 'AWAITING_SELECTION', 'Seed: انتهت مهلة الكشف — عروض جاهزة للاختيار',
  '{"offersCount":1}'::jsonb,
  NOW() - INTERVAL '1 hour 35 minutes'
);

COMMIT;

-- ---------------------------------------------------------------------
-- تحقق بعد التشغيل
-- ---------------------------------------------------------------------
SELECT
  o.order_number,
  o.status,
  u.email AS customer_email,
  o.vehicle_make || ' ' || o.vehicle_model || ' ' || o.vehicle_year::text AS vehicle,
  o.request_type,
  o.part_name,
  f.offer_number,
  f.unit_price,
  f.shipping_cost,
  GREATEST(ROUND(f.unit_price * 0.25), 100) AS platform_commission,
  (f.unit_price + f.shipping_cost + GREATEST(ROUND(f.unit_price * 0.25), 100)) AS customer_final_price,
  (SELECT COUNT(*) FROM offers x WHERE x.order_id = o.id AND x.status = 'pending') AS pending_offers,
  o.selection_deadline_at
FROM orders o
JOIN users u ON u.id = o.customer_id
JOIN offers f ON f.order_id = o.id
WHERE o.order_number IN (
  'ORD-TEST-AS-SINGLE-BMW-1',
  'ORD-TEST-AS-SINGLE-BMW-2'
)
ORDER BY o.order_number;
