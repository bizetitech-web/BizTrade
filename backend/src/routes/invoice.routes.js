const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');

// List invoices
router.get('/', authMiddleware.authenticate, [
    query('invoiceType').optional().trim(),
    query('status').optional().trim(),
    query('customerId').optional().isInt().toInt(),
    query('supplierId').optional().isInt().toInt(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const Invoice = require('../models/invoice.model');
        const invoices = await Invoice.findAll(req.query);
        res.json(invoices);
    } catch (error) {
        console.error('Get invoices error:', error);
        res.status(500).json({ error: 'Failed to fetch invoices' });
    }
});

// Get invoice by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const Invoice = require('../models/invoice.model');
        const invoice = await Invoice.findById(req.params.id);

        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        res.json(invoice);
    } catch (error) {
        console.error('Get invoice error:', error);
        res.status(500).json({ error: 'Failed to fetch invoice' });
    }
});

// Create invoice
router.post('/', authMiddleware.authenticate, [
    body('invoiceNumber').trim().notEmpty(),
    body('invoiceType').trim().notEmpty(),
    body('invoiceDate').isISO8601().toDate(),
    body('currencyId').isInt(),
    body('items').optional().isArray(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const invoiceData = {
            ...req.body,
            createdBy: req.user.userId
        };

        const Invoice = require('../models/invoice.model');
        const invoice = await Invoice.create(invoiceData);
        res.status(201).json(invoice);
    } catch (error) {
        console.error('Create invoice error:', error);
        res.status(500).json({ error: 'Failed to create invoice' });
    }
});

// Get invoice items
router.get('/:id/items', authMiddleware.authenticate, async (req, res) => {
    try {
        const Invoice = require('../models/invoice.model');
        const items = await Invoice.getItems(req.params.id);
        res.json(items);
    } catch (error) {
        console.error('Get invoice items error:', error);
        res.status(500).json({ error: 'Failed to fetch invoice items' });
    }
});

// Payments
router.get('/:id/payments', authMiddleware.authenticate, async (req, res) => {
    try {
        const Invoice = require('../models/invoice.model');
        const payments = await Invoice.getPayments(req.params.id);
        res.json(payments);
    } catch (error) {
        console.error('Get invoice payments error:', error);
        res.status(500).json({ error: 'Failed to fetch payments' });
    }
});

router.post('/:id/payments', authMiddleware.authenticate, [
    body('paymentNumber').trim().notEmpty(),
    body('paymentDate').isISO8601().toDate(),
    body('amount').isFloat({ gt: 0 }),
    body('currencyId').isInt()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const paymentData = {
            ...req.body,
            createdBy: req.user.userId
        };

        const Invoice = require('../models/invoice.model');
        const payment = await Invoice.addPayment(req.params.id, paymentData);
        res.status(201).json(payment);
    } catch (error) {
        console.error('Add payment error:', error);
        res.status(500).json({ error: 'Failed to add payment' });
    }
});

// Update invoice status
router.put('/:id/status', authMiddleware.authenticate, [
    body('status').trim().notEmpty()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const Invoice = require('../models/invoice.model');
        const updated = await Invoice.updateStatus(req.params.id, req.body.status);

        if (!updated) return res.status(404).json({ error: 'Invoice not found' });
        res.json(updated);
    } catch (error) {
        console.error('Update invoice status error:', error);
        res.status(500).json({ error: 'Failed to update invoice status' });
    }
});

module.exports = router;
