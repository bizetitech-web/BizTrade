const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const auth = require('../middleware/auth.middleware');
const permMw = require('../middleware/permission.middleware');
const Permission = require('../models/permission.model');

// List all permissions (requires permissions.view or system_admin)
router.get('/', auth.authenticate, permMw.checkPermission('permissions.view.all'), async (req, res) => {
  try {
    const { search, module, action, resource_type, page, limit } = req.query;
    const pageN = parseInt(page || '1');
    const limitN = parseInt(limit || '1000');
    const result = await Permission.findAll({ search, module, action, resource_type, page: pageN, limit: limitN });
    res.json(result);
  } catch (err) {
    console.error('Get permissions error:', err);
    res.status(500).json({ error: 'Failed to fetch permissions' });
  }
});

router.get('/modules', auth.authenticate, permMw.checkPermission('permissions.view.all'), async (req, res) => {
  try {
    const modules = await Permission.getModules();
    res.json(modules);
  } catch (err) {
    console.error('Get permission modules error:', err);
    res.status(500).json({ error: 'Failed to fetch modules' });
  }
});

router.get('/tree', auth.authenticate, permMw.checkPermission('permissions.view.all'), async (req, res) => {
  try {
    const tree = await Permission.getPermissionTree();
    res.json(tree);
  } catch (err) {
    console.error('Get permission tree error:', err);
    res.status(500).json({ error: 'Failed to fetch permission tree' });
  }
});

router.post('/register', auth.authenticate, auth.checkRole(['system_admin']), [
  body('module').trim().isLength({ min: 2, max: 50 }).matches(/^[A-Za-z0-9_]+$/),
  body('action').isIn(['view','create','edit','delete','manage','approve','export','import']),
  body('resource_type').optional().isIn(['own','department','all','custom']),
  body('description').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { module, action, resource_type, description } = req.body;
    const perm = await Permission.register({ module, action, resource_type, description });
    res.status(201).json(perm);
  } catch (err) {
    console.error('Register permission error:', err);
    res.status(500).json({ error: 'Failed to register permission' });
  }
});

router.get('/validate/:ids', auth.authenticate, permMw.checkPermission('permissions.view.all'), async (req, res) => {
  try {
    const ids = (req.params.ids || '').split(',').map(s => parseInt(s)).filter(Boolean);
    const valid = await Permission.validatePermissionIds(ids);
    res.json({ valid });
  } catch (err) {
    console.error('Validate permissions error:', err);
    res.status(500).json({ error: 'Failed to validate permissions' });
  }
});

module.exports = router;
