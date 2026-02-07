const express = require('express');
const router = express.Router();
const { body, query, validationResult, param } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const Warehouse = require('../models/warehouse.model');
const Address = require('../models/address.model');

// List warehouses
router.get('/', authMiddleware.authenticate, [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().trim(),
  query('isActive').optional().isBoolean().toBoolean(),
  query('deleted').optional().isBoolean().toBoolean(),
  query('includeDeleted').optional().isBoolean().toBoolean(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const rows = await Warehouse.findAll({ ...req.query, page, limit });
    const total = rows.length > 0 ? Number(rows[0].total_count) : 0;
    res.json({ warehouses: rows, pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    console.error('Get warehouses error:', err);
    res.status(500).json({ error: 'Failed to fetch warehouses' });
  }
});

// Summary
router.get('/summary', authMiddleware.authenticate, async (req, res) => {
  try {
    const summary = await Warehouse.summary();
    res.json(summary);
  } catch (err) {
    console.error('Warehouse summary error:', err);
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
});

// Get warehouse by id
router.get('/:id', authMiddleware.authenticate, [param('id').isInt()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const wh = await Warehouse.findById(req.params.id);
    if (!wh) return res.status(404).json({ error: 'Warehouse not found' });
    res.json(wh);
  } catch (err) {
    console.error('Get warehouse error:', err);
    res.status(500).json({ error: 'Failed to fetch warehouse' });
  }
});

// Create warehouse
router.post('/', authMiddleware.authenticate, [
  body('name').trim().notEmpty(),
  body('code').trim().notEmpty(),
  body('address').custom((value) => {
    if (!value || typeof value !== 'object') throw new Error('address is required');
    if (!value.addressLine1 || !value.addressLine1.trim()) throw new Error('addressLine1 is required');
    if (!value.city || !value.city.trim()) throw new Error('city is required');
    return true;
  }),
  body('address.addressTypeId').optional().isInt(),
  body('address.countryId').optional().isInt(),
  body('managerUserId').optional().isInt(),
  body('meta').optional(),
  body('isActive').optional().isBoolean(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const addressPayload = {
      addressLine1: req.body.address.addressLine1,
      addressLine2: req.body.address.addressLine2,
      city: req.body.address.city,
      stateProvince: req.body.address.stateProvince,
      postalCode: req.body.address.postalCode,
      countryId: req.body.address.countryId,
      addressTypeId: req.body.address.addressTypeId,
    };

    const created = await Warehouse.create({
      name: req.body.name,
      code: req.body.code,
      address: addressPayload,
      managerUserId: req.body.managerUserId,
      meta: req.body.meta,
      isActive: req.body.isActive,
    });
    const withAddress = await Warehouse.findById(created.id);
    res.status(201).json(withAddress);
  } catch (err) {
    console.error('Create warehouse error:', err);
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Warehouse code must be unique' });
    }
    res.status(500).json({ error: 'Failed to create warehouse' });
  }
});

// Update warehouse
router.put('/:id', authMiddleware.authenticate, [
  param('id').isInt(),
  body('name').optional().trim().notEmpty(),
  body('code').optional().trim().notEmpty(),
  body('address.addressLine1').optional().trim().notEmpty(),
  body('address.city').optional().trim().notEmpty(),
  body('address.addressLine2').optional().trim(),
  body('address.stateProvince').optional().trim(),
  body('address.postalCode').optional().trim(),
  body('address.addressTypeId').optional().isInt(),
  body('address.countryId').optional().isInt(),
  body('managerUserId').optional().isInt(),
  body('meta').optional(),
  body('isActive').optional().isBoolean(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await Warehouse.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Warehouse not found' });

    if (req.body.address) {
      await Address.update(existing.address_id, {
        address_line1: req.body.address.addressLine1,
        address_line2: req.body.address.addressLine2,
        city: req.body.address.city,
        state_province: req.body.address.stateProvince,
        postal_code: req.body.address.postalCode,
        country_id: req.body.address.countryId,
        address_type_id: req.body.address.addressTypeId,
      });
    }

    await Warehouse.update(req.params.id, {
      name: req.body.name,
      code: req.body.code,
      managerUserId: req.body.managerUserId,
      meta: req.body.meta,
      isActive: req.body.isActive,
    });

    const updatedWithAddress = await Warehouse.findById(req.params.id);
    res.json(updatedWithAddress);
  } catch (err) {
    console.error('Update warehouse error:', err);
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Warehouse code must be unique' });
    }
    res.status(500).json({ error: 'Failed to update warehouse' });
  }
});

// Soft delete warehouse
router.delete('/:id', authMiddleware.authenticate, [param('id').isInt()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    await Warehouse.delete(req.params.id, req.user?.userId);
    res.json({ message: 'Warehouse deleted' });
  } catch (err) {
    console.error('Delete warehouse error:', err);
    res.status(500).json({ error: 'Failed to delete warehouse' });
  }
});

// Restore warehouse
router.put('/:id/undelete', authMiddleware.authenticate, [param('id').isInt()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const restored = await Warehouse.restore(req.params.id, req.user?.userId);
    if (!restored) return res.status(404).json({ error: 'Warehouse not found' });
    const withAddress = await Warehouse.findById(req.params.id);
    res.json(withAddress);
  } catch (err) {
    console.error('Restore warehouse error:', err);
    res.status(500).json({ error: 'Failed to restore warehouse' });
  }
});

module.exports = router;
