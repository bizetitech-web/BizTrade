const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const InventoryLot = require('../models/inventoryLot.model');

// List lots for a product in a warehouse
router.get('/:productId/lots', authMiddleware.authenticate, [param('productId').isInt()], async (req, res) => {
  try {
    const warehouseId = req.query.warehouseId;
    if (!warehouseId) return res.status(400).json({ error: 'warehouseId query param required' });
    const rows = await InventoryLot.findByProduct(req.params.productId, warehouseId);
    res.json({ lots: rows });
  } catch (err) {
    console.error('Get product lots error:', err);
    res.status(500).json({ error: 'Failed to fetch lots' });
  }
});

// Create lot for product
router.post('/:productId/lots', authMiddleware.authenticate, [param('productId').isInt(), body('warehouseId').isInt(), body('lotNumber').trim().notEmpty()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const created = await InventoryLot.create({ productId: req.params.productId, warehouseId: req.body.warehouseId, lotNumber: req.body.lotNumber, expiresAt: req.body.expiresAt || null, manufacturedAt: req.body.manufacturedAt || null, meta: req.body.meta || null });
    res.status(201).json(created);
  } catch (err) {
    console.error('Create lot error:', err);
    res.status(500).json({ error: 'Failed to create lot' });
  }
});

// Update lot
router.put('/lots/:id', authMiddleware.authenticate, [param('id').isInt()], async (req, res) => {
  try {
    const updated = await InventoryLot.update(req.params.id, { lotNumber: req.body.lotNumber, expiresAt: req.body.expiresAt, manufacturedAt: req.body.manufacturedAt, meta: req.body.meta });
    res.json(updated);
  } catch (err) {
    console.error('Update lot error:', err);
    res.status(500).json({ error: 'Failed to update lot' });
  }
});

// Delete lot
router.delete('/lots/:id', authMiddleware.authenticate, [param('id').isInt()], async (req, res) => {
  try {
    await InventoryLot.remove(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('Delete lot error:', err);
    res.status(500).json({ error: 'Failed to delete lot' });
  }
});

module.exports = router;
