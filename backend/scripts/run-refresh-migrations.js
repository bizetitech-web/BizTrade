const fs = require('fs');
const path = require('path');
const db = require('../src/database/db');

async function runMigrations() {
  try {
    const sqlPath = path.join(__dirname, '..', 'src', 'database', 'refresh_tokens.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    console.log('Running refresh token migrations...');
    await db.query(sql);
    console.log('Refresh token migrations completed.');
    process.exit(0);
  } catch (err) {
    console.error('Refresh migrations error:', err);
    process.exit(1);
  }
}

runMigrations();
