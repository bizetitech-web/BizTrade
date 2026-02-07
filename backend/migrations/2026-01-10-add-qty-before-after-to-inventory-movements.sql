-- Migration: Add qty_before and qty_after to inventory_movements
-- Date: 2026-01-10

BEGIN;

ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS qty_before NUMERIC(14,4),
  ADD COLUMN IF NOT EXISTS qty_after NUMERIC(14,4);

COMMIT;
