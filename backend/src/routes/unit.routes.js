const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth.middleware');
const Unit = require('../models/unit.model');

router.get('/', authMiddleware.authenticate, async (req, res) => {
  try {
    const rows = await Unit.findAll();
    res.json(rows);
  } catch (err) {
    console.error('Get units error:', err);
    res.status(500).json({ error: 'Failed to fetch units' });
  }
});

module.exports = router;
