const db = require('../src/database/db');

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

    // ensure a warehouse exists
    let w = await db.query('SELECT id FROM warehouses LIMIT 1');
    let warehouseId;
    if (!w.rows || w.rows.length === 0) {
      const ins = await db.query("INSERT INTO warehouses (name, code) VALUES ('Default Warehouse','WH-DEFAULT') RETURNING id");
      warehouseId = ins.rows[0].id;
      console.log('Created warehouse id:', warehouseId);
    } else {
      warehouseId = w.rows[0].id;
      console.log('Using existing warehouse id:', warehouseId);
    }

    // POST to API
    const baseUrl = `http://localhost:${process.env.PORT || 5000}`;
    const body = { productId, warehouseId, quantity: 12, referenceId: null, referenceType: 'test', notes: 'automated test' };
    console.log('Posting receive to', `${baseUrl}/api/inventory/receive`, body);

    const res = await fetch(`${baseUrl}/api/inventory/receive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => null);
    console.log('API response status:', res.status, 'body:', data);

    // check latest movement
    const mv = await db.query('SELECT * FROM inventory_movements WHERE product_id = $1 ORDER BY created_at DESC LIMIT 1', [productId]);
    console.log('Latest movement:', mv.rows[0] || null);

    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('Test failed:', err.message);
    try { await db.close(); } catch (e) {}
    process.exit(1);
  }
}

run();
