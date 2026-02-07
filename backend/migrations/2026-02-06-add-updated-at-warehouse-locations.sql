-- Add updated_at to warehouse_locations
-- Date: 2026-02-06

BEGIN;

ALTER TABLE warehouse_locations
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- backfill existing rows
UPDATE warehouse_locations SET updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP);

COMMIT;
