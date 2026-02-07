-- Migration: create idempotency_keys table for API operations
-- Date: 2026-01-09

BEGIN;

CREATE TABLE IF NOT EXISTS idempotency_keys (
  id BIGSERIAL PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  endpoint TEXT NOT NULL,
  status_code INT,
  response JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMIT;
