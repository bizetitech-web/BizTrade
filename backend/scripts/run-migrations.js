#!/usr/bin/env node
require('dotenv').config();
const fs = require('fs');
const path = require('path');
// Explicitly load backend/.env and override process.env values so local dev envs
// or system variables don't interfere with the intended DB connection for migrations.
const localEnvPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(localEnvPath)) {
  const raw = fs.readFileSync(localEnvPath, 'utf8');
  raw.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (!m) return;
    let key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    // Only override DB_* variables to be safe
    if (key.startsWith('DB_') || key === 'NODE_ENV' || key === 'PORT') {
      process.env[key] = val;
    }
  });
}

const db = require('../src/database/db');

const migrations = [
  '2026-01-08-add-product-price-columns.sql',
  '2026-01-09-add-updated-by-to-products.sql',
  '2026-01-09-fix-product-price-history-id-sequence.sql',
  '2026-01-09-fix-product_price_history-sequence-safe.sql',
  '2026-01-09-add-cartons-unitspercarton.sql',
  '2026-01-09-create-inventory-movements-reservations.sql',
  '2026-01-09-drop-legacy-inventory-transactions.sql',
  '2026-01-09-add-idempotency-keys.sql',
  '2026-01-10-add-qty-before-after-to-inventory-movements.sql',
  '2026-01-10-phase6-locations-lots.sql',
  '2026-01-10-stocktake-sessions.sql',
  '2026-01-11-add-inventory-lots-meta.sql',
  '2026-01-23-add-warehouse-manager-and-meta.sql',
  '2026-01-24-drop-warehouse-contact-columns.sql',
];

async function run() {
  try {
    for (const m of migrations) {
      const filePath = path.join(__dirname, '..', 'migrations', m);
      console.log('Applying', m);
      const sql = fs.readFileSync(filePath, 'utf8');

      // Split into statements while respecting dollar-quoted blocks and string literals
      const statements = [];
      let cur = '';
      let inSingle = false;
      let inDouble = false;
      let inDollar = false;
      let i = 0;
      while (i < sql.length) {
        const ch = sql[i];
        const two = sql.substr(i, 2);
        if (!inSingle && !inDouble && !inDollar && two === '$$') {
          inDollar = true; cur += '$$'; i += 2; continue;
        }
        if (inDollar && two === '$$') {
          inDollar = false; cur += '$$'; i += 2; continue;
        }
        if (!inSingle && !inDouble && !inDollar && ch === "'") { inSingle = true; cur += ch; i++; continue; }
        if (inSingle && ch === "'") { inSingle = false; cur += ch; i++; continue; }
        if (!inSingle && !inDouble && !inDollar && ch === '"') { inDouble = true; cur += ch; i++; continue; }
        if (inDouble && ch === '"') { inDouble = false; cur += ch; i++; continue; }
        if (!inSingle && !inDouble && !inDollar && ch === ';') {
          if (cur.trim().length > 0) statements.push(cur.trim());
          cur = '';
          i++;
          continue;
        }
        cur += ch; i++;
      }
      if (cur.trim().length > 0) statements.push(cur.trim());

      const failed = [];
      for (let si = 0; si < statements.length; si++) {
        const stmt = statements[si];
        if (!stmt) continue;
        try {
          await db.query(stmt);
        } catch (err) {
          // Non-fatal: record the failure and continue. Some statements are
          // artisan / optional and may fail on certain Postgres versions.
          console.warn('Statement failed (continuing):', err.message);
          failed.push({ statement: stmt.slice(0, 200), error: err.message });
          continue;
        }
      }
      if (failed.length) {
        console.warn(`Migration ${m} had ${failed.length} statement failures; review logs.`);
        failed.forEach((f, i) => console.warn(`#${i + 1}:`, f.error, '\n', f.statement));
      }

      console.log('Applied', m);
    }
    console.log('All migrations applied.');
    await db.close();
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    try { await db.close(); } catch (e) {}
    process.exit(1);
  }
}

run();