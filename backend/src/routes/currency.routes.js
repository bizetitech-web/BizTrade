const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const db = require('../database/db');

// List currencies
router.get('/', authMiddleware.authenticate, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 200;
    const q = await db.query('SELECT id, currency_code AS code, currency_name AS name, currency_symbol AS symbol, decimal_places FROM currencies ORDER BY currency_code LIMIT $1', [limit]);
    res.json(q.rows);
  } catch (err) {
    console.error('Get currencies error:', err);
    res.status(500).json({ error: 'Failed to fetch currencies' });
  }
});

module.exports = router;
