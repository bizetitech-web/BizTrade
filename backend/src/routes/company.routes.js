const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const Company = require('../models/company.model');

// Get all companies with filters
router.get('/', authMiddleware.authenticate, [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('companyType').optional().isIn(['supplier', 'customer', 'carrier', 'both', 'individual', 'operator', 'owner', 'other']),
  query('status').optional().isIn(['prospect', 'active', 'suspended', 'inactive']),
  query('search').optional().trim(),
  query('sortBy').optional().isIn(['company_code', 'legal_name', 'created_at', 'status']),
  query('sortOrder').optional().isIn(['ASC', 'DESC']),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const filters = {
      ...req.query,
      page: req.query.page || 1,
      limit: req.query.limit || 20
    };
    
    const companies = await Company.findAll(filters);
    
    const totalCount = companies.length > 0 ? parseInt(companies[0].total_count) : 0;
    
    res.json({
      companies,
      pagination: {
        page: parseInt(filters.page),
        limit: parseInt(filters.limit),
        total: totalCount,
        pages: Math.ceil(totalCount / filters.limit)
      }
    });
  } catch (error) {
    console.error('Get companies error:', error);
    res.status(500).json({ error: 'Failed to fetch companies' });
  }
});

// Summary for dashboard cards
router.get('/summary', authMiddleware.authenticate, async (req, res) => {
  try {
    const summary = await Company.getSummary();
    res.json(summary);
  } catch (error) {
    console.error('Get companies summary error:', error);
    res.status(500).json({ error: 'Failed to fetch companies summary' });
  }
});

// Get company by ID
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    
    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }
    
    // Get addresses and contacts
    const addresses = await Company.getAddresses(req.params.id);
    const contacts = await Company.getContacts(req.params.id);
    
    res.json({
      ...company,
      addresses,
      contacts
    });
  } catch (error) {
    console.error('Get company error:', error);
    res.status(500).json({ error: 'Failed to fetch company' });
  }
});

// Create company
router.post('/', authMiddleware.authenticate, [
  body('companyCode').trim().notEmpty(),
  body('legalName').trim().notEmpty(),
  body('companyType').isIn(['supplier', 'customer', 'carrier', 'both', 'individual', 'operator', 'owner', 'other']),
  body('isApproved').optional().isBoolean(),
  body('isActive').optional().isBoolean(),
  body('isIndividual').optional().isBoolean(),
  body('dateOfBirth').optional().isISO8601().toDate(),
  body('gender').optional().isString().trim().isLength({ min: 1, max: 50 }),
  body('personalIdType').optional().isString().trim().isLength({ min: 1, max: 100 }),
  body('personalIdNumber').optional().isString().trim().isLength({ min: 1, max: 150 }),
  body('occupation').optional().isString().trim().isLength({ min: 1, max: 100 }),
  body('maritalStatus').optional().isString().trim().isLength({ min: 1, max: 100 }),
  body('primaryCurrencyId').isInt(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const companyData = {
      ...req.body,
      createdBy: req.user.userId
    };
    
    const company = await Company.create(companyData);
    
    res.status(201).json(company);
  } catch (error) {
    console.error('Create company error:', error);
    if (error.code === '23505') { // Unique violation
      res.status(400).json({ error: 'Company code already exists' });
    } else {
      res.status(500).json({ error: 'Failed to create company' });
    }
  }
});

// Update company
router.put('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const company = await Company.update(req.params.id, req.body);
    
    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }
    
    res.json(company);
  } catch (error) {
    console.error('Update company error:', error);
    res.status(500).json({ error: 'Failed to update company' });
  }
});

// Delete company
router.delete('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    await Company.delete(req.params.id, req.user.userId);
    res.json({ message: 'Company deleted successfully' });
  } catch (error) {
    console.error('Delete company error:', error);
    res.status(500).json({ error: 'Failed to delete company' });
  }
});

module.exports = router;