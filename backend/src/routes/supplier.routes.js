const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const Audit = require('../models/audit.model');
const Supplier = require('../models/supplier.model');

// List suppliers
router.get('/', authMiddleware.authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 50, search, supplierType } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const rows = await Supplier.findAll({
      limit: parseInt(limit, 10),
      offset,
      search,
      supplierType,
    });
    res.json(rows);
  } catch (error) {
    console.error('List suppliers error:', error);
    res.status(500).json({ error: 'Failed to fetch suppliers', details: error.message });
  }
});

// Summary
router.get('/summary', authMiddleware.authenticate, async (req, res) => {
  try {
    const s = await Supplier.getSummary();
    const asInt = (v) => parseInt(v || 0, 10);
    res.json({
      total: asInt(s.total),
      manufacturers: asInt(s.manufacturers),
      distributors: asInt(s.distributors),
      wholesalers: asInt(s.wholesalers),
      brokers: asInt(s.brokers),
      agents: asInt(s.agents),
    });
  } catch (error) {
    console.error('Get suppliers summary error:', error);
    res.status(500).json({ error: 'Failed to fetch suppliers summary' });
  }
});

// Get by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const s = await Supplier.findById(req.params.id);
    if (!s) return res.status(404).json({ error: 'Supplier not found' });
    res.json(s);
  } catch (error) {
    console.error('Get supplier error:', error);
    res.status(500).json({ error: 'Failed to fetch supplier' });
  }
});

// Create
router.post('/', authMiddleware.authenticate, rbac.requirePermission('suppliers:create'), async (req, res) => {
  try {
    const created = await Supplier.create(req.body);
    try { await Audit.log({ userId: req.user.userId, eventType: 'supplier.create', resourceType: 'supplier', resourceId: created.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
    res.status(201).json(created);
  } catch (error) {
    console.error('Create supplier error:', error);
    res.status(500).json({ error: 'Failed to create supplier', details: error.message });
  }
});

// Update
router.put('/:id', authMiddleware.authenticate, rbac.requirePermission('suppliers:update'), async (req, res) => {
  try {
    const updated = await Supplier.update(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Supplier not found' });
    try { await Audit.log({ userId: req.user.userId, eventType: 'supplier.update', resourceType: 'supplier', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
    res.json(updated);
  } catch (error) {
    console.error('Update supplier error:', error);
    res.status(500).json({ error: 'Failed to update supplier', details: error.message });
  }
});

// Delete
router.delete('/:id', authMiddleware.authenticate, rbac.requirePermission('suppliers:delete'), async (req, res) => {
  try {
    const d = await Supplier.delete(req.params.id);
    if (!d) return res.status(404).json({ error: 'Supplier not found' });
    try { await Audit.log({ userId: req.user.userId, eventType: 'supplier.delete', resourceType: 'supplier', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
    res.json({ message: 'Supplier deleted' });
  } catch (error) {
    console.error('Delete supplier error:', error);
    res.status(500).json({ error: 'Failed to delete supplier' });
  }
});

module.exports = router;