-- Migration: Add cartons and units_per_carton to product_inventory and sync quantity_on_hand
-- Date: 2026-01-09

BEGIN;

ALTER TABLE IF EXISTS product_inventory
  ADD COLUMN IF NOT EXISTS cartons NUMERIC(12,3) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS units_per_carton INT DEFAULT 1;

-- Backfill units_per_carton from products
UPDATE product_inventory pi
SET units_per_carton = COALESCE(p.default_units_per_carton, 1)
FROM products p
WHERE pi.product_id = p.id
  AND (pi.units_per_carton IS NULL OR pi.units_per_carton = 0);

-- Backfill cartons so we preserve existing quantity_on_hand
UPDATE product_inventory
SET cartons = CASE WHEN units_per_carton <> 0 THEN quantity_on_hand / units_per_carton ELSE 0 END;

-- Trigger function to keep quantity_on_hand and quantity_available in sync with cartons and units_per_carton
CREATE OR REPLACE FUNCTION product_inventory_sync_quantities() RETURNS trigger AS $$
BEGIN
  NEW.quantity_on_hand := COALESCE(NEW.cartons, 0) * COALESCE(NEW.units_per_carton, 1);
  NEW.quantity_available := NEW.quantity_on_hand - COALESCE(NEW.quantity_committed, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach trigger
DROP TRIGGER IF EXISTS trg_sync_inventory_quantities ON product_inventory;
CREATE TRIGGER trg_sync_inventory_quantities
BEFORE INSERT OR UPDATE ON product_inventory
FOR EACH ROW EXECUTE FUNCTION product_inventory_sync_quantities();

COMMIT;

-- Down (manual):
-- DROP TRIGGER IF EXISTS trg_sync_inventory_quantities ON product_inventory;
-- DROP FUNCTION IF EXISTS product_inventory_sync_quantities();
-- ALTER TABLE product_inventory DROP COLUMN IF EXISTS cartons;
-- ALTER TABLE product_inventory DROP COLUMN IF EXISTS units_per_carton;
