const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const Audit = require('../models/audit.model');
const UserModel = require('../models/user.model');

// Get all users (admin only)
router.get('/', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
    try {
        const User = require('../models/user.model');
        const users = await User.findAll(req.query);
        res.json(users);
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// Get users by role name pattern (authenticated)
router.get('/by-role', authMiddleware.authenticate, async (req, res) => {
    try {
        const { role, search, limit, offset } = req.query;
        if (!role) return res.status(400).json({ error: 'role query param is required' });
        const users = await UserModel.findByRole(role, { limit: parseInt(limit, 10) || 50, offset: parseInt(offset, 10) || 0, search });
        res.json(users);
    } catch (error) {
        console.error('Get users by role error:', error);
        res.status(500).json({ error: 'Failed to fetch users by role' });
    }
});

// Get users summary (admin only)
router.get('/summary', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
    try {
        const summary = await UserModel.getSummary();
        // return integers
        res.json({ total: parseInt(summary.total, 10), active: parseInt(summary.active, 10), deleted: parseInt(summary.deleted, 10) });
    } catch (error) {
        console.error('Get users summary error:', error);
        res.status(500).json({ error: 'Failed to fetch users summary' });
    }
});

// Create user (admin only)
router.post('/', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const user = await UserModel.create(req.body);
        try {
            await Audit.log({ userId: req.user.userId, eventType: 'user.create', resourceType: 'user', resourceId: user.id, ip: req.ip, userAgent: req.get('User-Agent') });
        } catch (auditErr) {
            console.error('Audit log failed for user.create:', auditErr);
            // do not fail the main operation if audit logging fails
        }
        res.status(201).json(user);
    } catch (error) {
        console.error('Create user error:', error);
        res.status(500).json({ error: 'Failed to create user' });
    }
});

// Get user by ID
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const User = require('../models/user.model');
        const user = await User.findById(req.params.id);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        // Only allow user to see their own profile or admin to see any
        if (req.user.userId !== parseInt(req.params.id) && !req.user.roles.includes('system_admin')) {
            return res.status(403).json({ error: 'Access denied' });
        }
        
        res.json(user);
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// Update user
router.put('/:id', authMiddleware.authenticate, [
    body('firstName').optional().trim().notEmpty(),
    body('lastName').optional().trim().notEmpty(),
    body('phone').optional().trim(),
    body('department').optional().isIn(['procurement', 'sales', 'logistics', 'warehouse', 'finance', 'management', 'admin']),
    body('jobTitle').optional().trim(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        
        // Only allow user to update their own profile or admin to update any
        if (req.user.userId !== parseInt(req.params.id) && !req.user.roles.includes('system_admin')) {
            return res.status(403).json({ error: 'Access denied' });
        }
        
        const User = require('../models/user.model');
        // Map incoming camelCase fields to DB snake_case columns
        const allowedMap = {
            firstName: 'first_name',
            lastName: 'last_name',
            phone: 'phone',
            department: 'department',
            jobTitle: 'job_title',
            avatarUrl: 'avatar_url',
            isActive: 'is_active'
        };
        const fields = {};
        for (const [k, v] of Object.entries(req.body || {})) {
            if (k === 'password' || k === 'passwordHash') continue; // ignore password here
            const mapped = allowedMap[k] || k;
            fields[mapped] = v;
        }

        const user = await User.update(req.params.id, fields);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        res.json(user);
    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Failed to update user' });
    }
});

// Get user roles
router.get('/:id/roles', authMiddleware.authenticate, async (req, res) => {
    try {
        // only allow user or admin
        if (req.user.userId !== parseInt(req.params.id) && !req.user.roles.includes('system_admin')) {
            return res.status(403).json({ error: 'Access denied' });
        }
        const roles = await UserModel.getRoles(req.params.id);
        res.json(roles);
    } catch (error) {
        console.error('Get user roles error:', error);
        res.status(500).json({ error: 'Failed to fetch user roles' });
    }
});

// Update user roles (requires explicit permission: users:assign_roles)
router.put('/:id/roles', authMiddleware.authenticate, rbac.requirePermission('users:assign_roles'), async (req, res) => {
    try {
        const { roleIds } = req.body;
        if (!Array.isArray(roleIds)) return res.status(400).json({ error: 'roleIds must be an array' });
        // use a transaction to update user_roles
        const db = require('../database/db');
        await db.transaction(async (client) => {
            await client.query('DELETE FROM user_roles WHERE user_id = $1', [req.params.id]);
            if (roleIds.length > 0) {
                for (const rid of roleIds) {
                    await client.query('INSERT INTO user_roles (user_id, role_id, is_active, assigned_by) VALUES ($1, $2, true, $3) ON CONFLICT (user_id, role_id) DO UPDATE SET is_active = true, assigned_by = EXCLUDED.assigned_by, assigned_at = CURRENT_TIMESTAMP', [req.params.id, rid, req.user.userId]);
                }
            }
        });
        try {
            await Audit.log({ userId: req.user.userId, eventType: 'user.roles.update', resourceType: 'user', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { roleIds: req.body.roleIds } });
        } catch (auditErr) {
            console.error('Audit log failed for user.roles.update:', auditErr);
            // Do not fail the main operation if audit logging fails
        }
        res.json({ message: 'User roles updated' });
    } catch (error) {
        console.error('Update user roles error:', error);
        res.status(500).json({ error: 'Failed to update user roles' });
    }
});

// Delete user (admin only)
router.delete('/:id', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
    try {
        const User = require('../models/user.model');
        await User.delete(req.params.id, req.user.userId);
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ error: 'Failed to delete user' });
    }
});

// Bulk update active status (admin only)
router.put('/bulk-status', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
    try {
        const { ids, isActive } = req.body;
        if (!Array.isArray(ids) || typeof isActive !== 'boolean') return res.status(400).json({ error: 'Invalid payload' });
        const result = await UserModel.bulkUpdateStatus(ids, isActive, req.user.userId);
        try {
            await Audit.log({ userId: req.user.userId, eventType: 'user.bulk.status', resourceType: 'user', resourceId: null, ip: req.ip, userAgent: req.get('User-Agent'), meta: { ids, isActive } });
        } catch (auditErr) {
            console.error('Audit log failed for user.bulk.status:', auditErr);
        }
        res.json({ message: 'Updated', updated: result.rowCount || 0 });
    } catch (error) {
        console.error('Bulk status update error:', error);
        res.status(500).json({ error: 'Failed to update users' });
    }
});

// Admin: reset a user's password (admin only)
router.post('/:id/reset-password', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), [
    body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/).withMessage('Password must contain upper, lower, number and special char')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const { newPassword } = req.body;
        const User = require('../models/user.model');
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        await User.updatePassword(req.params.id, newPassword);
        await Audit.log({ userId: req.user.userId, eventType: 'user.password.reset', resourceType: 'user', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') });
        res.json({ message: 'Password reset successfully' });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ error: 'Failed to reset password' });
    }
});

module.exports = router;