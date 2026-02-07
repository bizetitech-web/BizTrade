const express = require('express');
const { body, validationResult } = require('express-validator');
const auth = require('../middleware/auth.middleware');
const Address = require('../models/address.model');
const CompanyAddress = require('../models/companyAddress.model');
const Company = require('../models/company.model');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  return next();
};

// List addresses for a company
router.get('/:companyId/addresses', auth.authenticate, async (req, res) => {
  try {
    const addresses = await Company.getAddresses(req.params.companyId);
    res.json(addresses);
  } catch (err) {
    console.error('List company addresses error', err);
    res.status(500).json({ error: 'Failed to fetch addresses' });
  }
});

// Create address and link to company
router.post(
  '/:companyId/addresses',
  auth.authenticate,
  [
    body('address_line1').trim().notEmpty(),
    body('city').trim().notEmpty(),
    body('postal_code').optional().isString(),
  ],
  validate,
  async (req, res) => {
    try {
      const address = await Address.create({
        address_type_id: req.body.address_type_id,
        address_line1: req.body.address_line1,
        address_line2: req.body.address_line2,
        city: req.body.city,
        state_province: req.body.state_province,
        postal_code: req.body.postal_code,
        country_id: req.body.country_id,
        is_primary: !!req.body.is_primary,
      });
      await CompanyAddress.createLink({
        company_id: parseInt(req.params.companyId, 10),
        address_id: address.id,
        is_default_billing: !!req.body.is_default_billing,
        is_default_shipping: !!req.body.is_default_shipping,
      });
      res.status(201).json(address);
    } catch (err) {
      console.error('Create company address error', err);
      res.status(500).json({ error: 'Failed to create address' });
    }
  }
);

// Update address (and optional default flags)
router.patch(
  '/:companyId/addresses/:addressId',
  auth.authenticate,
  [body('postal_code').optional().isString()],
  validate,
  async (req, res) => {
    try {
      const updates = {
        address_type_id: req.body.address_type_id,
        address_line1: req.body.address_line1,
        address_line2: req.body.address_line2,
        city: req.body.city,
        state_province: req.body.state_province,
        postal_code: req.body.postal_code,
        country_id: req.body.country_id,
        is_primary: req.body.is_primary,
      };
      const address = await Address.update(req.params.addressId, updates);
      if (!address) return res.status(404).json({ error: 'Address not found' });
      if (req.body.is_default_billing !== undefined || req.body.is_default_shipping !== undefined) {
        await CompanyAddress.updateLink({
          company_id: parseInt(req.params.companyId, 10),
          address_id: parseInt(req.params.addressId, 10),
          is_default_billing: !!req.body.is_default_billing,
          is_default_shipping: !!req.body.is_default_shipping,
        });
      }
      res.json(address);
    } catch (err) {
      console.error('Update company address error', err);
      res.status(500).json({ error: 'Failed to update address' });
    }
  }
);

// Delete address (soft-delete address row and remove link)
router.delete('/:companyId/addresses/:addressId', auth.authenticate, async (req, res) => {
  try {
    await CompanyAddress.removeLink({
      company_id: parseInt(req.params.companyId, 10),
      address_id: parseInt(req.params.addressId, 10),
    });
    await Address.softDelete(req.params.addressId, req.user?.userId || null);
    res.json({ message: 'Address removed' });
  } catch (err) {
    console.error('Delete company address error', err);
    res.status(500).json({ error: 'Failed to delete address' });
  }
});

module.exports = router;
