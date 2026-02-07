const fs = require('fs');
const path = require('path');
const db = require('../src/database/db');

function normalize(s) {
  if (!s) return '';
  return s.toLowerCase().replace(/[^a-z0-9@ ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function levenshtein(a, b) {
  if (!a) return b.length;
  if (!b) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function scoreMatch(warehouseName, user) {
  const w = normalize(warehouseName);
  const userFull = normalize(`${user.first_name || ''} ${user.last_name || ''}`);
  const email = (user.email || '').toLowerCase();

  if (!w) return { score: 0, reason: 'empty_warehouse_contact' };

  if (w === userFull || w === email) return { score: 1.0, reason: 'exact_name_or_email' };
  if (email && (w.includes(email) || email.includes(w))) return { score: 0.95, reason: 'email_substring' };

  const wTokens = w.split(' ');
  const userTokens = userFull.split(' ');
  const common = wTokens.filter(t => t && userTokens.includes(t)).length;
  if (common > 0) {
    const ratio = Math.min(0.9, 0.6 + (common / Math.max(wTokens.length, userTokens.length)) * 0.4);
    return { score: ratio, reason: 'token_overlap' };
  }

  const lev = levenshtein(w, userFull);
  const maxLen = Math.max(w.length, userFull.length) || 1;
  const similarity = 1 - (lev / maxLen);
  if (similarity > 0.6) return { score: 0.5 + (similarity - 0.6) * 0.8, reason: 'levenshtein_similar' };

  return { score: 0, reason: 'no_match' };
}

async function run() {
  try {
    console.log('Fetching warehouses with legacy contact_person...');
    const whRes = await db.query('SELECT id, name, contact_person FROM warehouses WHERE contact_person IS NOT NULL AND (manager_user_id IS NULL)');
    const warehouses = whRes.rows;
    console.log(`Found ${warehouses.length} warehouses to evaluate`);

    console.log('Fetching users...');
    const uRes = await db.query('SELECT id, first_name, last_name, email FROM users');
    const users = uRes.rows;
    console.log(`Loaded ${users.length} users`);

    const report = [];

    for (const w of warehouses) {
      const candidates = [];
      for (const u of users) {
        const { score, reason } = scoreMatch(w.contact_person, u);
        if (score > 0) candidates.push({ userId: u.id, first_name: u.first_name, last_name: u.last_name, email: u.email, score, reason });
      }
      candidates.sort((a, b) => b.score - a.score);
      report.push({ warehouseId: w.id, name: w.name, contactPerson: w.contact_person, candidates: candidates.slice(0, 10) });
    }

    const outDir = path.join(__dirname, 'reports');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, 'warehouse-backfill-report.json');
    fs.writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), count: report.length, report }, null, 2));
    console.log('Report written to', outFile);
    process.exit(0);
  } catch (err) {
    console.error('Error generating report', err);
    process.exit(2);
  } finally {
    try { await db.close(); } catch (e) {}
  }
}

if (require.main === module) run();

module.exports = { run };
