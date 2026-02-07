const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const { body, validationResult } = require('express-validator');
const EmployeeLeave = require('../models/employeeLeave.model');
const Audit = require('../models/audit.model');

// List leaves for an employee
router.get('/:employeeId/leaves', auth.authenticate, async (req, res) => {
  try {
    const rows = await EmployeeLeave.findByEmployee(req.params.employeeId);
    res.json(rows);
  } catch (err) {
    console.error('Get employee leaves error', err);
    res.status(500).json({ error: 'Failed to fetch leaves' });
  }
});

// Create leave request
router.post('/:employeeId/leaves', auth.authenticate, [
  body('leave_type').notEmpty(),
  body('start_date').isISO8601(),
  body('end_date').isISO8601(),
  body('total_days').isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const obj = { employee_id: parseInt(req.params.employeeId, 10), leave_type: req.body.leave_type, start_date: req.body.start_date, end_date: req.body.end_date, total_days: req.body.total_days, reason: req.body.reason };
    const created = await EmployeeLeave.create(obj);
    try { await Audit.log({ userId: req.user.userId, eventType: 'employee.leave.request', resourceType: 'employee_leave', resourceId: created.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { employee_id: obj.employee_id, start_date: obj.start_date, end_date: obj.end_date } }); } catch (e) { console.error('Audit failed', e); }
    res.status(201).json(created);
  } catch (err) {
    console.error('Create employee leave error', err);
    res.status(500).json({ error: 'Failed to create leave' });
  }
});

// Approve / reject leave
router.put('/:employeeId/leaves/:id/status', auth.authenticate, rbac.requirePermission('employees:manage'), [
  body('status').isIn(['approved','rejected','pending'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const updated = await EmployeeLeave.updateStatus(req.params.id, req.body.status, req.user.userId);
    try { await Audit.log({ userId: req.user.userId, eventType: 'employee.leave.status_change', resourceType: 'employee_leave', resourceId: updated.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { status: req.body.status, approved_by: req.user.userId } }); } catch (e) { console.error('Audit failed', e); }
    res.json(updated);
  } catch (err) {
    console.error('Update leave status error', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// Delete leave
router.delete('/:employeeId/leaves/:id', auth.authenticate, rbac.requirePermission('employees:manage'), async (req, res) => {
  try {
    const deleted = await EmployeeLeave.remove(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Not found' });
    try { await Audit.log({ userId: req.user.userId, eventType: 'employee.leave.delete', resourceType: 'employee_leave', resourceId: deleted.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { employee_id: deleted.employee_id } }); } catch (e) { console.error('Audit failed', e); }
    res.json({ message: 'Deleted', deleted });
  } catch (err) {
    console.error('Delete leave error', err);
    res.status(500).json({ error: 'Failed to delete' });
  }
});

module.exports = router;
