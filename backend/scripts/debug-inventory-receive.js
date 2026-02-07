const db = require('../src/database/db');
const Inventory = require('../src/models/inventory.model');

(async () => {
  try {
    const p = await db.query('SELECT id FROM products LIMIT 1');
    const w = await db.query('SELECT id FROM warehouses LIMIT 1');
    const productId = p.rows[0].id;
    const warehouseId = w.rows[0].id;
    console.log('Using', { productId, warehouseId });
    const res = await Inventory.receive({ productId, warehouseId, quantity: 12, referenceType: 'test', notes: 'dbg' });
    console.log('receive result', res);
    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('debug receive error:', err);
    try { await db.close(); } catch (_) {}
    process.exit(1);
  }
})();
