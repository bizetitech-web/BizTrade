const db = require('../src/database/db');

async function run() {
  try {
    console.log('1) Check sequence existence and current value');
    let res = await db.query("SELECT relname, relkind FROM pg_class WHERE relname = 'product_price_history_id_seq'");
    console.log('sequence row count:', res.rowCount, 'rows:', res.rows);

    console.log('\n2) Inspect id column default and identity status');
    res = await db.query(`
      SELECT a.attname as column,
             pg_get_serial_sequence('product_price_history', 'id') as serial_seq,
             (SELECT pg_get_expr(ad.adbin, ad.adrelid) FROM pg_attrdef ad WHERE ad.adrelid = a.attrelid AND ad.adnum = a.attnum) as default_expr,
             a.attidentity as identity
      FROM pg_attribute a
      WHERE a.attrelid = 'product_price_history'::regclass AND a.attname = 'id'
    `);
    console.log('id column info:', res.rows);

    console.log('\n3) Sequence current value (if exists)');
    try {
      res = await db.query("SELECT last_value, is_called FROM product_price_history_id_seq");
      console.log('sequence last_value:', res.rows);
    } catch (e) {
      console.warn('Could not read sequence directly:', e.message);
    }

    console.log('\n4) Max(id) from product_price_history');
    res = await db.query('SELECT max(id) as max_id FROM product_price_history');
    console.log('max id:', res.rows[0]);

    console.log('\n5) Attempt a test INSERT in a transaction and rollback');
    await db.transaction(async (client) => {
      // Attempt insert with minimal required fields; adapt if table has other NOT NULL columns
      // We'll insert using DEFAULT for id to test identity/sequence behavior
      const insertSql = `INSERT INTO product_price_history (product_id, unit_price, change_reason, changed_by) VALUES ($1,$2,$3,$4) RETURNING id`;
      try {
        const r = await client.query(insertSql, [1, 9.99, 'verification test', 1]);
        console.log('Test insert returned id:', r.rows[0]);
      } catch (e) {
        console.warn('Test insert failed:', e.message);
        throw e;
      }
      // Throw to force rollback
      throw new Error('rollback-test');
    }).catch(err => {
      if (err.message === 'rollback-test') console.log('Rolled back test insert.');
      else console.warn('Transaction failed:', err.message);
    });

    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('Verification failed:', err.message);
    try { await db.close(); } catch (e) {}
    process.exit(1);
  }
}

run();
