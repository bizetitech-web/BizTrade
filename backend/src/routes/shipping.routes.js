const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const Shipping = require('../models/shipping.model');

// Get all shipments
router.get('/', authMiddleware.authenticate, [
    query('carrierId').optional().isInt(),
    query('poId').optional().isInt(),
    query('soId').optional().isInt(),
    query('method').optional().isIn(['sea', 'air', 'land', 'courier']),
    query('status').optional().isIn(['booked', 'in_transit', 'at_port', 'customs_clearance', 'delivered']),
    query('search').optional().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const shipments = await Shipping.findAll(req.query);
        
        const totalCount = shipments.length > 0 ? parseInt(shipments[0].total_count) : 0;
        
        res.json({
            shipments,
            pagination: {
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 20,
                total: totalCount,
                pages: Math.ceil(totalCount / (req.query.limit || 20))
            }
        });
    } catch (error) {
        console.error('Get shipments error:', error);
        res.status(500).json({ error: 'Failed to fetch shipments' });
    }
});

// Get shipment by ID
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const shipment = await Shipping.findById(req.params.id);
        
        if (!shipment) {
            return res.status(404).json({ error: 'Shipment not found' });
        }
        
        // Get items and costs
        const items = await Shipping.getItems(req.params.id);
        const landedCosts = await Shipping.getLandedCosts(req.params.id);
        
        res.json({
            ...shipment,
            items,
            landedCosts
        });
    } catch (error) {
        console.error('Get shipment error:', error);
        res.status(500).json({ error: 'Failed to fetch shipment' });
    }
});

// Create shipment
router.post('/', authMiddleware.authenticate, [
    body('shipmentReference').trim().notEmpty(),
    body('shippingMethod').isIn(['sea', 'air', 'land', 'courier']),
    body('currencyId').isInt(),
    body('items').optional().isArray(),
    body('items.*.product_id').optional().isInt(),
    body('items.*.quantity_shipped').optional().isFloat({ min: 0.001 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const shipmentData = {
            ...req.body,
            createdBy: req.user.userId
        };
        
        const shipment = await Shipping.create(shipmentData);
        
        res.status(201).json(shipment);
    } catch (error) {
        console.error('Create shipment error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'Shipment reference already exists' });
        } else {
            res.status(500).json({ error: error.message || 'Failed to create shipment' });
        }
    }
});

// Update shipment status
router.put('/:id/status', authMiddleware.authenticate, [
    body('status').isIn(['booked', 'in_transit', 'at_port', 'customs_clearance', 'delivered'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const shipment = await Shipping.updateStatus(
            req.params.id,
            req.body.status
        );
        
        if (!shipment) {
            return res.status(404).json({ error: 'Shipment not found' });
        }
        
        res.json(shipment);
    } catch (error) {
        console.error('Update shipment status error:', error);
        res.status(500).json({ error: 'Failed to update shipment status' });
    }
});

// Summary cards
router.get('/summary/cards', authMiddleware.authenticate, async (_req, res) => {
    try {
        const summary = await Shipping.getSummary();
        res.json(summary);
    } catch (error) {
        console.error('Get shipment summary error:', error);
        res.status(500).json({ error: 'Failed to fetch shipment summary' });
    }
});

// Recent activities
router.get('/recent-activities', authMiddleware.authenticate, async (req, res) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 6, 1), 20);
        const activities = await Shipping.getRecentActivities(limit);
        res.json(activities);
    } catch (error) {
        console.error('Get shipment activities error:', error);
        res.status(500).json({ error: 'Failed to fetch recent activities' });
    }
});

// Full update shipment
router.put('/:id', authMiddleware.authenticate, [
    body('shipmentReference').trim().notEmpty(),
    body('shippingMethod').isIn(['sea', 'air', 'land', 'courier']),
    body('currencyId').isInt(),
    body('status').optional().isIn(['booked', 'in_transit', 'at_port', 'customs_clearance', 'delivered']),
    body('items').optional().isArray({ min: 0 }),
    body('items.*.product_id').optional().isInt(),
    body('items.*.quantity_shipped').optional().isFloat({ min: 0.001 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const payload = {
            shipmentReference: req.body.shipmentReference,
            purchaseOrderId: req.body.purchaseOrderId || null,
            salesOrderId: req.body.salesOrderId || null,
            carrierId: req.body.carrierId || null,
            shippingMethod: req.body.shippingMethod,
            freightForwarder: req.body.freightForwarder || null,
            vesselFlightNumber: req.body.vesselFlightNumber || null,
            portOfLoading: req.body.portOfLoading || null,
            portOfDischarge: req.body.portOfDischarge || null,
            estimatedDepartureDate: req.body.estimatedDepartureDate || null,
            estimatedArrivalDate: req.body.estimatedArrivalDate || null,
            trackingNumber: req.body.trackingNumber || null,
            carrierReference: req.body.carrierReference || null,
            freightCharges: req.body.freightCharges || 0,
            insuranceCharges: req.body.insuranceCharges || 0,
            totalCharges: req.body.totalCharges,
            currencyId: req.body.currencyId,
            status: req.body.status || 'booked',
            items: req.body.items || [],
        };

        const updated = await Shipping.update(req.params.id, payload);

        if (!updated) {
            return res.status(404).json({ error: 'Shipment not found' });
        }

        res.json(updated);
    } catch (error) {
        console.error('Update shipment error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'Shipment reference already exists' });
        } else {
            res.status(500).json({ error: error.message || 'Failed to update shipment' });
        }
    }
});

// Add shipment item
router.post('/:id/items', authMiddleware.authenticate, [
    body('productId').isInt(),
    body('quantityShipped').isFloat({ min: 0.001 }),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const item = await Shipping.addItem(
            req.params.id,
            req.body
        );
        
        res.status(201).json(item);
    } catch (error) {
        console.error('Add shipment item error:', error);
        res.status(500).json({ error: 'Failed to add shipment item' });
    }
});

// Add landed cost
router.post('/:id/landed-costs', authMiddleware.authenticate, [
    body('costType').isIn(['freight', 'insurance', 'duty', 'tax', 'handling', 'brokerage']),
    body('amount').isFloat({ min: 0 }),
    body('currencyId').isInt(),
    body('description').optional().trim(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const costData = {
            ...req.body,
            createdBy: req.user.userId
        };
        
        const landedCost = await Shipping.addLandedCost(
            req.params.id,
            costData
        );
        
        res.status(201).json(landedCost);
    } catch (error) {
        console.error('Add landed cost error:', error);
        res.status(500).json({ error: 'Failed to add landed cost' });
    }
});

module.exports = router;