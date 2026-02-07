const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');

// Get all products
router.get('/', authMiddleware.authenticate, [
    query('categoryId').optional().isInt(),
    query('search').optional().trim(),
    query('minPrice').optional().isFloat({ min: 0 }).toFloat(),
    query('maxPrice').optional().isFloat({ min: 0 }).toFloat(),
    query('sortBy').optional().isIn(['created_at','updated_at','unit_price','name','sku']),
    query('sortOrder').optional().isIn(['ASC','DESC','asc','desc']),
    query('includeDescendants').optional().isBoolean().toBoolean(),
    query('hasCategory').optional().isBoolean().toBoolean(),
    query('hasHscode').optional().isBoolean().toBoolean(),
    query('isActive').optional().isBoolean().toBoolean(),
    query('deleted').optional().isBoolean().toBoolean(),
    query('includeDeleted').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const Product = require('../models/product.model');
        const page = req.query.page || 1;
        const limit = req.query.limit || 20;
        const sortBy = req.query.sortBy || 'created_at';
        const sortOrder = (req.query.sortOrder || 'DESC').toUpperCase();
        const products = await Product.findAll({ ...req.query, page, limit, sortBy, sortOrder });
        const total = products.length > 0 ? parseInt(products[0].total_count, 10) : 0;
        res.json({
            products,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error('Get products error:', error);
        res.status(500).json({ error: 'Failed to fetch products' });
    }
});

// Summary
router.get('/summary', authMiddleware.authenticate, [
    query('categoryId').optional().isInt(),
    query('search').optional().trim(),
    query('includeDescendants').optional().isBoolean().toBoolean(),
    query('hasCategory').optional().isBoolean().toBoolean(),
    query('hasHscode').optional().isBoolean().toBoolean(),
    query('isActive').optional().isBoolean().toBoolean(),
    query('deleted').optional().isBoolean().toBoolean(),
    query('includeDeleted').optional().isBoolean().toBoolean(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const Product = require('../models/product.model');
        const s = await Product.getSummary(req.query);
        const asInt = (v) => parseInt(v || 0, 10);
        res.json({
            total: asInt(s.total),
            categorized: asInt(s.categorized),
            with_hscode: asInt(s.with_hscode),
        });
    } catch (error) {
        console.error('Get products summary error:', error);
        res.status(500).json({ error: 'Failed to fetch products summary' });
    }
});

// Export all filtered products (no pagination)
router.get('/export', authMiddleware.authenticate, [
    query('categoryId').optional().isInt(),
    query('search').optional().trim(),
    query('minPrice').optional().isFloat({ min: 0 }).toFloat(),
    query('maxPrice').optional().isFloat({ min: 0 }).toFloat(),
    query('sortBy').optional().isIn(['created_at','updated_at','unit_price','name','sku']),
    query('sortOrder').optional().isIn(['ASC','DESC','asc','desc']),
    query('includeDescendants').optional().isBoolean().toBoolean(),
    query('hasCategory').optional().isBoolean().toBoolean(),
    query('hasHscode').optional().isBoolean().toBoolean(),
    query('isActive').optional().isBoolean().toBoolean(),
    query('deleted').optional().isBoolean().toBoolean(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const Product = require('../models/product.model');
        const rows = await Product.findAllExport(req.query);
        res.json({ products: rows });
    } catch (error) {
        console.error('Export products error:', error);
        res.status(500).json({ error: 'Failed to export products' });
    }
});

// Get product by ID
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const Product = require('../models/product.model');
        const product = await Product.findById(req.params.id);
        
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }
        
        res.json(product);
    } catch (error) {
        console.error('Get product error:', error);
        res.status(500).json({ error: 'Failed to fetch product' });
    }
});

// Price history for a product
router.get('/:id/price-history', authMiddleware.authenticate, [
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const Product = require('../models/product.model');
        const page = req.query.page || 1;
        const limit = req.query.limit || 20;
        const rows = await Product.getPriceHistory(req.params.id, { page, limit });
        const total = rows.length ? Number(rows[0].total_count) : 0;
        res.json({
            items: rows,
            pagination: {
                page: Number(page),
                limit: Number(limit),
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error('Get product price history error:', error);
        res.status(500).json({ error: 'Failed to fetch price history' });
    }
});

// Inventory summary for a product
router.get('/:id/inventory-summary', authMiddleware.authenticate, async (req, res) => {
    try {
        const Product = require('../models/product.model');
        const summary = await Product.getInventorySummary(req.params.id);
        res.json(summary);
    } catch (error) {
        console.error('Get product inventory summary error:', error);
        res.status(500).json({ error: 'Failed to fetch inventory summary' });
    }
});

// Create product
router.post('/', authMiddleware.authenticate, [
    body('sku').trim().notEmpty(),
    body('name').trim().notEmpty(),
    body('primaryUomId').isInt(),
    body('unitPrice').optional().isFloat({ min: 0 }).toFloat(),
    body('defaultUnitsPerCarton').optional().isInt({ min: 1 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        const productData = {
            ...req.body,
            createdBy: req.user.userId
        };
        
        const Product = require('../models/product.model');
        const product = await Product.create(productData);
        
        res.status(201).json(product);
    } catch (error) {
        console.error('Create product error:', error);
        if (error.code === '23505') {
            res.status(400).json({ error: 'SKU already exists' });
        } else {
            res.status(500).json({ error: 'Failed to create product' });
        }
    }
});

// Update product
router.put('/:id', authMiddleware.authenticate, [
    body('unitPrice').optional().isFloat({ min: 0 }).toFloat(),
    body('defaultUnitsPerCarton').optional().isInt({ min: 1 }).toInt(),
    body('priceChangeReason').optional().isString().trim(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        // Require a reason when price is changed
        if (req.body.unitPrice !== undefined && (!req.body.priceChangeReason || req.body.priceChangeReason.trim() === '')) {
            return res.status(400).json({ error: 'priceChangeReason is required when updating unitPrice' });
        }

        const Product = require('../models/product.model');
        const product = await Product.update(req.params.id, { ...req.body, updatedBy: req.user.userId });
        
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }
        
        res.json(product);
    } catch (error) {
        console.error('Update product error:', error);
        res.status(500).json({ error: 'Failed to update product' });
    }
});

// Delete product
router.delete('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const Product = require('../models/product.model');
        await Product.delete(req.params.id, req.user.userId);
        res.json({ message: 'Product deleted successfully' });
    } catch (error) {
        console.error('Delete product error:', error);
        res.status(500).json({ error: 'Failed to delete product' });
    }
});

module.exports = router;