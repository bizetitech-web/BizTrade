const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const Audit = require('../models/audit.model');
const Customer = require('../models/customer.model');

// List customers
router.get('/', authMiddleware.authenticate, async (req, res) => {
    try {
        const { page = 1, limit = 50, search, tier, industry } = req.query;
        const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
        const rows = await Customer.findAll({ limit: parseInt(limit, 10), offset, search, tier, industry });
        res.json(rows);
    } catch (error) {
        console.error('List customers error:', error);
        res.status(500).json({ error: 'Failed to fetch customers', details: error.message });
    }
});

// Summary
router.get('/summary', authMiddleware.authenticate, async (req, res) => {
    try {
        const s = await Customer.getSummary();
        res.json({ total: parseInt(s.total, 10), gold: parseInt(s.gold || 0, 10), silver: parseInt(s.silver || 0, 10), bronze: parseInt(s.bronze || 0, 10) });
    } catch (error) {
        console.error('Get customers summary error:', error);
        res.status(500).json({ error: 'Failed to fetch customers summary' });
    }
});

// Get by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const c = await Customer.findById(req.params.id);
        if (!c) return res.status(404).json({ error: 'Customer not found' });
        res.json(c);
    } catch (error) {
        console.error('Get customer error:', error);
        res.status(500).json({ error: 'Failed to fetch customer' });
    }
});

// Create
router.post('/', authMiddleware.authenticate, rbac.requirePermission('customers:create'), async (req, res) => {
    try {
        const payload = req.body;
        const created = await Customer.create(payload);
        try { await Audit.log({ userId: req.user.userId, eventType: 'customer.create', resourceType: 'customer', resourceId: created.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.status(201).json(created);
    } catch (error) {
        console.error('Create customer error:', error);
        res.status(500).json({ error: 'Failed to create customer', details: error.message });
    }
});

// Update
router.put('/:id', authMiddleware.authenticate, rbac.requirePermission('customers:update'), async (req, res) => {
    try {
        const updated = await Customer.update(req.params.id, req.body);
        if (!updated) return res.status(404).json({ error: 'Customer not found' });
        try { await Audit.log({ userId: req.user.userId, eventType: 'customer.update', resourceType: 'customer', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.json(updated);
    } catch (error) {
        console.error('Update customer error:', error);
        res.status(500).json({ error: 'Failed to update customer', details: error.message });
    }
});

// Delete
router.delete('/:id', authMiddleware.authenticate, rbac.requirePermission('customers:delete'), async (req, res) => {
    try {
        const d = await Customer.delete(req.params.id);
        if (!d) return res.status(404).json({ error: 'Customer not found' });
        try { await Audit.log({ userId: req.user.userId, eventType: 'customer.delete', resourceType: 'customer', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.json({ message: 'Customer deleted' });
    } catch (error) {
        console.error('Delete customer error:', error);
        res.status(500).json({ error: 'Failed to delete customer' });
    }
});

module.exports = router;
