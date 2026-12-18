-- Hide the internal merchant classification from browser roles.
-- Table-level SELECT would still expose merchant_kind, so browser roles keep
-- column SELECT on every stores column except merchant_kind.
-- The API database role is unchanged and continues to read the column.

DO $$
DECLARE
  cols text;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
  INTO cols
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'stores'
    AND column_name <> 'merchant_kind';

  IF cols IS NULL THEN
    RAISE EXCEPTION 'stores columns were not found';
  END IF;

  EXECUTE 'REVOKE SELECT ON TABLE public.stores FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON TABLE public.stores TO anon, authenticated', cols);
  EXECUTE 'REVOKE INSERT (merchant_kind), UPDATE (merchant_kind), REFERENCES (merchant_kind) ON TABLE public.stores FROM anon, authenticated';
END $$;
