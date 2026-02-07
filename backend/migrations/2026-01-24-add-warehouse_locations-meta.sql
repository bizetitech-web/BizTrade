-- Add meta JSONB to warehouse_locations
-- Date: 2026-01-24

BEGIN;

ALTER TABLE warehouse_locations
  ADD COLUMN IF NOT EXISTS meta JSONB DEFAULT '{}'::jsonb;

COMMIT;
