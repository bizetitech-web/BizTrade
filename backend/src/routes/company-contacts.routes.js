const express = require('express');
const { body, validationResult } = require('express-validator');
const auth = require('../middleware/auth.middleware');
const Contact = require('../models/contact.model');
const CompanyContact = require('../models/companyContact.model');
const Company = require('../models/company.model');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  return next();
};

// List contacts for a company
router.get('/:companyId/contacts', auth.authenticate, async (req, res) => {
  try {
    const contacts = await Company.getContacts(req.params.companyId);
    res.json(contacts);
  } catch (err) {
    console.error('List company contacts error', err);
    res.status(500).json({ error: 'Failed to fetch contacts' });
  }
});

// Create contact and link to company
router.post(
  '/:companyId/contacts',
  auth.authenticate,
  [
    body('first_name').trim().notEmpty(),
    body('last_name').trim().notEmpty(),
    body('email').optional().isEmail().withMessage('Invalid email'),
    body('phone').optional().isString(),
  ],
  validate,
  async (req, res) => {
    try {
      const { department = null, notes = null, is_primary = false } = req.body;
      const contact = await Contact.create({
        contact_type_id: req.body.contact_type_id,
        salutation: req.body.salutation,
        first_name: req.body.first_name,
        last_name: req.body.last_name,
        position: req.body.position,
        email: req.body.email,
        phone: req.body.phone,
        mobile: req.body.mobile,
        is_primary,
      });
      await CompanyContact.createLink({
        company_id: parseInt(req.params.companyId, 10),
        contact_id: contact.id,
        department,
        notes,
      });
      res.status(201).json(contact);
    } catch (err) {
      console.error('Create company contact error', err);
      res.status(500).json({ error: 'Failed to create contact' });
    }
  }
);

// Update contact (and optional link metadata)
router.patch(
  '/:companyId/contacts/:contactId',
  auth.authenticate,
  [
    body('email').optional().isEmail().withMessage('Invalid email'),
    body('phone').optional().isString(),
  ],
  validate,
  async (req, res) => {
    try {
      const updates = {
        contact_type_id: req.body.contact_type_id,
        salutation: req.body.salutation,
        first_name: req.body.first_name,
        last_name: req.body.last_name,
        position: req.body.position,
        email: req.body.email,
        phone: req.body.phone,
        mobile: req.body.mobile,
        is_primary: req.body.is_primary,
      };
      const contact = await Contact.update(req.params.contactId, updates);
      if (!contact) return res.status(404).json({ error: 'Contact not found' });
      if (req.body.department !== undefined || req.body.notes !== undefined) {
        await CompanyContact.updateLink({
          company_id: parseInt(req.params.companyId, 10),
          contact_id: parseInt(req.params.contactId, 10),
          department: req.body.department,
          notes: req.body.notes,
        });
      }
      res.json(contact);
    } catch (err) {
      console.error('Update company contact error', err);
      res.status(500).json({ error: 'Failed to update contact' });
    }
  }
);

// Delete contact (soft-delete contact row and remove link)
router.delete('/:companyId/contacts/:contactId', auth.authenticate, async (req, res) => {
  try {
    await CompanyContact.removeLink({
      company_id: parseInt(req.params.companyId, 10),
      contact_id: parseInt(req.params.contactId, 10),
    });
    await Contact.softDelete(req.params.contactId, req.user?.userId || null);
    res.json({ message: 'Contact removed' });
  } catch (err) {
    console.error('Delete company contact error', err);
    res.status(500).json({ error: 'Failed to delete contact' });
  }
});

module.exports = router;
