-- Migration: drop legacy inventory_transactions table/sequence
-- Date: 2026-01-09

BEGIN;

-- Remove legacy table and drop dependent indexes/constraints
DROP TABLE IF EXISTS inventory_transactions CASCADE;
DROP SEQUENCE IF EXISTS inventory_transactions_id_seq;

COMMIT;
