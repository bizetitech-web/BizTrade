const db = require('../src/database/db');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const dryRun = process.argv.includes('--dry-run');

async function run() {
    try {
        console.log(`Bulk-create users for unlinked employees${dryRun ? ' (dry-run)' : ''}...`);
        const res = await db.query(`SELECT id, employee_id, department, job_title FROM employees WHERE user_id IS NULL AND is_deleted = false ORDER BY id`);
        const rows = res.rows || [];
        if (rows.length === 0) {
            console.log('No unlinked employees found.');
            process.exit(0);
        }

        for (const emp of rows) {
            // create a fake email if none exists
            let email = emp.employee_id ? `${emp.employee_id}@example.local` : `emp${emp.id}@example.local`;
            // ensure email is unique
            const exists = await db.query('SELECT id FROM users WHERE email = $1', [email]);
            if (exists.rows.length) {
                email = `emp${emp.id}_${crypto.randomBytes(3).toString('hex')}@example.local`;
            }
            const password = crypto.randomBytes(6).toString('base64');
            const passwordHash = await bcrypt.hash(password, 10);
            if (dryRun) {
                console.log('[DRY] Would create user for employee', emp.id, email);
                continue;
            }
            const ures = await db.query(`INSERT INTO users (uuid, email, password_hash, first_name, last_name, phone, department, job_title, is_active, created_at) VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, true, CURRENT_TIMESTAMP) RETURNING id`, [email, passwordHash, null, null, null, emp.department, emp.job_title]);
            const userId = ures.rows[0].id;
            await db.query('UPDATE employees SET user_id = $1 WHERE id = $2', [userId, emp.id]);
            console.log('Created user', userId, 'for employee', emp.id, email);
        }

        console.log('Done.');
        process.exit(0);
    } catch (err) {
        console.error('Bulk create failed:', err);
        process.exit(1);
    }
}

run();
