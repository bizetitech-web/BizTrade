const request = require('supertest');

jest.mock('../src/models/inventory.model', () => ({
  valuation: jest.fn(),
  alerts: jest.fn(),
  stocktake: jest.fn(),
}));

const InventoryModel = require('../src/models/inventory.model');
const app = require('../server');
const db = require('../src/database/db');

describe('Inventory routes validation and responses', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/inventory/valuation', () => {
    it('returns valuation data on success', async () => {
      InventoryModel.valuation.mockResolvedValue({
        method: 'avg',
        items: [{ product_id: 1, value_on_hand: 100 }],
        totals: { total_value_on_hand: 100, total_value_available: 80, total_on_hand: 10, total_available: 8 },
      });

      const res = await request(app)
        .get('/api/inventory/valuation')
        .query({ warehouseId: 1, method: 'avg' })
        .expect(200);

      expect(InventoryModel.valuation).toHaveBeenCalledWith({ warehouseId: 1, method: 'avg' });
      expect(res.body).toHaveProperty('totals.total_value_on_hand', 100);
    });

    it('rejects invalid method values', async () => {
      const res = await request(app)
        .get('/api/inventory/valuation')
        .query({ method: 'invalid' })
        .expect(400);

      expect(res.body.errors).toBeDefined();
      expect(res.body.errors[0].param || res.body.errors[0].path).toBe('method');
    });
  });

  describe('GET /api/inventory/alerts', () => {
    it('returns alerts on success', async () => {
      InventoryModel.alerts.mockResolvedValue([{ product_id: 2, severity: 'low' }]);

      const res = await request(app)
        .get('/api/inventory/alerts')
        .query({ warehouseId: 2 })
        .expect(200);

      expect(InventoryModel.alerts).toHaveBeenCalledWith({ warehouseId: 2 });
      expect(res.body.items[0]).toMatchObject({ severity: 'low' });
    });

    it('rejects invalid warehouseId', async () => {
      const res = await request(app)
        .get('/api/inventory/alerts')
        .query({ warehouseId: 'bad' })
        .expect(400);

      expect(res.body.errors).toBeDefined();
    });
  });

  describe('POST /api/inventory/stocktakes', () => {
    it('accepts valid stocktake payload', async () => {
      InventoryModel.stocktake.mockResolvedValue({ session: { id: 1 }, lines: [] });

      const payload = { warehouseId: 1, lines: [{ productId: 5, countedQuantity: 3 }] };
      const res = await request(app)
        .post('/api/inventory/stocktakes')
        .send(payload)
        .expect(200);

      expect(InventoryModel.stocktake).toHaveBeenCalledWith({ warehouseId: 1, lines: [{ productId: 5, countedQuantity: 3, locationId: undefined }], notes: undefined, createdBy: null });
      expect(res.body.session.id).toBe(1);
    });

    it('rejects missing lines', async () => {
      const res = await request(app)
        .post('/api/inventory/stocktakes')
        .send({ warehouseId: 1, lines: [] })
        .expect(400);

      expect(res.body.errors).toBeDefined();
    });
  });

  afterAll(async () => {
    try {
      await db.close();
    } catch (err) {
      // ignore
    }
  });
});
