const db = require('../src/database/db');

async function run() {
  try {
    console.log('Ensuring product price columns exist...');
    const sql = `ALTER TABLE products
      ADD COLUMN IF NOT EXISTS unit_price NUMERIC(10,2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS default_units_per_carton INT DEFAULT 1,
      ADD COLUMN IF NOT EXISTS price_change_reason TEXT,
      ADD COLUMN IF NOT EXISTS updated_by BIGINT REFERENCES users(id);`;
    await db.query(sql);
    console.log('✅ product columns ensured.');
    process.exit(0);
  } catch (err) {
    console.error('Failed to ensure product columns:', err);
    process.exit(1);
  }
}

run();
