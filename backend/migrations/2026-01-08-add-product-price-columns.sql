-- Migration: Add product pricing and carton fields
-- Date: 2026-01-08
-- Adds: unit_price, default_units_per_carton, price_change_reason

BEGIN;

ALTER TABLE IF EXISTS products
  ADD COLUMN IF NOT EXISTS unit_price NUMERIC(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS default_units_per_carton INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS price_change_reason TEXT,
  ADD COLUMN IF NOT EXISTS updated_by BIGINT REFERENCES users(id);

COMMIT;

-- Down (manual):
-- ALTER TABLE products DROP COLUMN IF EXISTS price_change_reason;
-- ALTER TABLE products DROP COLUMN IF EXISTS default_units_per_carton;
-- ALTER TABLE products DROP COLUMN IF EXISTS unit_price;
