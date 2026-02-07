const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');

// List quality checks
router.get('/', authMiddleware.authenticate, [
    query('checkType').optional().trim(),
    query('entityType').optional().trim(),
    query('overallStatus').optional().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const QualityControl = require('../models/quality-control.model');
        const checks = await QualityControl.findAll(req.query);
        res.json(checks);
    } catch (error) {
        console.error('Get quality checks error:', error);
        res.status(500).json({ error: 'Failed to fetch quality checks' });
    }
});

// Get quality check by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const QualityControl = require('../models/quality-control.model');
        const check = await QualityControl.findById(req.params.id);
        if (!check) return res.status(404).json({ error: 'Quality check not found' });
        res.json(check);
    } catch (error) {
        console.error('Get quality check error:', error);
        res.status(500).json({ error: 'Failed to fetch quality check' });
    }
});

// Create quality check
router.post('/', authMiddleware.authenticate, [
    body('checkType').trim().notEmpty(),
    body('entityType').trim().notEmpty(),
    body('entityId').isInt(),
    body('checkDate').isISO8601().toDate(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const qcData = {
            ...req.body,
            createdBy: req.user.userId
        };

        const QualityControl = require('../models/quality-control.model');
        const created = await QualityControl.create(qcData);
        res.status(201).json(created);
    } catch (error) {
        console.error('Create quality check error:', error);
        res.status(500).json({ error: 'Failed to create quality check' });
    }
});

// Get items for a quality check
router.get('/:id/items', authMiddleware.authenticate, async (req, res) => {
    try {
        const QualityControl = require('../models/quality-control.model');
        const items = await QualityControl.getItems(req.params.id);
        res.json(items);
    } catch (error) {
        console.error('Get quality items error:', error);
        res.status(500).json({ error: 'Failed to fetch quality items' });
    }
});

// Add item to quality check
router.post('/:id/items', authMiddleware.authenticate, [
    body('productId').isInt(),
    body('quantityChecked').isFloat({ gt: 0 }),
    body('quantityPassed').isFloat({ min: 0 }),
    body('quantityRejected').isFloat({ min: 0 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const QualityControl = require('../models/quality-control.model');
        const item = await QualityControl.addItem(req.params.id, req.body);
        res.status(201).json(item);
    } catch (error) {
        console.error('Add quality item error:', error);
        res.status(500).json({ error: 'Failed to add quality item' });
    }
});

// Supplier and product stats
router.get('/supplier/:supplierId/stats', authMiddleware.authenticate, async (req, res) => {
    try {
        const QualityControl = require('../models/quality-control.model');
        const stats = await QualityControl.getSupplierQualityStats(req.params.supplierId);
        res.json(stats);
    } catch (error) {
        console.error('Get supplier quality stats error:', error);
        res.status(500).json({ error: 'Failed to fetch supplier stats' });
    }
});

router.get('/product/:productId/stats', authMiddleware.authenticate, async (req, res) => {
    try {
        const QualityControl = require('../models/quality-control.model');
        const stats = await QualityControl.getProductQualityStats(req.params.productId);
        res.json(stats);
    } catch (error) {
        console.error('Get product quality stats error:', error);
        res.status(500).json({ error: 'Failed to fetch product stats' });
    }
});

module.exports = router;
