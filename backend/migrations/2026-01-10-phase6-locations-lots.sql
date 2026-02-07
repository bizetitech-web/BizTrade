-- Phase 6 kickoff: locations + lots support
-- Date: 2026-01-10

BEGIN;

-- Physical locations inside a warehouse
CREATE TABLE IF NOT EXISTS warehouse_locations (
  id BIGSERIAL PRIMARY KEY,
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (warehouse_id, code)
);

-- Lots/batches per product and warehouse
CREATE TABLE IF NOT EXISTS inventory_lots (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  lot_number TEXT NOT NULL,
  expires_at TIMESTAMP,
  manufactured_at TIMESTAMP,
  received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE,
  UNIQUE (product_id, warehouse_id, lot_number)
);

-- Enrich movement audit with location/lot context
ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS location_id BIGINT REFERENCES warehouse_locations(id),
  ADD COLUMN IF NOT EXISTS lot_id BIGINT REFERENCES inventory_lots(id),
  ADD COLUMN IF NOT EXISTS lot_number TEXT;

CREATE INDEX IF NOT EXISTS idx_inventory_movements_lot ON inventory_movements(lot_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_location ON inventory_movements(location_id);

-- Track reservations by location/lot when provided
ALTER TABLE inventory_reservations
  ADD COLUMN IF NOT EXISTS location_id BIGINT REFERENCES warehouse_locations(id),
  ADD COLUMN IF NOT EXISTS lot_id BIGINT REFERENCES inventory_lots(id),
  ADD COLUMN IF NOT EXISTS lot_number TEXT;

CREATE INDEX IF NOT EXISTS idx_inventory_reservations_lot ON inventory_reservations(lot_id);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_location ON inventory_reservations(location_id);

COMMIT;
