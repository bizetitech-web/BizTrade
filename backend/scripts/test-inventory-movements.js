require('dotenv').config();
const db = require('../src/database/db');
const jwt = require('jsonwebtoken');

async function run() {
  try {
    const p = await db.query('SELECT id FROM products LIMIT 1');
    const productId = p.rows[0].id;
    const payload = { userId: 1, email: 'test@local', roles: ['system_admin'], permissions: [] };
    const token = jwt.sign(payload, process.env.JWT_SECRET.trim(), { expiresIn: '1h' });
    const baseUrl = `http://localhost:${process.env.PORT || 5000}`;

    const res = await fetch(`${baseUrl}/api/inventory/${productId}/history?limit=5`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json().catch(() => null);
    console.log('status', res.status);
    console.log('body', data);
    await db.close();
    process.exit(res.ok ? 0 : 1);
  } catch (err) {
    console.error('movements test failed:', err.message);
    try { await db.close(); } catch (e) {}
    process.exit(1);
  }
}

run();
