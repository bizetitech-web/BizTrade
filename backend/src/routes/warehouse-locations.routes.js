const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const WarehouseLocation = require('../models/warehouseLocation.model');

// List locations for a warehouse
router.get('/:warehouseId/locations', authMiddleware.authenticate, [param('warehouseId').isInt()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const rows = await WarehouseLocation.findByWarehouse(req.params.warehouseId);
    res.json({ locations: rows });
  } catch (err) {
    console.error('Get warehouse locations error:', err);
    const detail = process.env.NODE_ENV !== 'production' ? err.message : undefined;
    const payload = { error: 'Failed to fetch locations' };
    if (detail) payload.detail = detail;
    res.status(500).json(payload);
  }
});

// Create location
router.post('/:warehouseId/locations', authMiddleware.authenticate, [param('warehouseId').isInt(), body('code').trim().notEmpty(), body('name').trim().notEmpty()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const created = await WarehouseLocation.create({ warehouseId: req.params.warehouseId, code: req.body.code, name: req.body.name, meta: req.body.meta || null, isActive: req.body.isActive !== false });
    res.status(201).json(created);
  } catch (err) {
    console.error('Create location error:', err);
    const detail = process.env.NODE_ENV !== 'production' ? err.message : undefined;
    const payload = { error: 'Failed to create location' };
    if (detail) payload.detail = detail;
    res.status(500).json(payload);
  }
});

// Update location
router.put('/locations/:id', authMiddleware.authenticate, [param('id').isInt()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const updated = await WarehouseLocation.update(req.params.id, { code: req.body.code, name: req.body.name, meta: req.body.meta, isActive: req.body.isActive });
    res.json(updated);
  } catch (err) {
    console.error('Update location error:', err);
    const detail = process.env.NODE_ENV !== 'production' ? err.message : undefined;
    const payload = { error: 'Failed to update location' };
    if (detail) payload.detail = detail;
    res.status(500).json(payload);
  }
});

// Delete location
router.delete('/locations/:id', authMiddleware.authenticate, [param('id').isInt()], async (req, res) => {
  try {
    await WarehouseLocation.remove(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('Delete location error:', err);
    const detail = process.env.NODE_ENV !== 'production' ? err.message : undefined;
    const payload = { error: 'Failed to delete location' };
    if (detail) payload.detail = detail;
    res.status(500).json(payload);
  }
});

module.exports = router;
