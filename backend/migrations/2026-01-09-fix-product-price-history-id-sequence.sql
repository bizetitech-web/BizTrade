-- Migration: Ensure product_price_history.id has a sequence default
-- Date: 2026-01-09

BEGIN;

-- create sequence if missing
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'product_price_history_id_seq') THEN
    CREATE SEQUENCE product_price_history_id_seq START WITH 1;
  END IF;
END$$;

-- backfill any NULL ids (rare) using the sequence
UPDATE product_price_history
SET id = nextval('product_price_history_id_seq')
WHERE id IS NULL;

-- set sequence ownership
ALTER SEQUENCE product_price_history_id_seq OWNED BY product_price_history.id;

-- set default for id column
ALTER TABLE product_price_history
  ALTER COLUMN id SET DEFAULT nextval('product_price_history_id_seq');

-- ensure primary key exists
ALTER TABLE product_price_history
  ADD CONSTRAINT IF NOT EXISTS product_price_history_pkey PRIMARY KEY (id);

COMMIT;

-- Down (manual):
-- ALTER TABLE product_price_history ALTER COLUMN id DROP DEFAULT;
-- ALTER SEQUENCE product_price_history_id_seq OWNED BY NONE;
-- DROP SEQUENCE IF EXISTS product_price_history_id_seq;
