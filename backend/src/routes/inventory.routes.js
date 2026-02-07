const express = require('express');
const { body, query, validationResult } = require('express-validator');
const InventoryModel = require('../models/inventory.model');
const Audit = require('../models/audit.model');
const authMiddleware = require('../middleware/auth.middleware');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  return next();
};

// Attach optional user info for audit logging without blocking anonymous/test requests.
router.use(authMiddleware.populate);
// Enforce auth in production while allowing tests/dev to run without tokens if desired.
if (process.env.NODE_ENV === 'production') {
  router.use(authMiddleware.authenticate);
}

router.get(
  '/',
  [
    query('page').optional().isInt({ gt: 0 }).toInt().withMessage('page must be positive integer'),
    query('limit').optional().isInt({ gt: 0, lt: 501 }).toInt().withMessage('limit must be between 1-500'),
    query('search').optional().isString().trim(),
    query('warehouseId').optional().isInt({ gt: 0 }).toInt().withMessage('warehouseId must be positive'),
    query('status').optional().isString().trim(),
    query('categoryId').optional().isInt({ gt: 0 }).toInt().withMessage('categoryId must be positive'),
  ],
  validate,
  async (req, res) => {
  try {
    const { page = 1, limit = 20, search, warehouseId, status, categoryId } = req.query;
    const rows = await InventoryModel.list({
      page: Number(page) || 1,
      limit: Number(limit) || 20,
      search,
      warehouseId: warehouseId ? Number(warehouseId) : undefined,
      status,
      categoryId: categoryId ? Number(categoryId) : undefined,
    });
    const total = rows[0]?.total_count || 0;
    try {
      await Audit.log({
        userId: req.user?.userId || null,
        eventType: 'inventory.list',
        resourceType: 'inventory',
        resourceId: null,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        meta: { page: Number(page) || 1, limit: Number(limit) || 20, warehouseId: warehouseId ? Number(warehouseId) : null },
      });
    } catch (e) {
      console.error('Audit log failed', e);
    }
    res.json({ items: rows, pagination: { total, page: Number(page) || 1, limit: Number(limit) || 20 } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to load inventory' });
  }
  }
);

router.get('/summary', async (_req, res) => {
  try {
    const summary = await InventoryModel.summary();
    res.json(summary);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to load summary' });
  }
});

router.get(
  '/valuation',
  [
    query('warehouseId').optional().isInt({ gt: 0 }).toInt().withMessage('warehouseId must be a positive integer'),
    query('method').optional().isIn(['avg', 'fifo', 'lifo']).withMessage('method must be avg, fifo, or lifo'),
  ],
  validate,
  async (req, res) => {
  try {
    const warehouseId = req.query.warehouseId ? Number(req.query.warehouseId) : undefined;
    const method = req.query.method || 'avg';
    const result = await InventoryModel.valuation({ warehouseId, method });
    try {
      await Audit.log({
        userId: req.user?.userId || null,
        eventType: 'inventory.valuation.view',
        resourceType: 'inventory_valuation',
        resourceId: warehouseId || null,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        meta: { warehouseId: warehouseId || null, method },
      });
    } catch (e) {
      console.error('Audit log failed', e);
    }
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || 'Failed to load valuation' });
  }
  }
);

router.get(
  '/alerts',
  [query('warehouseId').optional().isInt({ gt: 0 }).toInt().withMessage('warehouseId must be a positive integer')],
  validate,
  async (req, res) => {
  try {
    const warehouseId = req.query.warehouseId ? Number(req.query.warehouseId) : undefined;
    const items = await InventoryModel.alerts({ warehouseId });
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || 'Failed to load alerts' });
  }
  }
);

router.get(
  '/:productId/history',
  [
    query('warehouseId').optional().isInt({ gt: 0 }).toInt().withMessage('warehouseId must be positive'),
    query('page').optional().isInt({ gt: 0 }).toInt().withMessage('page must be positive integer'),
    query('limit').optional().isInt({ gt: 0, lt: 501 }).toInt().withMessage('limit must be between 1-500'),
  ],
  validate,
  async (req, res) => {
  try {
    const { productId } = req.params;
    const { warehouseId, page = 1, limit = 20 } = req.query;
    const rows = await InventoryModel.history({
      productId: Number(productId),
      warehouseId: warehouseId ? Number(warehouseId) : undefined,
      page: Number(page) || 1,
      limit: Number(limit) || 20,
    });
    const total = rows[0]?.total_count || 0;
    try {
      await Audit.log({
        userId: req.user?.userId || null,
        eventType: 'inventory.history',
        resourceType: 'inventory_history',
        resourceId: Number(productId),
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        meta: { productId: Number(productId), warehouseId: warehouseId ? Number(warehouseId) : null },
      });
    } catch (e) {
      console.error('Audit log failed', e);
    }
    res.json({ items: rows, pagination: { total, page: Number(page) || 1, limit: Number(limit) || 20 } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to load history' });
  }
  }
);

router.post(
  '/receive',
  [
    body('productId').isInt({ gt: 0 }).withMessage('productId required').toInt(),
    body('warehouseId').isInt({ gt: 0 }).withMessage('warehouseId required').toInt(),
    body('quantity').optional().isFloat({ gt: 0 }).withMessage('quantity must be > 0').toFloat(),
    body('cartons').optional().isFloat({ gt: 0 }).withMessage('cartons must be > 0').toFloat(),
    body('reorderLevel').optional().isFloat({ min: 0 }).withMessage('reorderLevel must be >= 0').toFloat(),
    body('locationId').optional().isInt({ gt: 0 }).withMessage('locationId must be positive').toInt(),
    body('locationCode').optional().isString().trim(),
    body('lotId').optional().isInt({ gt: 0 }).withMessage('lotId must be positive').toInt(),
    body('lotNumber').optional().isString().trim(),
    body('lotExpiry').optional().isISO8601().toDate(),
    body('lotManufactured').optional().isISO8601().toDate(),
    body('referenceId').optional(),
    body('referenceType').optional().isString().trim(),
    body('notes').optional().isString().trim(),
    body('idempotencyKey').optional().isString().trim(),
    body('cartons').optional().isFloat({ gt: 0 }).withMessage('cartons must be > 0').toFloat(),
  ],
  validate,
  async (req, res) => {
    try {
      const item = await InventoryModel.receive({
        productId: Number(req.body.productId),
        warehouseId: Number(req.body.warehouseId),
        quantity: Number(req.body.quantity) || (req.body.cartons ? Number(req.body.cartons) * (req.body.unitsPerCarton || 1) : undefined),
        referenceId: req.body.referenceId,
        referenceType: req.body.referenceType,
        notes: req.body.notes,
        idempotencyKey: req.body.idempotencyKey,
        reorderLevel: req.body.reorderLevel !== undefined ? Number(req.body.reorderLevel) : undefined,
        locationCode: req.body.locationCode || undefined,
        locationId: req.body.locationId !== undefined ? Number(req.body.locationId) : undefined,
        lotId: req.body.lotId !== undefined ? Number(req.body.lotId) : undefined,
        lotNumber: req.body.lotNumber || undefined,
        lotExpiry: req.body.lotExpiry || undefined,
        lotManufactured: req.body.lotManufactured || undefined,
      });
      try {
        await Audit.log({
          userId: req.user?.userId || null,
          eventType: 'inventory.receive',
          resourceType: 'inventory_transaction',
          resourceId: item?.id || null,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          meta: { productId: Number(req.body.productId), warehouseId: Number(req.body.warehouseId), quantity: Number(req.body.quantity) },
        });
      } catch (e) {
        console.error('Audit log failed', e);
      }
      res.json(item);
    } catch (err) {
      console.error(err);
      res.status(400).json({ error: err.message || 'Failed to receive stock' });
    }
  }
);

router.post(
  '/issue',
  [
    body('productId').isInt({ gt: 0 }).withMessage('productId required').toInt(),
    body('warehouseId').isInt({ gt: 0 }).withMessage('warehouseId required').toInt(),
    body('quantity').isFloat({ gt: 0 }).withMessage('quantity must be > 0').toFloat(),
    body('locationId').optional().isInt({ gt: 0 }).withMessage('locationId must be positive').toInt(),
    body('lotId').optional().isInt({ gt: 0 }).withMessage('lotId must be positive').toInt(),
    body('lotNumber').optional().isString().trim(),
    body('referenceId').optional(),
    body('referenceType').optional().isString().trim(),
    body('notes').optional().isString().trim(),
    body('idempotencyKey').optional().isString().trim(),
  ],
  validate,
  async (req, res) => {
    try {
      const quantityValue = req.body.quantity !== undefined ? Number(req.body.quantity) : (req.body.cartons ? Number(req.body.cartons) * (req.body.unitsPerCarton || 1) : undefined);
      if (!Number.isFinite(quantityValue) || quantityValue <= 0) {
        return res.status(400).json({ error: 'quantity or cartons required and must be > 0' });
      }
      const item = await InventoryModel.issue({
        productId: Number(req.body.productId),
        warehouseId: Number(req.body.warehouseId),
        quantity: Number(quantityValue),
        referenceId: req.body.referenceId,
        referenceType: req.body.referenceType,
        notes: req.body.notes,
        locationId: req.body.locationId !== undefined ? Number(req.body.locationId) : undefined,
        lotId: req.body.lotId !== undefined ? Number(req.body.lotId) : undefined,
        lotNumber: req.body.lotNumber || undefined,
        idempotencyKey: req.body.idempotencyKey || undefined,
      });
      try {
        await Audit.log({
          userId: req.user?.userId || null,
          eventType: 'inventory.issue',
          resourceType: 'inventory_transaction',
          resourceId: item?.id || null,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          meta: { productId: Number(req.body.productId), warehouseId: Number(req.body.warehouseId), quantity: Number(req.body.quantity) },
        });
      } catch (e) {
        console.error('Audit log failed', e);
      }
      res.json(item);
    } catch (err) {
      console.error(err);
      res.status(400).json({ error: err.message || 'Failed to issue stock' });
    }
  }
);

router.post(
  '/transfer',
  [
    body('productId').isInt({ gt: 0 }).withMessage('productId required').toInt(),
    body('fromWarehouseId').isInt({ gt: 0 }).withMessage('fromWarehouseId required').toInt(),
    body('toWarehouseId').isInt({ gt: 0 }).withMessage('toWarehouseId required').toInt(),
    body('quantity').optional().isFloat({ gt: 0 }).withMessage('quantity must be > 0').toFloat(),
    body('cartons').optional().isFloat({ gt: 0 }).withMessage('cartons must be > 0').toFloat(),
    body('fromLocationId').optional().isInt({ gt: 0 }).withMessage('fromLocationId must be positive').toInt(),
    body('toLocationId').optional().isInt({ gt: 0 }).withMessage('toLocationId must be positive').toInt(),
    body('lotId').optional().isInt({ gt: 0 }).withMessage('lotId must be positive').toInt(),
    body('lotNumber').optional().isString().trim(),
    body('lotExpiry').optional().isISO8601().toDate(),
    body('lotManufactured').optional().isISO8601().toDate(),
    body('notes').optional().isString().trim(),
    body('idempotencyKey').optional().isString().trim(),
  ],
  validate,
    async (req, res) => {
    try {
      const quantityValue = req.body.quantity !== undefined ? Number(req.body.quantity) : (req.body.cartons ? Number(req.body.cartons) * (req.body.unitsPerCarton || 1) : undefined);
      if (!Number.isFinite(quantityValue) || quantityValue <= 0) {
        return res.status(400).json({ error: 'quantity or cartons required and must be > 0' });
      }
      const result = await InventoryModel.transfer({
        productId: Number(req.body.productId),
        fromWarehouseId: Number(req.body.fromWarehouseId),
        toWarehouseId: Number(req.body.toWarehouseId),
        quantity: Number(quantityValue),
        notes: req.body.notes,
        fromLocationId: req.body.fromLocationId !== undefined ? Number(req.body.fromLocationId) : undefined,
        toLocationId: req.body.toLocationId !== undefined ? Number(req.body.toLocationId) : undefined,
        lotId: req.body.lotId !== undefined ? Number(req.body.lotId) : undefined,
        lotNumber: req.body.lotNumber || undefined,
        lotExpiry: req.body.lotExpiry || undefined,
        lotManufactured: req.body.lotManufactured || undefined,
        idempotencyKey: req.body.idempotencyKey || undefined,
      });
      try {
        await Audit.log({
          userId: req.user?.userId || null,
          eventType: 'inventory.transfer',
          resourceType: 'inventory_transaction',
          resourceId: result?.id || null,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          meta: {
            productId: Number(req.body.productId),
            fromWarehouseId: Number(req.body.fromWarehouseId),
            toWarehouseId: Number(req.body.toWarehouseId),
            quantity: Number(req.body.quantity),
          },
        });
      } catch (e) {
        console.error('Audit log failed', e);
      }
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(400).json({ error: err.message || 'Failed to transfer stock' });
    }
  }
);

router.post(
  '/adjust',
  [
    body('productId').isInt({ gt: 0 }).withMessage('productId required').toInt(),
    body('warehouseId').isInt({ gt: 0 }).withMessage('warehouseId required').toInt(),
    body('countedQuantity').optional().isFloat().withMessage('countedQuantity required').toFloat(),
    body('countedCartons').optional().isFloat().withMessage('countedCartons must be numeric').toFloat(),
    body('reorderLevel').optional().isFloat({ min: 0 }).withMessage('reorderLevel must be >= 0').toFloat(),
    body('locationId').optional().isInt({ gt: 0 }).withMessage('locationId must be positive').toInt(),
    body('locationCode').optional().isString().trim(),
    body('notes').optional().isString().trim(),
    body('idempotencyKey').optional().isString().trim(),
  ],
  validate,
  async (req, res) => {
    try {
      let countedQuantity = req.body.countedQuantity !== undefined ? Number(req.body.countedQuantity) : undefined;
      if (req.body.countedCartons !== undefined) {
        countedQuantity = Number(req.body.countedCartons) * (req.body.unitsPerCarton || 1);
      }
      if (!Number.isFinite(countedQuantity) || countedQuantity < 0) {
        return res.status(400).json({ error: 'countedQuantity or countedCartons required' });
      }
      const item = await InventoryModel.adjust({
        productId: Number(req.body.productId),
        warehouseId: Number(req.body.warehouseId),
        countedQuantity: Number(countedQuantity),
        reorderLevel: req.body.reorderLevel !== undefined ? Number(req.body.reorderLevel) : undefined,
        locationCode: req.body.locationCode || undefined,
        locationId: req.body.locationId !== undefined ? Number(req.body.locationId) : undefined,
        notes: req.body.notes,
        idempotencyKey: req.body.idempotencyKey || undefined,
      });
      try {
        await Audit.log({
          userId: req.user?.userId || null,
          eventType: 'inventory.adjust',
          resourceType: 'inventory_adjustment',
          resourceId: item?.result?.id || null,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          meta: { productId: Number(req.body.productId), warehouseId: Number(req.body.warehouseId), countedQuantity: Number(req.body.countedQuantity) },
        });
      } catch (e) {
        console.error('Audit log failed', e);
      }
      res.json(item);
    } catch (err) {
      console.error(err);
      res.status(400).json({ error: err.message || 'Failed to adjust stock' });
    }
  }
);

router.post(
  '/stocktakes',
  [
    body('warehouseId').isInt({ gt: 0 }).withMessage('warehouseId is required').toInt(),
    body('lines').isArray({ min: 1 }).withMessage('lines required'),
    body('lines.*.productId').isInt({ gt: 0 }).withMessage('productId is required').toInt(),
    body('lines.*.countedQuantity').optional().isFloat({ min: 0 }).withMessage('countedQuantity must be >= 0').toFloat(),
    body('lines.*.countedCartons').optional().isFloat({ min: 0 }).withMessage('countedCartons must be >= 0').toFloat(),
    body('lines.*.locationId').optional().isInt({ gt: 0 }).withMessage('locationId must be positive').toInt(),
    body('notes').optional().isString().trim(),
  ],
  validate,
  async (req, res) => {
  try {
    const warehouseId = Number(req.body.warehouseId);
    const notes = req.body.notes ? String(req.body.notes) : undefined;
    const lines = (req.body.lines || []).map((line) => ({
      ...line,
      productId: Number(line.productId),
      // allow either countedQuantity or countedCartons (cartons × unitsPerCarton)
      countedQuantity: line.countedQuantity !== undefined ? Number(line.countedQuantity) : (line.countedCartons !== undefined ? Number(line.countedCartons) * (line.unitsPerCarton || 1) : undefined),
      locationId: line.locationId ? Number(line.locationId) : undefined,
    }));

    const result = await InventoryModel.stocktake({ warehouseId, lines, notes, createdBy: null });
    try {
      await Audit.log({
        userId: req.user?.userId || null,
        eventType: 'inventory.stocktake.create',
        resourceType: 'stocktake_session',
        resourceId: result.session?.id || null,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        meta: { warehouseId, lineCount: lines.length },
      });
    } catch (e) {
      console.error('Audit log failed', e);
    }
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || 'Failed to record stocktake' });
  }
  }
);

router.get('/stocktakes', async (req, res) => {
  try {
    const warehouseId = req.query.warehouseId ? Number(req.query.warehouseId) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const items = await InventoryModel.listStocktakes({ warehouseId, limit });
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || 'Failed to load stocktakes' });
  }
});

router.get('/stocktakes/:id', async (req, res) => {
  try {
    const sessionId = Number(req.params.id);
    if (!Number.isFinite(sessionId) || sessionId <= 0) throw new Error('Invalid stocktake id');
    const lines = await InventoryModel.getStocktakeLines(sessionId);
    res.json({ lines });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || 'Failed to load stocktake details' });
  }
});

router.post(
  '/reserve',
  [
    body('productId').isInt({ gt: 0 }).withMessage('productId required').toInt(),
    body('warehouseId').isInt({ gt: 0 }).withMessage('warehouseId required').toInt(),
    body('quantity').isFloat({ gt: 0 }).withMessage('quantity must be > 0').toFloat(),
    body('referenceType').optional().isString().trim(),
    body('referenceId').optional().isInt({ gt: 0 }).withMessage('referenceId must be positive').toInt(),
    body('expiresAt').optional().isISO8601().toDate(),
    body('notes').optional().isString().trim(),
    body('locationId').optional().isInt({ gt: 0 }).withMessage('locationId must be positive').toInt(),
    body('lotId').optional().isInt({ gt: 0 }).withMessage('lotId must be positive').toInt(),
    body('lotNumber').optional().isString().trim(),
    body('idempotencyKey').optional().isString().trim(),
  ],
  validate,
  async (req, res) => {
    try {
      const result = await InventoryModel.reserve({
        productId: Number(req.body.productId),
        warehouseId: Number(req.body.warehouseId),
        quantity: Number(req.body.quantity),
        referenceType: req.body.referenceType || undefined,
        referenceId: req.body.referenceId !== undefined ? Number(req.body.referenceId) : undefined,
        expiresAt: req.body.expiresAt || undefined,
        notes: req.body.notes || undefined,
        locationId: req.body.locationId !== undefined ? Number(req.body.locationId) : undefined,
        lotId: req.body.lotId !== undefined ? Number(req.body.lotId) : undefined,
        lotNumber: req.body.lotNumber || undefined,
        idempotencyKey: req.body.idempotencyKey || undefined,
      });
      try {
        await Audit.log({
          userId: req.user?.userId || null,
          eventType: 'inventory.reserve',
          resourceType: 'inventory_reservation',
          resourceId: result?.id || null,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          meta: { productId: Number(req.body.productId), warehouseId: Number(req.body.warehouseId), quantity: Number(req.body.quantity) },
        });
      } catch (e) {
        console.error('Audit log failed', e);
      }
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(400).json({ error: err.message || 'Failed to reserve stock' });
    }
  }
);

router.post(
  '/release',
  [
    body('reservationId').isInt({ gt: 0 }).withMessage('reservationId required').toInt(),
    body('notes').optional().isString().trim(),
    body('idempotencyKey').optional().isString().trim(),
  ],
  validate,
  async (req, res) => {
    try {
      const result = await InventoryModel.releaseReservation({
        reservationId: Number(req.body.reservationId),
        notes: req.body.notes || undefined,
        idempotencyKey: req.body.idempotencyKey || undefined,
      });
      try {
        await Audit.log({
          userId: req.user?.userId || null,
          eventType: 'inventory.reserve.release',
          resourceType: 'inventory_reservation',
          resourceId: result?.id || Number(req.body.reservationId) || null,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          meta: { reservationId: Number(req.body.reservationId) },
        });
      } catch (e) {
        console.error('Audit log failed', e);
      }
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(400).json({ error: err.message || 'Failed to release reservation' });
    }
  }
);

module.exports = router;
