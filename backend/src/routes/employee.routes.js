const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const Audit = require('../models/audit.model');
const Employee = require('../models/employee.model');
const db = require('../database/db');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

// List employees
router.get('/', authMiddleware.authenticate, async (req, res) => {
    try {
        const { page = 1, limit = 50, search, department, role, status } = req.query;
        console.log('GET /api/employees params:', { page, limit, search, department, role, status });
        const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
        const rows = await Employee.findAll({ limit: parseInt(limit, 10), offset, search, department, role: role ? parseInt(role, 10) : null, status });
        res.json(rows);
    } catch (error) {
        console.error('List employees error:', error);
        res.status(500).json({ error: 'Failed to fetch employees', details: error.message, ...(process.env.NODE_ENV === 'development' ? { stack: error.stack } : {}) });
    }
});

// Report unlinked employees (no user_id)
router.get('/unlinked', authMiddleware.authenticate, rbac.requirePermission('employees.view.all'), async (req, res) => {
    try {
        const rows = await db.query('SELECT id, uuid, employee_id, department, job_title FROM employees WHERE user_id IS NULL AND is_deleted = false ORDER BY id LIMIT 1000');
        res.json(rows.rows);
    } catch (error) {
        console.error('Unlinked employees report error:', error);
        res.status(500).json({ error: 'Failed to fetch unlinked employees', details: error.message });
    }
});

// Summary
router.get('/summary', authMiddleware.authenticate, async (req, res) => {
    try {
        const summary = await Employee.getSummary();
        res.json({ total: parseInt(summary.total, 10), active: parseInt(summary.active, 10), deleted: parseInt(summary.deleted, 10) });
    } catch (error) {
        console.error('Get employees summary error:', error);
        res.status(500).json({ error: 'Failed to fetch employees summary' });
    }
});

// Get by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const emp = await Employee.findById(req.params.id);
        if (!emp) return res.status(404).json({ error: 'Employee not found' });
        res.json(emp);
    } catch (error) {
        console.error('Get employee error:', error);
        res.status(500).json({ error: 'Failed to fetch employee' });
    }
});

// Create
router.post('/', authMiddleware.authenticate, rbac.requirePermission('employees:create'), [
    body('employee_id').trim().notEmpty(),
    body('department').notEmpty(),
    body('job_title').trim().notEmpty(),
    body('hire_date').isISO8601(),
    body('currency_id').isInt()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const payload = req.body;
        const emp = await Employee.create({ ...payload, created_by: req.user.userId });
        try { await Audit.log({ userId: req.user.userId, eventType: 'employee.create', resourceType: 'employee', resourceId: emp.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.status(201).json(emp);
    } catch (error) {
        console.error('Create employee error:', error);
        res.status(500).json({ error: 'Failed to create employee', details: error.message, ...(process.env.NODE_ENV === 'development' ? { stack: error.stack } : {}) });
    }
});

// Create employee and user together (atomic)
router.post('/with-user', authMiddleware.authenticate, rbac.requirePermission('employees:create'), async (req, res) => {
    const { user = {}, employee = {} } = req.body || {};
    try {
        if (!user.email) return res.status(400).json({ error: 'user.email is required' });
        if (!employee.employee_id) return res.status(400).json({ error: 'employee.employee_id is required' });
        if (!employee.department) return res.status(400).json({ error: 'employee.department is required' });
        if (!employee.job_title) return res.status(400).json({ error: 'employee.job_title is required' });
        if (!employee.hire_date) return res.status(400).json({ error: 'employee.hire_date is required' });
        if (!employee.currency_id) return res.status(400).json({ error: 'employee.currency_id is required' });

        if (!user.first_name) return res.status(400).json({ error: 'user.first_name is required when creating a user' });
        if (!user.last_name) return res.status(400).json({ error: 'user.last_name is required when creating a user' });

        const result = await db.transaction(async (client) => {
            // ensure email unique
            const exists = await client.query('SELECT id FROM users WHERE email = $1', [user.email]);
            if (exists.rows.length) {
                const err = new Error('User exists'); err.code = 'USER_EXISTS'; throw err;
            }

            const passwordHash = user.password ? await bcrypt.hash(user.password, 10) : null;
            // users.department is NOT NULL in schema — prefer user's department or fallback to employee.department
            const departmentValue = user.department || employee.department;
            const ures = await client.query(`INSERT INTO users (uuid, email, password_hash, first_name, last_name, phone, department, job_title, is_active, created_at) VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, true, CURRENT_TIMESTAMP) RETURNING id, email, first_name, last_name`, [user.email, passwordHash, user.first_name, user.last_name, user.phone || null, departmentValue, user.job_title || employee.job_title || null]);
            const userId = ures.rows[0].id;

            const ires = await client.query(`INSERT INTO employees (uuid, user_id, employee_id, department, job_title, employment_type, hire_date, termination_date, manager_id, salary, currency_id, work_location, government_id, tax_id, bank_account_number, bank_name, created_by) VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING id`, [userId, employee.employee_id, employee.department, employee.job_title, employee.employment_type || 'full_time', employee.hire_date, employee.termination_date || null, employee.manager_id || null, employee.salary || 0, employee.currency_id, employee.work_location || 'head_office', employee.government_id || null, employee.tax_id || null, employee.bank_account_number || null, employee.bank_name || null, req.user.userId]);
            const empId = ires.rows[0].id;
            return { user: { id: userId, email: ures.rows[0].email }, employee: { id: empId } };
        });

        try { await Audit.log({ userId: req.user.userId, eventType: 'employee.create_with_user', resourceType: 'employee', resourceId: result.employee.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.status(201).json(result);
    } catch (err) {
        if (err.code === 'USER_EXISTS') return res.status(409).json({ error: 'User with this email already exists' });
        console.error('Create employee+user error:', err);
        res.status(500).json({ error: 'Failed to create user and employee', details: err.message });
    }
});

// Update
router.put('/:id', authMiddleware.authenticate, rbac.requirePermission('employees:update'), async (req, res) => {
    try {
        // If identity fields are present and employee is linked to a user, update the users table
        const identityFields = ['email', 'first_name', 'last_name', 'phone'];
        const toUser = {};
        for (const f of identityFields) if (req.body[f] !== undefined) toUser[f] = req.body[f];

        // perform employee update (will ignore identity fields)
        const updated = await Employee.update(req.params.id, req.body);

        // sync identity to users if linked
        if (Object.keys(toUser).length > 0) {
            try {
                const emp = await db.query('SELECT user_id FROM employees WHERE id = $1', [req.params.id]);
                const row = emp.rows[0];
                if (row && row.user_id) {
                    const sets = [];
                    const vals = [];
                    let idx = 1;
                    if (toUser.email) { sets.push(`email = $${idx++}`); vals.push(toUser.email); }
                    if (toUser.first_name) { sets.push(`first_name = $${idx++}`); vals.push(toUser.first_name); }
                    if (toUser.last_name) { sets.push(`last_name = $${idx++}`); vals.push(toUser.last_name); }
                    if (toUser.phone) { sets.push(`phone = $${idx++}`); vals.push(toUser.phone); }
                    if (sets.length > 0) {
                        vals.push(row.user_id);
                        await db.query(`UPDATE users SET ${sets.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${idx}`, vals);
                    }
                }
            } catch (e) {
                console.error('Failed to sync identity to user', e);
            }
        }
        if (!updated) return res.status(404).json({ error: 'Employee not found' });
        try { await Audit.log({ userId: req.user.userId, eventType: 'employee.update', resourceType: 'employee', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.json(updated);
    } catch (error) {
        console.error('Update employee error:', error);
        res.status(500).json({ error: 'Failed to update employee', details: error.message, ...(process.env.NODE_ENV === 'development' ? { stack: error.stack } : {}) });
    }
});

// Soft delete
router.delete('/:id', authMiddleware.authenticate, rbac.requirePermission('employees:delete'), async (req, res) => {
    try {
        const deleted = await Employee.softDelete(req.params.id, req.user.userId);
        if (!deleted) return res.status(404).json({ error: 'Employee not found' });
        try { await Audit.log({ userId: req.user.userId, eventType: 'employee.delete', resourceType: 'employee', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.json({ message: 'Employee deleted' });
    } catch (error) {
        console.error('Delete employee error:', error);
        res.status(500).json({ error: 'Failed to delete employee' });
    }
});

// Undelete / Restore
router.put('/:id/undelete', authMiddleware.authenticate, rbac.requirePermission('employees:undelete'), async (req, res) => {
    try {
        const restored = await Employee.undelete(req.params.id);
        if (!restored) return res.status(404).json({ error: 'Employee not found' });
        try { await Audit.log({ userId: req.user.userId, eventType: 'employee.undelete', resourceType: 'employee', resourceId: req.params.id, ip: req.ip, userAgent: req.get('User-Agent') }); } catch (e) { console.error('Audit failed', e); }
        res.json({ message: 'Employee restored', employee: restored });
    } catch (error) {
        console.error('Undelete employee error:', error);
        res.status(500).json({ error: 'Failed to restore employee' });
    }
});

// Link/unlink user
router.put('/:id/assign-user', authMiddleware.authenticate, rbac.requirePermission('employees:assign_user'), async (req, res) => {
    try {
        const { userId } = req.body;
        const updated = await Employee.update(req.params.id, { user_id: userId });
        res.json(updated);
    } catch (error) {
        console.error('Assign user to employee error:', error);
        res.status(500).json({ error: 'Failed to assign user' });
    }
});

// Bulk-create users for unlinked employees
router.post('/unlinked/bulk-create', authMiddleware.authenticate, rbac.requirePermission('employees:assign_user'), async (req, res) => {
    try {
        const { dryRun = false } = req.body || {};
        const rows = await db.query('SELECT id, employee_id, department, job_title FROM employees WHERE user_id IS NULL AND is_deleted = false ORDER BY id');
        const created = [];
        for (const emp of rows.rows) {
            let email = emp.employee_id ? `${emp.employee_id}@example.local` : `emp${emp.id}@example.local`;
            const exists = await db.query('SELECT id FROM users WHERE email = $1', [email]);
            if (exists.rows.length) {
                email = `emp${emp.id}_${crypto.randomBytes(3).toString('hex')}@example.local`;
            }
            if (dryRun) {
                created.push({ employeeId: emp.id, email, created: false });
                continue;
            }
            const password = crypto.randomBytes(6).toString('base64');
            const passwordHash = await bcrypt.hash(password, 10);
            const ures = await db.query(`INSERT INTO users (uuid, email, password_hash, first_name, last_name, phone, department, job_title, is_active, created_at) VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, true, CURRENT_TIMESTAMP) RETURNING id`, [email, passwordHash, null, null, null, null, emp.department, emp.job_title]);
            const userId = ures.rows[0].id;
            await db.query('UPDATE employees SET user_id = $1 WHERE id = $2', [userId, emp.id]);
            created.push({ employeeId: emp.id, userId, email });
        }
        res.json({ createdCount: created.length, created });
    } catch (error) {
        console.error('Bulk create users error:', error);
        res.status(500).json({ error: 'Failed to bulk create users' });
    }
});

module.exports = router;
