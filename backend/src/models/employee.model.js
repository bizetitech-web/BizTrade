const db = require('../database/db');

class Employee {
    static async create(data) {
        // Note: identity/contact fields (email, first_name, last_name, phone) were moved to `users`.
        // `employees` now references `users` via user_id. We only insert employee-specific columns here.
        const cols = ['uuid', 'user_id', 'employee_id', 'department', 'job_title', 'employment_type', 'hire_date', 'termination_date', 'manager_id', 'salary', 'currency_id', 'work_location', 'government_id', 'tax_id', 'bank_account_number', 'bank_name', 'created_by'];
        const params = [];
        // build insert dynamically for provided fields
        const provided = [];
        for (const k of cols.slice(1)) {
            if (!data.hasOwnProperty(k) || data[k] === undefined) continue;

            let val = data[k];
            // Normalize empty strings to null for nullable/FK bigint columns
            if (typeof val === 'string' && val.trim() === '') {
                val = null;
            }

            // Coerce numeric-looking fields to integers where appropriate
            if (['user_id', 'manager_id', 'currency_id', 'created_by'].includes(k)) {
                if (val === null) {
                    // keep null
                } else if (typeof val === 'string' && /^\d+$/.test(val)) {
                    val = parseInt(val, 10);
                } else if (typeof val === 'number') {
                    val = Math.trunc(val);
                }
            }

            provided.push(k);
            params.push(val);
        }

        const placeholders = provided.map((_, i) => `$${i + 1}`).join(', ');
        const insertCols = provided.join(', ');

        const sql = `INSERT INTO employees (uuid${insertCols ? ', ' + insertCols : ''}) VALUES (uuid_generate_v4()${placeholders ? ', ' + placeholders : ''}) RETURNING *`;
        const res = await db.query(sql, params);
        // Return employee with joined user identity when available
        return await this.findById(res.rows[0].id);
    }

    static async findAll({ limit = 50, offset = 0, search = null, department = null, role = null, status = null } = {}) {
        const conditions = [];
        const params = [];
        let idx = 1;

        // status filter: 'active' => not deleted and active, 'deleted' => deleted, 'all' => no filter
        if (!status || status === 'active') {
            conditions.push('e.is_deleted = false');
            conditions.push('e.is_active = true');
        } else if (status === 'deleted') {
            conditions.push('e.is_deleted = true');
        }

        if (department) {
            conditions.push(`e.department = $${idx}`);
            params.push(department);
            idx++;
        }

        if (search) {
            conditions.push(`(u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx} OR u.email ILIKE $${idx} OR e.employee_id ILIKE $${idx})`);
            params.push(`%${search}%`);
            idx++;
        }

        if (role) {
            // role is expected to be role id
            conditions.push(`EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON ur.role_id = r.id WHERE ur.user_id = e.user_id AND r.id = $${idx} AND ur.is_active = true AND r.is_active = true)`);
            params.push(parseInt(role, 10));
            idx++;
        }

        let sql = `SELECT e.id, e.uuid, e.user_id, e.employee_id, u.email AS email, u.first_name AS first_name, u.last_name AS last_name, u.phone AS phone, e.department, e.job_title, e.employment_type, e.hire_date, e.termination_date, e.manager_id, e.salary, e.currency_id, e.work_location, e.is_active, e.is_deleted, e.created_at, e.updated_at FROM employees e LEFT JOIN users u ON e.user_id = u.id`;
        if (conditions.length) sql += ` WHERE ` + conditions.join(' AND ');
        sql += ` ORDER BY e.created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`;
        params.push(limit);
        params.push(offset);

        const res = await db.query(sql, params);
        return res.rows;
    }

    static async findById(id) {
        const res = await db.query(`SELECT e.id, e.uuid, e.user_id, e.employee_id, u.email AS email, u.first_name AS first_name, u.last_name AS last_name, u.phone AS phone, e.department, e.job_title, e.employment_type, e.hire_date, e.termination_date, e.manager_id, e.salary, e.currency_id, e.work_location, e.is_active, e.is_deleted, e.created_at, e.updated_at FROM employees e LEFT JOIN users u ON e.user_id = u.id WHERE e.id = $1`, [id]);
        return res.rows[0];
    }

    static async findByUserId(userId) {
        const res = await db.query(`SELECT e.id, e.uuid, e.user_id, e.employee_id, u.email AS email, u.first_name AS first_name, u.last_name AS last_name, u.phone AS phone, e.department, e.job_title, e.employment_type, e.hire_date, e.termination_date, e.manager_id, e.salary, e.currency_id, e.work_location, e.is_active, e.is_deleted, e.created_at, e.updated_at FROM employees e LEFT JOIN users u ON e.user_id = u.id WHERE e.user_id = $1`, [userId]);
        return res.rows[0];
    }

    static async update(id, fields = {}) {
        // Prevent updating identity/contact fields on employees; those live on users
        const forbidden = new Set(['email', 'first_name', 'last_name', 'phone']);
        const cols = [];
        const vals = [];
        let idx = 1;
        for (const [k, v] of Object.entries(fields)) {
            if (forbidden.has(k)) continue;
            cols.push(`${k} = $${idx}`);
            vals.push(v);
            idx++;
        }
        if (cols.length === 0) return this.findById(id);
        const sql = `UPDATE employees SET ${cols.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${idx} RETURNING id`;
        vals.push(id);
        const res = await db.query(sql, vals);
        if (!res.rows[0]) return null;
        return this.findById(id);
    }

    static async softDelete(id, deletedBy = null) {
        const res = await db.query(`UPDATE employees SET is_deleted = true, is_active = false, deleted_at = CURRENT_TIMESTAMP, deleted_by = $1 WHERE id = $2 RETURNING *`, [deletedBy, id]);
        return res.rows[0];
    }

    static async undelete(id) {
        const res = await db.query(`UPDATE employees SET is_deleted = false, is_active = true, deleted_at = NULL, deleted_by = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [id]);
        return res.rows[0];
    }

    static async getSummary() {
        const res = await db.query(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE is_deleted = false AND is_active = true) AS active, COUNT(*) FILTER (WHERE is_deleted = true) AS deleted FROM employees`);
        return res.rows[0];
    }
}

module.exports = Employee;
