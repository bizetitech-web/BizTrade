const db = require('../src/database/db');

async function run() {
  try {
    const totals = await db.query(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE manager_user_id IS NOT NULL)::int AS with_manager,
      COUNT(*) FILTER (WHERE meta IS NOT NULL AND (meta->>'legacyContact') IS NOT NULL)::int AS with_legacy_contact,
      COUNT(*) FILTER (WHERE meta IS NOT NULL AND (meta->>'legacyContactPhone') IS NOT NULL)::int AS with_legacy_phone
      FROM warehouses`);

    console.log('Warehouse counts:', totals.rows[0]);

    const sample = await db.query(`SELECT id, name, code, manager_user_id, meta->>'legacyContact' AS legacyContact, meta->>'legacyContactPhone' AS legacyContactPhone
      FROM warehouses
      ORDER BY id LIMIT 50`);

    console.log('Sample rows (up to 50):');
    console.table(sample.rows);

    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('Error reporting warehouses:', err);
    try { await db.close(); } catch (e) {}
    process.exit(1);
  }
}

if (require.main === module) run();
module.exports = { run };
