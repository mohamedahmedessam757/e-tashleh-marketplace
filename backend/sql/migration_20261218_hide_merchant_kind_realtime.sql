-- Realtime broadcasts published columns even when PostgREST column grants hide them.
-- Keep merchant_kind out of supabase_realtime so customers, vendors, and agents
-- cannot read the internal classification from a stores change payload.

DO $$
DECLARE
  cols text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RETURN;
  END IF;

  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum)
  INTO cols
  FROM pg_attribute
  WHERE attrelid = 'public.stores'::regclass
    AND attnum > 0
    AND NOT attisdropped
    AND attname <> 'merchant_kind';

  IF cols IS NULL THEN
    RAISE EXCEPTION 'stores columns were not found';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'stores'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE public.stores';
  END IF;

  EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.stores (%s)', cols);
END $$;
