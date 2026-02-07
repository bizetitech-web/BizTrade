const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const Permission = require('../models/permission.model');
const PermissionService = require('../services/permission.service');
const rbac = require('../middleware/rbac.middleware');
const Audit = require('../models/audit.model');

// List permissions
router.get('/', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
  try {
    const perms = await Permission.findAll();
    res.json(perms);
  } catch (err) {
    console.error('Get permissions error:', err);
    res.status(500).json({ error: 'Failed to fetch permissions' });
  }
});

// List modules
router.get('/modules', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
  try {
    const modules = await Permission.findModules();
    res.json(modules);
  } catch (err) {
    console.error('Get permission modules error:', err);
    res.status(500).json({ error: 'Failed to fetch modules' });
  }
});

// Permission tree grouped by module (used by frontend dialogs)
router.get('/tree', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), async (req, res) => {
  try {
    const tree = await PermissionService.getPermissionTree();
    res.json(tree);
  } catch (err) {
    console.error('Get permission tree error:', err);
    res.status(500).json({ error: 'Failed to fetch permission tree' });
  }
});

// Upsert permissions (automatic discovery can call this)
router.post('/bulk-upsert', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
  try {
    const list = req.body || [];
    const rows = await Permission.bulkUpsert(list);
    await Audit.log({ userId: req.user.userId, eventType: 'permissions.bulk_upsert', meta: { count: rows.length }, ip: req.ip, userAgent: req.get('User-Agent') });
    res.json(rows);
  } catch (err) {
    console.error('Bulk upsert permissions error:', err);
    res.status(500).json({ error: 'Failed to upsert permissions' });
  }
});

module.exports = router;
