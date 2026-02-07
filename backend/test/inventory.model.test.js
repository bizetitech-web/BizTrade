jest.mock('../src/database/db', () => ({
  query: jest.fn(),
  transaction: jest.fn(),
}));

const db = require('../src/database/db');
const InventoryModel = require('../src/models/inventory.model');

describe('InventoryModel valuation and alerts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calculates valuation totals from query rows', async () => {
    db.query.mockResolvedValueOnce({
      rows: [
        {
          product_id: 1,
          warehouse_id: 1,
          quantity_on_hand: 10,
          quantity_committed: 2,
          unit_price: 5,
          sku: 'SKU-1',
          product_name: 'Product 1',
          warehouse_name: 'Main',
          warehouse_code: 'M1',
        },
        {
          product_id: 2,
          warehouse_id: 1,
          quantity_on_hand: 4,
          quantity_committed: 1,
          unit_price: 12,
          sku: 'SKU-2',
          product_name: 'Product 2',
          warehouse_name: 'Main',
          warehouse_code: 'M1',
        },
      ],
    });

    const result = await InventoryModel.valuation({ warehouseId: null, method: 'avg' });

    expect(result.method).toBe('avg');
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({ value_on_hand: 50, value_available: 40 });
    expect(result.items[1]).toMatchObject({ value_on_hand: 48, value_available: 36 });
    expect(result.totals).toMatchObject({
      total_value_on_hand: 98,
      total_value_available: 76,
      total_on_hand: 14,
      total_available: 11,
    });
  });

  it('flags alerts with severity based on availability', async () => {
    db.query.mockResolvedValueOnce({
      rows: [
        {
          product_id: 1,
          warehouse_id: 1,
          quantity_on_hand: 0,
          quantity_committed: 1,
          quantity_available: -1,
          reorder_level: 3,
          sku: 'SKU-1',
          product_name: 'Product 1',
          warehouse_name: 'Main',
          warehouse_code: 'M1',
        },
        {
          product_id: 2,
          warehouse_id: 1,
          quantity_on_hand: 5,
          quantity_committed: 4,
          quantity_available: 1,
          reorder_level: 5,
          sku: 'SKU-2',
          product_name: 'Product 2',
          warehouse_name: 'Main',
          warehouse_code: 'M1',
        },
      ],
    });

    const alerts = await InventoryModel.alerts({ warehouseId: null });

    expect(alerts).toHaveLength(2);
    expect(alerts[0].severity).toBe('critical');
    expect(alerts[1].severity).toBe('low');
  });
});
