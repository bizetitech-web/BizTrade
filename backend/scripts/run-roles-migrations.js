const fs = require('fs');
const path = require('path');
const db = require('../src/database/db');

async function runMigrations() {
  try {
    const sqlPath = path.join(__dirname, '..', 'src', 'database', 'roles_indexes.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    console.log('Running roles/indexes migrations...');
    await db.query(sql);
    console.log('Roles/indexes migrations completed.');
    process.exit(0);
  } catch (err) {
    console.error('Roles migration error:', err);
    process.exit(1);
  }
}

runMigrations();
