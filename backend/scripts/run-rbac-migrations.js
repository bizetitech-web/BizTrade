const fs = require('fs');
const path = require('path');
const db = require('../src/database/db');

async function runMigrations() {
  try {
    const sqlPath = path.join(__dirname, '..', 'src', 'database', 'rbac.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    console.log('Running RBAC migrations...');
    await db.query(sql);
    console.log('RBAC migrations completed.');
    process.exit(0);
  } catch (err) {
    console.error('RBAC migration error:', err);
    process.exit(1);
  }
}

runMigrations();
