const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const QuotationModel = require('../models/quotation.model');

const router = express.Router();

router.get('/', authMiddleware.authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 20, search, status, customerId } = req.query;
    const rows = await QuotationModel.list({
      page: Number(page) || 1,
      limit: Number(limit) || 20,
      search,
      status,
      customerId: customerId ? Number(customerId) : undefined,
    });
    const total = rows[0]?.total_count || 0;
    res.json({ items: rows, pagination: { total, page: Number(page) || 1, limit: Number(limit) || 20 } });
  } catch (err) {
    console.error('Get quotations error:', err);
    res.status(500).json({ error: err.message || 'Failed to fetch quotations' });
  }
});

router.get('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const q = await QuotationModel.findById(Number(req.params.id));
    if (!q) return res.status(404).json({ error: 'Quotation not found' });
    res.json(q);
  } catch (err) {
    console.error('Get quotation error:', err);
    res.status(500).json({ error: err.message || 'Failed to fetch quotation' });
  }
});

router.post('/', authMiddleware.authenticate, async (req, res) => {
  try {
    const {
      quotationNumber,
      customerId,
      currencyId,
      quotationDate,
      validUntil,
      taxRate,
      subject,
      notes,
      termsConditions,
      status,
      items,
    } = req.body;

    if (!quotationNumber) return res.status(400).json({ error: 'quotationNumber is required' });
    if (!customerId) return res.status(400).json({ error: 'customerId is required' });
    if (!currencyId) return res.status(400).json({ error: 'currencyId is required' });
    if (!quotationDate) return res.status(400).json({ error: 'quotationDate is required' });
    if (!validUntil) return res.status(400).json({ error: 'validUntil is required' });

    const created = await QuotationModel.create({
      quotationNumber,
      customerId: Number(customerId),
      currencyId: Number(currencyId),
      quotationDate,
      validUntil,
      taxRate,
      subject,
      notes,
      termsConditions,
      status,
      items,
      createdBy: req.user?.userId,
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('Create quotation error:', err);
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Quotation number must be unique' });
    }
    res.status(400).json({ error: err.message || 'Failed to create quotation' });
  }
});

router.put('/:id', authMiddleware.authenticate, async (req, res) => {
  try {
    const {
      quotationNumber,
      customerId,
      currencyId,
      quotationDate,
      validUntil,
      taxRate,
      subject,
      notes,
      termsConditions,
      status,
      items,
    } = req.body;

    if (!quotationNumber) return res.status(400).json({ error: 'quotationNumber is required' });
    if (!customerId) return res.status(400).json({ error: 'customerId is required' });
    if (!currencyId) return res.status(400).json({ error: 'currencyId is required' });
    if (!quotationDate) return res.status(400).json({ error: 'quotationDate is required' });
    if (!validUntil) return res.status(400).json({ error: 'validUntil is required' });

    const updated = await QuotationModel.update(Number(req.params.id), {
      quotationNumber,
      customerId: Number(customerId),
      currencyId: Number(currencyId),
      quotationDate,
      validUntil,
      taxRate,
      subject,
      notes,
      termsConditions,
      status,
      items,
      updatedBy: req.user?.userId,
    });

    if (!updated) return res.status(404).json({ error: 'Quotation not found' });
    res.json(updated);
  } catch (err) {
    console.error('Update quotation error:', err);
    res.status(400).json({ error: err.message || 'Failed to update quotation' });
  }
});

router.patch('/:id/status', authMiddleware.authenticate, async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'status is required' });
    const updated = await QuotationModel.updateStatus(Number(req.params.id), status);
    if (!updated) return res.status(404).json({ error: 'Quotation not found' });
    res.json(updated);
  } catch (err) {
    console.error('Update quotation status error:', err);
    res.status(400).json({ error: err.message || 'Failed to update status' });
  }
});

module.exports = router;
