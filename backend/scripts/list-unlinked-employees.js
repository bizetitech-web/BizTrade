const db = require('../src/database/db');

async function run() {
    try {
        const res = await db.query(`SELECT id, uuid, employee_id, department, job_title FROM employees WHERE user_id IS NULL AND is_deleted = false ORDER BY id LIMIT 1000`);
        if (!res.rows || res.rows.length === 0) {
            console.log('No unlinked employees found.');
            process.exit(0);
        }
        console.table(res.rows);
        process.exit(0);
    } catch (err) {
        console.error('Failed to list unlinked employees:', err);
        process.exit(1);
    }
}

run();
