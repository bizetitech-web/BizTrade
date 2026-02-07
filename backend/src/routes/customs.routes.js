const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const Customs = require('../models/customs.model');

// Get all customs declarations
router.get('/', authMiddleware.authenticate, [
    query('declarationType').optional().isIn(['import', 'export']),
    query('status').optional().isIn(['draft', 'filed', 'under_review', 'approved', 'rejected', 'paid']),
    query('search').optional().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const declarations = await Customs.findAll(req.query);
        
        const totalCount = declarations.length > 0 ? parseInt(declarations[0].total_count) : 0;
        
        res.json({
            declarations,
            pagination: {
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 20,
                total: totalCount,
                pages: Math.ceil(totalCount / (req.query.limit || 20))
            }
        });
    } catch (error) {
        console.error('Get customs declarations error:', error);
        res.status(500).json({ error: 'Failed to fetch customs declarations' });
    }
});

// Get customs declaration by ID
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const declaration = await Customs.findById(req.params.id);
        
        if (!declaration) {
            return res.status(404).json({ error: 'Customs declaration not found' });
        }
        
        // Get items and required documents
        const items = await Customs.getItems(req.params.id);
        const requiredDocuments = await Customs.getRequiredDocuments(declaration.shipment_id);
        
        res.json({
            ...declaration,
            items,
            requiredDocuments
        });
    } catch (error) {
        console.error('Get customs declaration error:', error);
        res.status(500).json({ error: 'Failed to fetch customs declaration' });
    }
});

// Create customs declaration
router.post('/', authMiddleware.authenticate, [
    body('declarationNumber').trim().notEmpty(),
    body('shipmentId').isInt(),
    body('declarationType').isIn(['import', 'export']),
    body('declarationDate').isISO8601().toDate(),
    body('declaredValue').isFloat({ min: 0 }),
    body('currencyId').isInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const declarationData = {
            ...req.body,
            createdBy: req.user.userId
        };
        
        const declaration = await Customs.create(declarationData);
        
        res.status(201).json(declaration);
    } catch (error) {
        console.error('Create customs declaration error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'Declaration number already exists' });
        } else {
            res.status(500).json({ error: error.message || 'Failed to create customs declaration' });
        }
    }
});

// Update customs declaration status
router.put('/:id/status', authMiddleware.authenticate, [
    body('status').isIn(['draft', 'filed', 'under_review', 'approved', 'rejected', 'paid'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const declaration = await Customs.updateStatus(
            req.params.id,
            req.body.status,
            req.user.userId
        );
        
        if (!declaration) {
            return res.status(404).json({ error: 'Customs declaration not found' });
        }
        
        res.json(declaration);
    } catch (error) {
        console.error('Update customs declaration status error:', error);
        res.status(500).json({ error: 'Failed to update customs declaration status' });
    }
});

// Add declaration item
router.post('/:id/items', authMiddleware.authenticate, [
    body('productId').isInt(),
    body('quantity').isFloat({ min: 0.001 }),
    body('unitValue').isFloat({ min: 0 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const item = await Customs.addItem(
            req.params.id,
            req.body
        );
        
        res.status(201).json(item);
    } catch (error) {
        console.error('Add declaration item error:', error);
        res.status(500).json({ error: 'Failed to add declaration item' });
    }
});

// Get required documents for shipment
router.get('/shipment/:id/documents', authMiddleware.authenticate, async (req, res) => {
    try {
        const requiredDocuments = await Customs.getRequiredDocuments(req.params.id);
        
        res.json(requiredDocuments);
    } catch (error) {
        console.error('Get required documents error:', error);
        res.status(500).json({ error: 'Failed to fetch required documents' });
    }
});

module.exports = router;