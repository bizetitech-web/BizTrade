const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const Role = require('../models/role.model');
const Permission = require('../models/permission.model');
const Audit = require('../models/audit.model');

// List roles
router.get('/', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
  try {
    const roles = await Role.findAll();
    res.json(roles);
  } catch (err) {
    console.error('Get roles error:', err);
    res.status(500).json({ error: 'Failed to fetch roles' });
  }
});

// Get role by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    res.json(role);
  } catch (err) {
    console.error('Get role error:', err);
    res.status(500).json({ error: 'Failed to fetch role' });
  }
});

// Create role (admin only)
router.post('/', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('description').optional().isString(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const role = await Role.create(req.body);
    await Audit.log({ userId: req.user.userId, eventType: 'role.create', resourceType: 'role', resourceId: role.id, ip: req.ip, userAgent: req.get('User-Agent') });
    res.status(201).json(role);
  } catch (err) {
    console.error('Create role error:', err);
    if (err.code === '23505') return res.status(409).json({ error: 'Role with that name already exists' });
    res.status(500).json({ error: 'Failed to create role' });
  }
});

// Update role (admin only)
router.put('/:id', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('description').optional().isString(),
  body('is_active').optional().isBoolean(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const role = await Role.update(req.params.id, req.body);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    await Audit.log({ userId: req.user.userId, eventType: 'role.update', resourceType: 'role', resourceId: role.id, ip: req.ip, userAgent: req.get('User-Agent') });
    res.json(role);
  } catch (err) {
    console.error('Update role error:', err);
    if (err.code === '23505') return res.status(409).json({ error: 'Role with that name already exists' });
    res.status(500).json({ error: 'Failed to update role' });
  }
});

// Soft delete role (admin only)
router.delete('/:id', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
  try {
    await Role.softDelete(req.params.id);
    await Audit.log({ userId: req.user.userId, eventType: 'role.delete', resourceType: 'role', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') });
    res.json({ message: 'Role deleted' });
  } catch (err) {
    console.error('Delete role error:', err);
    res.status(500).json({ error: 'Failed to delete role' });
  }
});

// Get role permissions
router.get('/:id/permissions', authMiddleware.authenticate, async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    const perms = await Role.getPermissions(req.params.id);
    res.json(perms);
  } catch (err) {
    console.error('Get role permissions error:', err);
    res.status(500).json({ error: 'Failed to fetch permissions' });
  }
});

// Update role permissions (admin only)
router.put('/:id/permissions', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), [
  body('permissionIds').isArray().withMessage('permissionIds must be an array'),
  body('permissionIds.*').isInt().withMessage('permissionIds must contain integers'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { permissionIds } = req.body;
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    // Validate that permissions exist
    const found = await Permission.findByIds(permissionIds);
    const foundIds = found.map(p => String(p.id));
    const missing = permissionIds.map(String).filter(id => !foundIds.includes(id));
    if (missing.length > 0) return res.status(400).json({ error: 'Some permissions do not exist', missing });

    const rows = await Role.setPermissions(req.params.id, permissionIds);
    await Audit.log({ userId: req.user.userId, eventType: 'role.permissions.update', resourceType: 'role', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { permissionIds } });
    res.json(rows);
  } catch (err) {
    console.error('Update role permissions error:', err);
    res.status(500).json({ error: 'Failed to update role permissions' });
  }
});

module.exports = router;
