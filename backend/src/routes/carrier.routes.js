const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const Audit = require('../models/audit.model');
const Carrier = require('../models/carrier.model');

// List carriers
router.get('/', authMiddleware.authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 50, search, carrierType } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const rows = await Carrier.findAll({
      limit: parseInt(limit, 10),
      offset,
      search,
      carrierType,
    });
    res.json(rows);
  } catch (error) {
    console.error('List carriers error:', error);
    res.status(500).json({ error: 'Failed to fetch carriers', details: error.message });
  }
});

// Summary
router.get('/summary', authMiddleware.authenticate, async (req, res) => {
  try {
    const s = await Carrier.getSummary();
    const asInt = (v) => parseInt(v || 0, 10);
    res.json({
      total: asInt(s.total),
      airlines: asInt(s.airlines),
      shipping_lines: asInt(s.shipping_lines),
      trucking: asInt(s.trucking),
      couriers: asInt(s.couriers),
      forwarders: asInt(s.forwarders),
      brokers: asInt(s.brokers),
    });
  } catch (error) {
    console.error('Get carriers summary error:', error);
    res.status(500).json({ error: 'Failed to fetch carriers summary' });
  }
});

// Get by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const c = await Carrier.findById(req.params.id);
    if (!c) return res.status(404).json({ error: 'Carrier not found' });
    res.json(c);
  } catch (error) {
    console.error('Get carrier error:', error);
    res.status(500).json({ error: 'Failed to fetch carrier' });
  }
});

// Create
router.post('/', authMiddleware.authenticate, rbac.requirePermission('carriers:create'), async (req, res) => {
  try {
    const created = await Carrier.create(req.body);
    try { await Audit.log({ userId: req.user.userId, eventType: 'carrier.create', resourceType: 'carrier', resourceId: created.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
    res.status(201).json(created);
  } catch (error) {
    console.error('Create carrier error:', error);
    res.status(500).json({ error: 'Failed to create carrier', details: error.message });
  }
});

// Update
router.put('/:id', authMiddleware.authenticate, rbac.requirePermission('carriers:update'), async (req, res) => {
  try {
    const updated = await Carrier.update(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Carrier not found' });
    try { await Audit.log({ userId: req.user.userId, eventType: 'carrier.update', resourceType: 'carrier', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
    res.json(updated);
  } catch (error) {
    console.error('Update carrier error:', error);
    res.status(500).json({ error: 'Failed to update carrier', details: error.message });
  }
});

// Delete
router.delete('/:id', authMiddleware.authenticate, rbac.requirePermission('carriers:delete'), async (req, res) => {
  try {
    const d = await Carrier.delete(req.params.id);
    if (!d) return res.status(404).json({ error: 'Carrier not found' });
    try { await Audit.log({ userId: req.user.userId, eventType: 'carrier.delete', resourceType: 'carrier', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
    res.json({ message: 'Carrier deleted' });
  } catch (error) {
    console.error('Delete carrier error:', error);
    res.status(500).json({ error: 'Failed to delete carrier' });
  }
});

module.exports = router;
