jest.mock('../src/database/db', () => ({ query: jest.fn(), transaction: jest.fn() }));

const db = require('../src/database/db');
const InventoryModel = require('../src/models/inventory.model');

describe('InventoryModel FEFO allocation and reservations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('allocateByLot selects earliest expiries first', async () => {
    const mockClient = {
      query: jest.fn((sql) => {
        if (sql.includes('to_regclass')) {
          return { rows: [{ exists: 'inventory_lots' }] };
        }
        if (sql.includes('FROM inventory_lots')) {
          return {
            rows: [
              { lot_id: 1, lot_number: 'LOT-OLD', expires_at: '2024-01-01', qty_movement: 10, qty_reserved: 0 },
              { lot_id: 2, lot_number: 'LOT-NEW', expires_at: '2025-01-01', qty_movement: 20, qty_reserved: 5 },
            ],
          };
        }
        return { rows: [] };
      }),
    };

    const result = await InventoryModel._allocateByLot(mockClient, { productId: 1, warehouseId: 1, quantity: 15 });
    expect(result.totalAllocated).toBe(15);
    expect(result.buckets).toEqual([
      { lotId: 1, lotNumber: 'LOT-OLD', expiresAt: '2024-01-01', qty: 10 },
      { lotId: 2, lotNumber: 'LOT-NEW', expiresAt: '2025-01-01', qty: 5 },
    ]);
  });

  test('reserve without explicit lot auto-allocates FEFO and writes per-bucket reservations', async () => {
    let insertCounter = 0;
    const mockClient = {
      query: jest.fn((sql, params = []) => {
        if (sql.includes('FROM product_inventory')) {
          return { rows: [{ quantity_on_hand: 20, quantity_committed: 0 }] };
        }
        if (sql.includes('to_regclass')) {
          return { rows: [{ exists: 'inventory_lots' }] };
        }
        if (sql.includes('FROM inventory_lots')) {
          return {
            rows: [
              { lot_id: 1, lot_number: 'L1', expires_at: '2024-01-01', qty_movement: 8, qty_reserved: 0 },
              { lot_id: 2, lot_number: 'L2', expires_at: '2024-06-01', qty_movement: 10, qty_reserved: 0 },
            ],
          };
        }
        if (sql.includes('INSERT INTO inventory_reservations')) {
          insertCounter += 1;
          const qty = params[2];
          const lotId = params[7];
          const lotNumber = params[8];
          return { rows: [{ id: insertCounter, quantity_reserved: qty, lot_id: lotId, lot_number: lotNumber }] };
        }
        return { rows: [] };
      }),
    };

    const upsertSpy = jest.spyOn(InventoryModel, '_upsertInventory').mockResolvedValue({ rows: [{ ok: true }] });
    const txnSpy = jest.spyOn(InventoryModel, '_insertTransaction').mockResolvedValue();

    db.transaction.mockImplementation(async (fn) => fn(mockClient));

    const result = await InventoryModel.reserve({ productId: 1, warehouseId: 1, quantity: 10, referenceType: 'order', referenceId: 99 });

    expect(result.reservations).toHaveLength(2);
    expect(result.reservations.reduce((sum, r) => sum + Number(r.quantity_reserved || 0), 0)).toBe(10);
    expect(upsertSpy).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ deltaCommitted: 10 }));
    expect(txnSpy).toHaveBeenCalledTimes(2);
  });

  test('reserve with explicit lot bypasses allocator', async () => {
    const mockClient = {
      query: jest.fn((sql, params = []) => {
        if (sql.startsWith('SELECT * FROM inventory_lots')) {
          return { rows: [{ id: 10, product_id: 1, warehouse_id: 1, lot_number: 'EXPL', expires_at: null, manufactured_at: null }] };
        }
        if (sql.includes('FROM product_inventory')) {
          return { rows: [{ quantity_on_hand: 5, quantity_committed: 0 }] };
        }
        if (sql.includes('INSERT INTO inventory_reservations')) {
          const qty = params[2];
          return { rows: [{ id: 99, quantity_reserved: qty, lot_id: 10, lot_number: 'EXPL' }] };
        }
        return { rows: [] };
      }),
    };

    const allocateSpy = jest.spyOn(InventoryModel, '_allocateByLot');
    const upsertSpy = jest.spyOn(InventoryModel, '_upsertInventory').mockResolvedValue({ rows: [{ ok: true }] });
    const txnSpy = jest.spyOn(InventoryModel, '_insertTransaction').mockResolvedValue();

    db.transaction.mockImplementation(async (fn) => fn(mockClient));

    const result = await InventoryModel.reserve({ productId: 1, warehouseId: 1, quantity: 3, lotId: 10 });
    expect(result.reservations).toHaveLength(1);
    expect(allocateSpy).not.toHaveBeenCalled();
    expect(upsertSpy).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ deltaCommitted: 3 }));
    expect(txnSpy).toHaveBeenCalledTimes(1);
  });
});
