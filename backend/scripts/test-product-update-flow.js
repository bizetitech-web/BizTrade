require('dotenv').config();
const db = require('../src/database/db');
const jwt = require('jsonwebtoken');

async function run() {
  try {
    // find a product id
    const p = await db.query('SELECT id FROM products LIMIT 1');
    if (!p.rows || p.rows.length === 0) {
      console.error('No products found in DB to test.');
      process.exit(1);
    }
    const productId = p.rows[0].id;
    console.log('Using product id:', productId);

    // generate test token (system_admin)
    const payload = { userId: 1, email: 'test@local', roles: ['system_admin'], permissions: [] };
    const token = jwt.sign(payload, process.env.JWT_SECRET.trim(), { expiresIn: '1h' });

    const baseUrl = `http://localhost:${process.env.PORT || 5000}`;

    // helper
    async function apiPut(body) {
      const res = await fetch(`${baseUrl}/api/products/${productId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch(e) { json = text; }
      return { status: res.status, body: json };
    }

    console.log('\n1) Non-price update (defaultUnitsPerCarton) -> expect 200');
    let r = await apiPut({ defaultUnitsPerCarton: 10 });
    console.log(r);

    console.log('\n2) Price update without priceChangeReason -> expect 400');
    r = await apiPut({ unitPrice: 123.45 });
    console.log(r);

    console.log('\n3) Price update with priceChangeReason -> expect 200');
    r = await apiPut({ unitPrice: 124.00, priceChangeReason: 'Routine test' });
    console.log(r);

    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('Test flow failed:', err.message);
    try { await db.close(); } catch (e) {}
    process.exit(1);
  }
}

run();
