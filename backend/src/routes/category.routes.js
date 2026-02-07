const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');

const Category = require('../models/category.model');

router.get('/', authMiddleware.authenticate, [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().trim(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const page = req.query.page || 1;
    const limit = req.query.limit || 100;
    const rows = await Category.findAll({ page, limit, search: req.query.search });
    res.json({ categories: rows, pagination: { page: Number(page), limit: Number(limit), total: rows.length > 0 ? Number(rows[0].total_count) : 0 } });
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.get('/tree', authMiddleware.authenticate, async (req, res) => {
  try {
    const tree = await Category.findTree();
    res.json({ tree });
  } catch (err) {
    console.error('Get categories tree error:', err);
    res.status(500).json({ error: 'Failed to fetch categories tree' });
  }
});

router.get('/summary', authMiddleware.authenticate, async (req, res) => {
  try {
    const s = await Category.getSummary();
    res.json({
      total: Number(s?.total || 0),
      active: Number(s?.active || 0),
    });
  } catch (err) {
    console.error('Get categories summary error:', err);
    res.status(500).json({ error: 'Failed to fetch categories summary' });
  }
});

router.get('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const cat = await Category.findById(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    res.json(cat);
  } catch (err) {
    console.error('Get category error:', err);
    res.status(500).json({ error: 'Failed to fetch category' });
  }
});

router.post('/', authMiddleware.authenticate, [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('parentId').optional().isInt(),
  body('isActive').optional().isBoolean(),
  body('sortOrder').optional().isInt(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const categoryData = {
      name: req.body.name,
      description: req.body.description,
      parentId: req.body.parentId,
      isActive: req.body.isActive,
      sortOrder: req.body.sortOrder,
      createdBy: req.user?.userId
    };

    const created = await Category.create(categoryData);
    res.status(201).json(created);
  } catch (err) {
    console.error('Create category error:', err);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

router.put('/:id', authMiddleware.authenticate, [
  body('name').optional().trim().notEmpty(),
  body('parentId').optional().isInt(),
  body('isActive').optional().isBoolean(),
  body('sortOrder').optional().isInt(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const updated = await Category.update(req.params.id, {
      name: req.body.name,
      description: req.body.description,
      parentId: req.body.parentId,
      isActive: req.body.isActive,
      sortOrder: req.body.sortOrder,
    });
    if (!updated) return res.status(404).json({ error: 'Category not found' });
    res.json(updated);
  } catch (err) {
    console.error('Update category error:', err);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

router.delete('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    await Category.delete(req.params.id, req.user?.userId);
    res.json({ message: 'Category deleted' });
  } catch (err) {
    console.error('Delete category error:', err);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

module.exports = router;
