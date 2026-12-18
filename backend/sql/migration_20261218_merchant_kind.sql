-- Platform agent merchant kind. Run manually; this project does not use prisma migrate deploy.
-- Existing stores stay STORE. Does not change store status.

DO $$
BEGIN
  CREATE TYPE merchant_kind AS ENUM ('STORE', 'PLATFORM_AGENT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE stores
  ADD COLUMN IF NOT EXISTS merchant_kind merchant_kind NOT NULL DEFAULT 'STORE';

UPDATE stores
SET merchant_kind = 'STORE'
WHERE merchant_kind IS NULL;

CREATE INDEX IF NOT EXISTS stores_merchant_kind_idx ON stores (merchant_kind);
