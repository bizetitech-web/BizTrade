const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const rbac = require('../middleware/rbac.middleware');
const { body, validationResult } = require('express-validator');
const EmployeeContact = require('../models/employeeContact.model');
const Audit = require('../models/audit.model');

// List contacts for an employee
router.get('/:employeeId/contacts', auth.authenticate, async (req, res) => {
  try {
    const rows = await EmployeeContact.findByEmployee(req.params.employeeId);
    res.json(rows);
  } catch (err) {
    console.error('Get employee contacts error', err);
    res.status(500).json({ error: 'Failed to fetch contacts' });
  }
});

// Create contact link
router.post('/:employeeId/contacts', auth.authenticate, rbac.requirePermission('employees:manage'), [
  body('contact_id').isInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const obj = { employee_id: parseInt(req.params.employeeId, 10), contact_id: req.body.contact_id, relationship: req.body.relationship, is_emergency_contact: !!req.body.is_emergency_contact };
    const created = await EmployeeContact.create(obj);
    try { await Audit.log({ userId: req.user.userId, eventType: 'employee.contact.link', resourceType: 'employee_contact', resourceId: created.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { employee_id: obj.employee_id, contact_id: obj.contact_id } }); } catch (e) { console.error('Audit failed', e); }
    res.status(201).json(created);
  } catch (err) {
    console.error('Create employee contact error', err);
    res.status(500).json({ error: 'Failed to create employee contact' });
  }
});

// Delete contact link
router.delete('/:employeeId/contacts/:id', auth.authenticate, rbac.requirePermission('employees:manage'), async (req, res) => {
  try {
    const deleted = await EmployeeContact.remove(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Not found' });
    try { await Audit.log({ userId: req.user.userId, eventType: 'employee.contact.unlink', resourceType: 'employee_contact', resourceId: deleted.id, ip: req.ip, userAgent: req.get('User-Agent'), meta: { employee_id: deleted.employee_id, contact_id: deleted.contact_id } }); } catch (e) { console.error('Audit failed', e); }
    res.json({ message: 'Deleted', deleted });
  } catch (err) {
    console.error('Delete employee contact error', err);
    res.status(500).json({ error: 'Failed to delete' });
  }
});

module.exports = router;
