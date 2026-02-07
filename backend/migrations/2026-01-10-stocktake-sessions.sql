-- Stocktake sessions and lines
-- Date: 2026-01-10

BEGIN;

CREATE TABLE IF NOT EXISTS stocktake_sessions (
  id BIGSERIAL PRIMARY KEY,
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  notes TEXT,
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stocktake_sessions_warehouse ON stocktake_sessions(warehouse_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stocktake_lines (
  id BIGSERIAL PRIMARY KEY,
  session_id BIGINT NOT NULL REFERENCES stocktake_sessions(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  location_id BIGINT REFERENCES warehouse_locations(id),
  counted_quantity NUMERIC(14,4) NOT NULL,
  previous_on_hand NUMERIC(14,4),
  previous_committed NUMERIC(14,4),
  delta NUMERIC(14,4),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stocktake_lines_session ON stocktake_lines(session_id);
CREATE INDEX IF NOT EXISTS idx_stocktake_lines_product ON stocktake_lines(product_id);

COMMIT;
