const db = require('../database/db');

class CustomerDetails {
    static async create(data) {
        const cols = ['company_id','customer_tier','industry','credit_limit','current_balance','total_credit_used','account_manager_id','is_credit_approved','credit_approved_by','credit_approved_at','preferred_shipping_method'];
        const provided = [];
        const params = [];
        for (const k of cols) {
            if (!data.hasOwnProperty(k)) continue;
            let val = data[k];
            if (typeof val === 'string' && val.trim() === '') val = null;
            if (['company_id','account_manager_id','credit_approved_by'].includes(k) && val !== null && val !== undefined) {
                if (typeof val === 'string' && /^\d+$/.test(val)) val = parseInt(val, 10);
            }
            provided.push(k);
            params.push(val);
        }
        const placeholders = provided.map((_, i) => `$${i+1}`).join(', ');
        const insertCols = provided.join(', ');
        const sql = `INSERT INTO customer_details (${insertCols}) VALUES (${placeholders}) RETURNING *`;
        const res = await db.query(sql, params);
        return res.rows[0];
    }

    static async findAll({ limit = 50, offset = 0, search = null, tier = null, industry = null } = {}) {
        const conditions = [];
        const params = [];
        let idx = 1;
        if (tier) {
            conditions.push(`cd.customer_tier = $${idx}`);
            params.push(tier);
            idx++;
        }
        if (industry) {
            conditions.push(`cd.industry = $${idx}`);
            params.push(industry);
            idx++;
        }
        if (search) {
            conditions.push(`(c.legal_name ILIKE $${idx} OR c.trading_name ILIKE $${idx})`);
            params.push(`%${search}%`);
            idx++;
        }

        let sql = `SELECT cd.*, c.legal_name AS company_name, c.trading_name, e.employee_id AS account_manager_eid, u.first_name AS manager_first, u.last_name AS manager_last FROM customer_details cd JOIN companies c ON cd.company_id = c.id LEFT JOIN employees e ON cd.account_manager_id = e.id LEFT JOIN users u ON e.user_id = u.id`;
        if (conditions.length) sql += ` WHERE ` + conditions.join(' AND ');
        sql += ` ORDER BY cd.id DESC LIMIT $${idx} OFFSET $${idx+1}`;
        params.push(limit);
        params.push(offset);
        const res = await db.query(sql, params);
        return res.rows;
    }

    static async findById(id) {
        const res = await db.query(`SELECT cd.*, c.legal_name AS company_name, c.trading_name, e.employee_id AS account_manager_eid, u.first_name AS manager_first, u.last_name AS manager_last FROM customer_details cd JOIN companies c ON cd.company_id = c.id LEFT JOIN employees e ON cd.account_manager_id = e.id LEFT JOIN users u ON e.user_id = u.id WHERE cd.id = $1`, [id]);
        return res.rows[0];
    }

    static async update(id, fields = {}) {
        const cols = [];
        const vals = [];
        let idx = 1;
        for (const [k, v] of Object.entries(fields)) {
            cols.push(`${k} = $${idx}`);
            vals.push(v);
            idx++;
        }
        if (cols.length === 0) return this.findById(id);
        const sql = `UPDATE customer_details SET ${cols.join(', ')}, credit_approved_at = COALESCE(credit_approved_at, NULL) WHERE id = $${idx} RETURNING id`;
        vals.push(id);
        const res = await db.query(sql, vals);
        if (!res.rows[0]) return null;
        return this.findById(id);
    }

    static async delete(id) {
        const res = await db.query('DELETE FROM customer_details WHERE id = $1 RETURNING id', [id]);
        return res.rows[0];
    }

    static async getSummary() {
        const res = await db.query(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE customer_tier = 'gold') AS gold, COUNT(*) FILTER (WHERE customer_tier = 'silver') AS silver, COUNT(*) FILTER (WHERE customer_tier = 'bronze') AS bronze FROM customer_details`);
        return res.rows[0];
    }
}

module.exports = CustomerDetails;
