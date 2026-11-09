-- Publish a new active vendor-agreement version.
-- Replaces only the contract heading. Signed acceptance snapshots are not modified.
-- Safe to re-run: it no-ops once the active contract no longer has the old heading.

WITH current_contract AS (
  SELECT *
  FROM platform_contracts
  WHERE type = 'vendor_agreement'
    AND is_active = true
    AND (
      title_ar = 'عقد استضافة متجر إلكتروني'
      OR content_ar LIKE '%عقد استضافة متجر إلكتروني%'
    )
  ORDER BY version DESC
  LIMIT 1
),
deactivated AS (
  UPDATE platform_contracts
  SET is_active = false,
      updated_at = now()
  WHERE type = 'vendor_agreement'
    AND is_active = true
    AND EXISTS (SELECT 1 FROM current_contract)
  RETURNING id
)
INSERT INTO platform_contracts (
  type,
  title_ar,
  title_en,
  content_ar,
  content_en,
  first_party_config,
  version,
  is_active,
  created_by
)
SELECT
  type,
  'عقد تشغيل واستضافة متجر الكتروني والوكالة المعلنة فى البيع',
  'Contract for Operating and Hosting an Electronic Store and the Disclosed Agency in Sale',
  replace(content_ar, 'عقد استضافة متجر إلكتروني', 'عقد تشغيل واستضافة متجر الكتروني والوكالة المعلنة فى البيع'),
  replace(content_en, 'E-Commerce Store Hosting Agreement', 'Contract for Operating and Hosting an Electronic Store and the Disclosed Agency in Sale'),
  first_party_config,
  version + 1,
  true,
  created_by
FROM current_contract;
