const express = require('express');
const auth = require('../middleware/auth.middleware');
const db = require('../database/db');

const router = express.Router();

// List countries (id/code/name)
router.get('/', auth.authenticate, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 300;
    const rows = await db.query(
      'SELECT id, name, iso_code_2 AS iso2, iso_code AS iso3, phone_code, currency_code FROM countries ORDER BY name ASC LIMIT $1',
      [limit]
    );
    res.json(rows.rows);
  } catch (err) {
    console.error('Get countries error:', err);
    res.status(500).json({ error: 'Failed to fetch countries' });
  }
});

module.exports = router;
