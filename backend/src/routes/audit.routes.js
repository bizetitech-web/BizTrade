const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const Audit = require('../models/audit.model');

// Get audit logs (admin only)
router.get('/', authMiddleware.authenticate, authMiddleware.checkRole(['system_admin']), async (req, res) => {
  try {
    const { limit = 100, offset = 0 } = req.query;
    const rows = await Audit.findAll({ limit: parseInt(limit), offset: parseInt(offset) });
    res.json(rows);
  } catch (err) {
    console.error('Get audit logs error:', err);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

module.exports = router;
