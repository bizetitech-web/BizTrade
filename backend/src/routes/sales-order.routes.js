const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const SalesOrder = require('../models/sales-order.model');

// Get all sales orders
router.get('/', authMiddleware.authenticate, [
    query('customerId').optional().isInt(),
    query('status').optional().isIn(['draft', 'submitted', 'approved', 'confirmed', 'shipped', 'delivered', 'cancelled']),
    query('search').optional().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const salesOrders = await SalesOrder.findAll(req.query);
        
        const totalCount = salesOrders.length > 0 ? parseInt(salesOrders[0].total_count) : 0;
        
        res.json({
            salesOrders,
            pagination: {
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 20,
                total: totalCount,
                pages: Math.ceil(totalCount / (req.query.limit || 20))
            }
        });
    } catch (error) {
        console.error('Get sales orders error:', error);
        res.status(500).json({ error: 'Failed to fetch sales orders' });
    }
});

// Sales order summary (aggregates for UI cards)
router.get('/summary', authMiddleware.authenticate, async (_req, res) => {
    try {
        const summary = await SalesOrder.getSummary();
        res.json(summary);
    } catch (error) {
        console.error('Get sales order summary error:', error);
        res.status(500).json({ error: 'Failed to fetch sales order summary' });
    }
});

// Recent activities for UI
router.get('/recent-activities', authMiddleware.authenticate, async (req, res) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 6, 1), 20);
        const activities = await SalesOrder.getRecentActivities(limit);
        res.json(activities);
    } catch (error) {
        console.error('Get sales order activities error:', error);
        res.status(500).json({ error: 'Failed to fetch recent activities' });
    }
});

// Get sales order by ID
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const salesOrder = await SalesOrder.findById(req.params.id);
        
        if (!salesOrder) {
            return res.status(404).json({ error: 'Sales order not found' });
        }
        
        // Get items
        const items = await SalesOrder.getItems(req.params.id);
        
        res.json({
            ...salesOrder,
            items
        });
    } catch (error) {
        console.error('Get sales order error:', error);
        res.status(500).json({ error: 'Failed to fetch sales order' });
    }
});

// Create sales order
router.post('/', authMiddleware.authenticate, authMiddleware.checkRole(['sales_manager','system_admin']), [
    body('soNumber').trim().notEmpty(),
    body('customerId').isInt(),
    body('orderDate').isISO8601().toDate(),
    body('currencyId').isInt(),
    body('items').isArray(),
    body('items.*.product_id').isInt(),
    body('items.*.quantity_ordered').isFloat({ min: 0.001 }),
    body('items.*.unit_price').isFloat({ min: 0 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const salesOrderData = {
            ...req.body,
            createdBy: req.user.userId
        };
        
        const salesOrder = await SalesOrder.create(salesOrderData);
        
        res.status(201).json(salesOrder);
    } catch (error) {
        console.error('Create sales order error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'SO number already exists' });
        } else if (error.message === 'Customer credit limit exceeded') {
            res.status(400).json({ error: 'Customer credit limit exceeded' });
        } else {
            res.status(500).json({ error: error.message || 'Failed to create sales order' });
        }
    }
});

// Update sales order
router.put('/:id', authMiddleware.authenticate, authMiddleware.checkRole(['sales_manager','system_admin']), [
    body('soNumber').trim().notEmpty(),
    body('customerId').isInt(),
    body('orderDate').isISO8601().toDate(),
    body('currencyId').isInt(),
    body('items').isArray(),
    body('items.*.product_id').isInt(),
    body('items.*.quantity_ordered').isFloat({ min: 0.001 }),
    body('items.*.unit_price').isFloat({ min: 0 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const updated = await SalesOrder.update(Number(req.params.id), {
            ...req.body,
            updatedBy: req.user.userId,
        });

        if (!updated) {
            return res.status(404).json({ error: 'Sales order not found' });
        }

        res.json(updated);
    } catch (error) {
        console.error('Update sales order error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'SO number already exists' });
        } else {
            res.status(500).json({ error: error.message || 'Failed to update sales order' });
        }
    }
});

// Update sales order status
router.put('/:id/status', authMiddleware.authenticate, authMiddleware.checkRole(['sales_manager','system_admin']), [
    body('status').isIn([
        'draft', 'submitted', 'credit_check', 'approved', 'rejected', 'confirmed',
        'picked', 'shipped', 'delivered', 'invoiced', 'paid', 'cancelled'
    ])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const salesOrder = await SalesOrder.updateStatus(
            req.params.id,
            req.body.status,
            req.user.userId
        );

        if (!salesOrder) {
            return res.status(404).json({ error: 'Sales order not found' });
        }

        res.json(salesOrder);
    } catch (error) {
        console.error('Update sales order status error:', error);
        if (error.message === 'INVALID_STATUS_TRANSITION') {
            res.status(400).json({
                error: `Cannot change status from ${error.currentStatus} to ${req.body.status}`,
                allowedNextStatuses: error.allowed,
            });
        } else {
            res.status(500).json({ error: 'Failed to update sales order status' });
        }
    }
});

// Update shipped quantity
router.put('/items/:id/ship', authMiddleware.authenticate, authMiddleware.checkRole(['warehouse_manager','logistics_manager','system_admin']), [
    body('shippedQuantity').isFloat({ min: 0 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const item = await SalesOrder.updateShippedQuantity(
            req.params.id,
            req.body.shippedQuantity
        );
        
        if (!item) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        res.json(item);
    } catch (error) {
        console.error('Update shipped quantity error:', error);
        res.status(500).json({ error: 'Failed to update shipped quantity' });
    }
});

module.exports = router;