const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const PurchaseOrder = require('../models/purchase-order.model');

// Get all purchase orders
router.get('/', authMiddleware.authenticate, [
    query('supplierId').optional().isInt(),
    query('status').optional().isIn(['draft', 'submitted', 'approved', 'sent', 'confirmed', 'completed', 'cancelled']),
    query('search').optional().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const purchaseOrders = await PurchaseOrder.findAll(req.query);
        
        const totalCount = purchaseOrders.length > 0 ? parseInt(purchaseOrders[0].total_count) : 0;
        
        res.json({
            purchaseOrders,
            pagination: {
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 20,
                total: totalCount,
                pages: Math.ceil(totalCount / (req.query.limit || 20))
            }
        });
    } catch (error) {
        console.error('Get purchase orders error:', error);
        res.status(500).json({ error: 'Failed to fetch purchase orders' });
    }
});

// Purchase order summary for UI cards
router.get('/summary', authMiddleware.authenticate, async (_req, res) => {
    try {
        const summary = await PurchaseOrder.getSummary();
        res.json(summary);
    } catch (error) {
        console.error('Get purchase order summary error:', error);
        res.status(500).json({ error: 'Failed to fetch purchase order summary' });
    }
});

// Recent activities for purchase orders
router.get('/recent-activities', authMiddleware.authenticate, async (req, res) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 6, 1), 20);
        const activities = await PurchaseOrder.getRecentActivities(limit);
        res.json(activities);
    } catch (error) {
        console.error('Get purchase order activities error:', error);
        res.status(500).json({ error: 'Failed to fetch recent activities' });
    }
});

// Get purchase order by ID
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const purchaseOrder = await PurchaseOrder.findById(req.params.id);
        
        if (!purchaseOrder) {
            return res.status(404).json({ error: 'Purchase order not found' });
        }
        
        // Get items
        const items = await PurchaseOrder.getItems(req.params.id);
        
        res.json({
            ...purchaseOrder,
            items
        });
    } catch (error) {
        console.error('Get purchase order error:', error);
        res.status(500).json({ error: 'Failed to fetch purchase order' });
    }
});

// Create purchase order
router.post('/', authMiddleware.authenticate, [
    body('poNumber').trim().notEmpty(),
    body('supplierId').isInt(),
    body('orderDate').isISO8601().toDate(),
    body('currencyId').isInt(),
    body('items').isArray(),
    body('items.*.product_id').isInt(),
    body('items.*.quantity_ordered').isFloat({ min: 0.001 }),
    body('items.*.unit_cost').isFloat({ min: 0 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const purchaseOrderData = {
            ...req.body,
            createdBy: req.user.userId
        };
        
        const purchaseOrder = await PurchaseOrder.create(purchaseOrderData);
        
        res.status(201).json(purchaseOrder);
    } catch (error) {
        console.error('Create purchase order error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'PO number already exists' });
        } else {
            res.status(500).json({ error: error.message || 'Failed to create purchase order' });
        }
    }
});

// Update purchase order (full update)
router.put('/:id', authMiddleware.authenticate, [
    body('poNumber').trim().notEmpty(),
    body('supplierId').isInt(),
    body('orderDate').isISO8601().toDate(),
    body('currencyId').isInt(),
    body('status').optional().isIn(['draft', 'submitted', 'approved', 'sent', 'confirmed', 'completed', 'cancelled']),
    body('items').isArray({ min: 1 }),
    body('items.*.product_id').isInt(),
    body('items.*.quantity_ordered').isFloat({ min: 0.001 }),
    body('items.*.unit_cost').isFloat({ min: 0 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const payload = {
            poNumber: req.body.poNumber,
            supplierId: req.body.supplierId,
            orderDate: req.body.orderDate,
            expectedDeliveryDate: req.body.expectedDeliveryDate || null,
            currencyId: req.body.currencyId,
            priority: req.body.priority || 'normal',
            status: req.body.status || 'draft',
            notes: req.body.notes,
            items: req.body.items || [],
        };

        const updated = await PurchaseOrder.update(req.params.id, payload, req.user.userId);

        if (!updated) {
            return res.status(404).json({ error: 'Purchase order not found' });
        }

        res.json(updated);
    } catch (error) {
        console.error('Update purchase order error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'PO number already exists' });
        } else {
            res.status(500).json({ error: error.message || 'Failed to update purchase order' });
        }
    }
});

// Update purchase order status
router.put('/:id/status', authMiddleware.authenticate, [
    body('status').isIn(['draft', 'submitted', 'approved', 'sent', 'confirmed', 'completed', 'cancelled'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const purchaseOrder = await PurchaseOrder.updateStatus(
            req.params.id,
            req.body.status,
            req.user.userId
        );
        
        if (!purchaseOrder) {
            return res.status(404).json({ error: 'Purchase order not found' });
        }
        
        res.json(purchaseOrder);
    } catch (error) {
        console.error('Update purchase order status error:', error);
        res.status(500).json({ error: 'Failed to update purchase order status' });
    }
});

// Update received quantity
router.put('/items/:id/receive', authMiddleware.authenticate, [
    body('receivedQuantity').isFloat({ min: 0 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const item = await PurchaseOrder.updateReceivedQuantity(
            req.params.id,
            req.body.receivedQuantity
        );
        
        if (!item) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        res.json(item);
    } catch (error) {
        console.error('Update received quantity error:', error);
        res.status(500).json({ error: 'Failed to update received quantity' });
    }
});

module.exports = router;