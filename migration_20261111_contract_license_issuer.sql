-- Publish a new active vendor-agreement version with the restructured second-party clause (AR + EN):
--   company, CR, license + issuing emirate, expiry, HQ emirate (UAE), signatory, and the party references.
-- New placeholder: {{CUSTOMER_HQ_EMIRATE}} (secondPartyData.hqEmirate). {{CUSTOMER_EMIRATE}} is the license-issuing emirate.
-- The first-party clause is not changed. Signed acceptance snapshots (contract_acceptances) are not modified.
-- Safe to re-run: it no-ops once the active contract already has the new clause.
-- Aborts without changes if either language does not match the expected shape exactly once.

BEGIN;

DO $$
DECLARE
  old_ar_re CONSTANT text := $re$الطرف الثاني: شركة \{\{CUSTOMER_COMPANY_NAME\}\}[^\r\n]*(\r?\n)+سجل تجاري رقم \{\{CUSTOMER_CR\}\}[^\r\n]*(\r?\n)+(ومقرها في|الرخصة التجارية صادرة من) امارة \{\{CUSTOMER_EMIRATE\}\} بدولة \{\{CUSTOMER_COUNTRY\}\}\.$re$;
  old_en_re CONSTANT text := $re$Second Party: \{\{CUSTOMER_COMPANY_NAME\}\}[^\r\n]*(\r?\n)+Commercial Registration Number \{\{CUSTOMER_CR\}\}[^\r\n]*\{\{CUSTOMER_COUNTRY\}\}\.$re$;
  applied_marker CONSTANT text := '{{CUSTOMER_HQ_EMIRATE}}';

  new_ar CONSTANT text := concat_ws(E'\n\n',
    'الطرف الثاني: شركة {{CUSTOMER_COMPANY_NAME}}، سجل تجاري رقم {{CUSTOMER_CR}}، رخصة تجارية رقم {{CUSTOMER_LICENSE}} صادرة من امارة {{CUSTOMER_EMIRATE}} والمنتهية بتاريخ {{CUSTOMER_EXPIRY}} ومقرها في امارة {{CUSTOMER_HQ_EMIRATE}} بدولة الإمارات العربية المتحدة.',
    'ويمثلها في التوقيع على هذا العقد {{CUSTOMER_NAME}}، بصفته المدير المسجل والمخول بالتوقيع عن الشركة وفق المستندات الرسمية المعتمدة.',
    'ويشار إليها في هذا العقد بـ (الطرف الثاني) أو المتجر أو المورد أو البائع الأصيل بحسب ما يقتضيه سياق النص.',
    'ويشار إلى الطرفين مجتمعين بـ (الطرفين).'
  );
  new_en CONSTANT text := concat_ws(E'\n\n',
    'Second Party: {{CUSTOMER_COMPANY_NAME}}, Commercial Registration No. {{CUSTOMER_CR}}, Commercial License No. {{CUSTOMER_LICENSE}} issued by the Emirate of {{CUSTOMER_EMIRATE}}, expiring on {{CUSTOMER_EXPIRY}}, and headquartered in the Emirate of {{CUSTOMER_HQ_EMIRATE}}, United Arab Emirates.',
    'Represented in signing this contract by {{CUSTOMER_NAME}}, in their capacity as the registered manager authorized to sign on behalf of the company in accordance with the approved official documents.',
    'The Second Party is referred to in this contract as (the Second Party), the store, the supplier, or the original seller, as the context of the text requires.',
    'The parties together are referred to as (the Parties).'
  );

  cur platform_contracts%ROWTYPE;
  ar_matches int;
  en_matches int;
BEGIN
  SELECT * INTO cur
  FROM platform_contracts
  WHERE type = 'vendor_agreement'
    AND is_active = true
  ORDER BY version DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active vendor_agreement contract found';
  END IF;

  IF strpos(cur.content_ar, applied_marker) > 0 AND strpos(cur.content_en, applied_marker) > 0 THEN
    RAISE NOTICE 'Active contract v% already has the new second-party clause; nothing to do', cur.version;
    RETURN;
  END IF;

  SELECT count(*) INTO ar_matches FROM regexp_matches(cur.content_ar, old_ar_re, 'g');
  SELECT count(*) INTO en_matches FROM regexp_matches(cur.content_en, old_en_re, 'g');

  IF ar_matches <> 1 OR en_matches <> 1 THEN
    RAISE EXCEPTION 'Unexpected second-party clause in active contract v% (AR matches: %, EN matches: %)',
      cur.version, ar_matches, en_matches;
  END IF;

  UPDATE platform_contracts
  SET is_active = false,
      updated_at = now()
  WHERE type = 'vendor_agreement'
    AND is_active = true;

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
  VALUES (
    cur.type,
    cur.title_ar,
    cur.title_en,
    regexp_replace(cur.content_ar, old_ar_re, new_ar),
    regexp_replace(cur.content_en, old_en_re, new_en),
    cur.first_party_config,
    (SELECT COALESCE(MAX(version), 0) + 1 FROM platform_contracts WHERE type = 'vendor_agreement'),
    true,
    cur.created_by
  );

  RAISE NOTICE 'Published new vendor_agreement version replacing v%', cur.version;
END $$;

COMMIT;
