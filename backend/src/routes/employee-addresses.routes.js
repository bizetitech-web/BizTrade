const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const { body, validationResult } = require('express-validator');
const EmployeeAddress = require('../models/employeeAddress.model');
const Audit = require('../models/audit.model');

// List addresses for an employee
router.get('/:employeeId/addresses', auth.authenticate, async (req, res) => {
  try {
    const rows = await EmployeeAddress.findByEmployee(req.params.employeeId);
    res.json(rows);
  } catch (err) {
    console.error('Get employee addresses error', err);
    res.status(500).json({ error: 'Failed to fetch addresses' });
  }
});

// Create address link
router.post('/:employeeId/addresses', auth.authenticate, rbac.requirePermission('employees:manage'), [
  body('address_id').isInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const obj = { employee_id: parseInt(req.params.employeeId, 10), address_id: req.body.address_id, address_purpose: req.body.address_purpose };
    const created = await EmployeeAddress.create(obj);
    try { await Audit.log({ userId: req.user.userId, eventType: 'employee.address.link', resourceType: 'employee_address', resourceId: created.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { employee_id: obj.employee_id, address_id: obj.address_id } }); } catch (e) { console.error('Audit failed', e); }
    res.status(201).json(created);
  } catch (err) {
    console.error('Create employee address error', err);
    res.status(500).json({ error: 'Failed to create employee address' });
  }
});

// Delete address link
router.delete('/:employeeId/addresses/:id', auth.authenticate, rbac.requirePermission('employees:manage'), async (req, res) => {
  try {
    const deleted = await EmployeeAddress.remove(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Not found' });
    try { await Audit.log({ userId: req.user.userId, eventType: 'employee.address.unlink', resourceType: 'employee_address', resourceId: deleted.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { employee_id: deleted.employee_id, address_id: deleted.address_id } }); } catch (e) { console.error('Audit failed', e); }
    res.json({ message: 'Deleted', deleted });
  } catch (err) {
    console.error('Delete employee address error', err);
    res.status(500).json({ error: 'Failed to delete' });
  }
});

module.exports = router;
