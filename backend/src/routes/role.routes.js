const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const Role = require('../models/role.model');
const PermissionService = require('../services/permission.service');

// List roles
router.get('/', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), [
  query('page').optional().isInt({ min: 1 }),
  // allow larger limits for admin 'All' requests
  query('limit').optional().isInt({ min: 1, max: 10000 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const page = parseInt(req.query.page || '1');
    const limit = parseInt(req.query.limit || '20');
    const search = req.query.search || '';
    const systemOnly = req.query.systemOnly === 'true' ? true : (req.query.systemOnly === 'false' ? false : null);
    console.log('Roles list params:', { page, limit, search, systemOnly });
    const result = await Role.findAll({ page, limit, search, systemOnly });
    const rows = result.rows || [];
    const total = result.total || rows.length;
    res.json({ roles: rows, pagination: { page, limit, total } });
  } catch (err) {
    console.error('List roles error:', err);
    console.error(err.stack);
    res.status(500).json({ error: 'Failed to fetch roles' });
  }
});

// Get role details
router.get('/:id', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    res.json(role);
  } catch (err) {
    console.error('Get role error:', err);
    res.status(500).json({ error: 'Failed to fetch role' });
  }
});

// Create role
router.post('/', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), [
  body('name').trim().matches(/^[A-Za-z0-9_]{3,50}$/).withMessage('Invalid role name'),
  body('description').optional().isString(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { name, description, is_active } = req.body;
    // prevent duplicate name (case-insensitive)
    // simple check
    const existingResult = await Role.findAll({ page: 1, limit: 1000, search: name });
    const existing = existingResult.rows || [];
    if (existing.some(r => r.name.toLowerCase() === name.toLowerCase())) return res.status(409).json({ error: 'Role name already exists' });
    const role = await Role.create({ name, description, is_active });
    res.status(201).json(role);
  } catch (err) {
    console.error('Create role error:', err);
    res.status(500).json({ error: 'Failed to create role' });
  }
});

// Update role
router.put('/:id', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), [
  body('name').optional().trim().matches(/^[A-Za-z0-9_]{3,50}$/).withMessage('Invalid role name'),
  body('description').optional().isString(),
  body('is_active').optional().isBoolean(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    // prevent modifying system roles
    const isSys = await Role.isSystemRole(req.params.id);
    if (isSys) return res.status(403).json({ error: 'Cannot modify system role' });
    const updated = await Role.update(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    console.error('Update role error:', err);
    res.status(500).json({ error: 'Failed to update role' });
  }
});

// Soft delete
router.delete('/:id', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), async (req, res) => {
  try {
    const isSys = await Role.isSystemRole(req.params.id);
    if (isSys) return res.status(403).json({ error: 'Cannot delete system role' });
    await Role.delete(req.params.id, req.user.userId);
    res.json({ message: 'Role deleted' });
  } catch (err) {
    console.error('Delete role error:', err);
    res.status(500).json({ error: 'Failed to delete role' });
  }
});

// Get role permissions
router.get('/:id/permissions', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), async (req, res) => {
  try {
    const perms = await Role.getPermissions(req.params.id);
    res.json(perms);
  } catch (err) {
    console.error('Get role perms error:', err);
    res.status(500).json({ error: 'Failed to fetch permissions' });
  }
});

// Update role permissions
router.put('/:id/permissions', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), async (req, res) => {
  try {
    const { permissionIds } = req.body;
    if (!Array.isArray(permissionIds)) return res.status(400).json({ error: 'permissionIds must be an array' });
    // validate ids exist
    const valid = await PermissionService.validatePermissionIds(permissionIds);
    const missing = permissionIds.filter(id => !valid.includes(id));
    if (missing.length > 0) return res.status(400).json({ error: 'Some permissions do not exist', missing });
    const rows = await Role.assignPermissions(req.params.id, permissionIds);
    res.json(rows);
  } catch (err) {
    console.error('Update role perms error:', err);
    res.status(500).json({ error: 'Failed to update permissions' });
  }
});

// Clone role
router.post('/:id/clone', authMiddleware.authenticate, rbac.requirePermission('roles.manage'), async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    const newName = `${role.name}_copy`;
    const clone = await Role.create({ name: newName, description: role.description, is_active: role.is_active });
    const perms = await Role.getPermissions(role.id);
    if (perms.length > 0) {
      await Role.assignPermissions(clone.id, perms.map(p => p.id));
    }
    res.status(201).json(clone);
  } catch (err) {
    console.error('Clone role error:', err);
    res.status(500).json({ error: 'Failed to clone role' });
  }
});

module.exports = router;
