-- Move the current single logistics table under Saudi Arabia without changing prices.
-- Safe to re-run: if countries already exist, the row is left unchanged.

UPDATE platform_settings
SET setting_value = jsonb_set(
  setting_value,
  '{logistics,countries}',
  jsonb_build_array(
    jsonb_build_object(
      'code', 'SA',
      'dialCode', '+966',
      'nameAr', 'السعودية',
      'nameEn', 'Saudi Arabia',
      'enabled', true,
      'globalMinWeightKg', COALESCE(setting_value->'logistics'->'globalMinWeightKg', '0'::jsonb),
      'globalMaxWeightKg', COALESCE(setting_value->'logistics'->'globalMaxWeightKg', '10000'::jsonb),
      'shipmentTypes', COALESCE(setting_value->'logistics'->'shipmentTypes', '[]'::jsonb)
    )
  ),
  true
),
updated_at = NOW()
WHERE setting_key = 'system_config'
  AND (
    setting_value->'logistics'->'countries' IS NULL
    OR jsonb_typeof(setting_value->'logistics'->'countries') <> 'array'
    OR jsonb_array_length(setting_value->'logistics'->'countries') = 0
  );
