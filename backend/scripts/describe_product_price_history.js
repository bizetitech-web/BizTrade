const db = require('../src/database/db');

async function run() {
  try {
    const res = await db.query(`
      SELECT column_name, data_type, is_nullable, column_default,
             (CASE WHEN is_identity = 'YES' THEN 'identity' ELSE '' END) as identity
      FROM information_schema.columns
      WHERE table_name = 'product_price_history'
      ORDER BY ordinal_position
    `);
    console.log('Columns:', res.rows);
    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('Describe failed:', err.message);
    try { await db.close(); } catch (e) {}
    process.exit(1);
  }
}

run();
