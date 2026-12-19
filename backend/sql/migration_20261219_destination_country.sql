-- Destination country for shipping price. Run manually; this project does not use prisma migrate deploy.
-- Existing orders stay Saudi because their shipping was priced on the previous single table.

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS destination_country varchar(2) NOT NULL DEFAULT 'SA';

UPDATE orders
SET destination_country = 'SA'
WHERE destination_country IS NULL OR btrim(destination_country) = '';

CREATE INDEX IF NOT EXISTS orders_destination_country_idx ON orders (destination_country);
