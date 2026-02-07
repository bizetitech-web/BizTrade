-- Add meta JSONB column to inventory_lots
-- Date: 2026-01-11

BEGIN;

ALTER TABLE inventory_lots
  ADD COLUMN IF NOT EXISTS meta JSONB;

COMMIT;
