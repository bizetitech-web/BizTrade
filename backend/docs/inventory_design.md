**Inventory Management Design (phase 3 draft)**

1) Goals
- Per-warehouse stock tracking (cartons/units), accurate available/committed quantities.
- Immutable movement history for audit and valuation.
- Reservation API for order allocation.
- Adjustment API for manual corrections with idempotency.
- Support for locations and optional lot/batch tracking.

2) Database schema (core)
- warehouses (id, name, code, address, is_active, created_at)
- product_inventory (id, product_id, warehouse_id, location_code, cartons NUMERIC, units_per_carton INT, quantity_on_hand NUMERIC, quantity_committed NUMERIC, quantity_available NUMERIC, updated_at)
- inventory_movements (id, product_id, warehouse_id, location_code, change_qty NUMERIC, change_cartons NUMERIC, movement_type TEXT, reference_id, reference_type, created_by, created_at)
- inventory_reservations (id, product_id, warehouse_id, quantity_reserved, reference_id, status, expires_at, created_by, created_at)

Notes:
- `product_inventory.quantity_on_hand` is derived by trigger from cartons * units_per_carton and kept in sync.
- Use transactional updates and `SELECT ... FOR UPDATE` when adjusting quantities.

3) API contracts (initial)
- GET /api/inventory/summary?productId=:id -> { totals, byWarehouse }
- POST /api/inventory/adjust
  - body: { productId, warehouseId, locationCode?, changeQty, changeCartons?, reason, idempotencyKey }
  - returns movement record
- POST /api/inventory/reserve
  - body: { productId, warehouseId, quantity, referenceType, referenceId, expiresAt }
  - returns reservation id
- POST /api/inventory/release
  - body: { reservationId }
- POST /api/inventory/transfer
  - body: { productId, fromWarehouseId, toWarehouseId, quantity, reason }
- GET /api/inventory/movements?productId=&warehouseId=&limit=&page=

Legacy cleanup
- The old `inventory_transactions` table is deprecated. Apply migration `2026-01-09-drop-legacy-inventory-transactions.sql` to remove it from existing databases and rely on `inventory_movements` instead.

4) Concurrency & integrity
- Perform inventory adjustments inside DB transactions with `FOR UPDATE` locking on the `product_inventory` row.
- Validate non-negative quantities unless business allows negatives with flags.
- Support idempotencyKey for external adjustment endpoints.

5) Next concrete tasks (implementation-ready)
- Create migration to add `inventory_movements` and `inventory_reservations` tables.
- Implement `POST /api/inventory/adjust` with idempotency handling and movement creation + trigger to recalc quantities.
- Add unit tests for adjustment/reservation flows.

---

I'll continue by creating migration and API skeletons if you want; tell me to proceed with migrations or refine the schema/API details first.
