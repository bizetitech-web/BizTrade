const db = require('../database/db');
const bcrypt = require('bcrypt');

class User {
    static async create(userData) {
        const { 
            email, password, firstName, lastName, 
            phone, department, jobTitle 
        } = userData;
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const result = await db.query(`
            INSERT INTO users (
                uuid, email, password_hash, first_name, last_name, 
                phone, department, job_title
            ) VALUES (
                uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7
            ) RETURNING id, uuid, email, first_name, last_name, 
              phone, department, job_title, is_active, created_at;
        `, [email, hashedPassword, firstName, lastName, phone, department, jobTitle]);
        
        return result.rows[0];
    }

    static async findAll({ limit = 50, offset = 0, search = null, department = null, status = 'active' } = {}) {
        const conditions = [];
        const params = [];
        let idx = 1;

        // status: 'active' (default) => is_deleted = false; 'deleted' => is_deleted = true; 'all' => no filter
        if (status === 'active') {
            conditions.push(`is_deleted = false`);
        } else if (status === 'deleted') {
            conditions.push(`is_deleted = true`);
        }

        if (department) {
            conditions.push(`department = $${idx}`);
            params.push(department);
            idx++;
        }

        if (search) {
            conditions.push(`(email ILIKE $${idx} OR first_name ILIKE $${idx} OR last_name ILIKE $${idx})`);
            params.push(`%${search}%`);
            idx++;
        }

        let sql = `SELECT id, uuid, email, first_name, last_name, phone, department, job_title, is_active, is_deleted, created_at FROM users`;
        if (conditions.length) sql += ` WHERE ` + conditions.join(' AND ');
        sql += ` ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`;
        params.push(limit);
        params.push(offset);

        const res = await db.query(sql, params);
        return res.rows;
    }
    
    static async findByEmail(email) {
        const result = await db.query(`
            SELECT id, uuid, email, password_hash, first_name, last_name,
                   phone, department, job_title, is_active, is_deleted,
                   last_login_at, login_attempts, locked_until
            FROM users 
            WHERE email = $1 AND is_deleted = false;
        `, [email]);
        
        return result.rows[0];
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT id, uuid, email, first_name, last_name,
                   phone, department, job_title, is_active,
                   avatar_url, last_login_at, created_at
            FROM users 
            WHERE id = $1 AND is_deleted = false;
        `, [id]);
        
        return result.rows[0];
    }

    static async findForAuthById(id) {
        const result = await db.query(`SELECT id, uuid, email, password_hash, is_active, is_deleted FROM users WHERE id = $1`, [id]);
        return result.rows[0];
    }
    
    static async updateLoginInfo(userId, loginInfo) {
        await db.query(`
            UPDATE users 
            SET last_login_at = $1, 
                login_attempts = $2,
                locked_until = $3
            WHERE id = $4;
        `, [loginInfo.lastLoginAt, loginInfo.loginAttempts, loginInfo.lockedUntil, userId]);
    }
    
    static async updatePassword(userId, newPassword) {
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await db.query(`
            UPDATE users 
            SET password_hash = $1,
                must_change_password = false,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $2;
        `, [hashedPassword, userId]);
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
        const sql = `UPDATE users SET ${cols.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${idx} RETURNING id, uuid, email, first_name, last_name, phone, department, job_title, avatar_url, is_active`;
        vals.push(id);
        const res = await db.query(sql, vals);
        return res.rows[0];
    }

    static async softDelete(id) {
        await db.query(`UPDATE users SET is_deleted = true, is_active = false WHERE id = $1`, [id]);
    }

    static async delete(id, deletedBy = null) {
        await db.query(`
            UPDATE users
            SET is_deleted = true,
                is_active = false,
                deleted_at = CURRENT_TIMESTAMP,
                deleted_by = $1
            WHERE id = $2;
        `, [deletedBy, id]);
    }

    static async updateAvatar(id, avatarUrl) {
        const res = await db.query(`UPDATE users SET avatar_url = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING avatar_url`, [avatarUrl, id]);
        return res.rows[0];
    }
    
    static async getRoles(userId) {
        const result = await db.query(`
            SELECT r.id, r.name, r.description
            FROM roles r
            JOIN user_roles ur ON r.id = ur.role_id
            WHERE ur.user_id = $1 AND ur.is_active = true
            AND r.is_active = true AND r.is_deleted = false;
        `, [userId]);
        
        return result.rows;
    }

    static async findByRole(roleNamePattern, { limit = 50, offset = 0, search = null } = {}) {
        const params = [];
        let idx = 1;
        // Aggregate roles into an array and return one row per user
        let sql = `SELECT u.id, u.uuid, u.email, u.first_name, u.last_name, u.phone, u.department, u.job_title, u.is_active, array_agg(DISTINCT r.name) AS roles
                   FROM users u
                   JOIN user_roles ur ON ur.user_id = u.id
                   JOIN roles r ON r.id = ur.role_id
                   WHERE ur.is_active = true AND r.is_active = true AND u.is_deleted = false`;
        if (roleNamePattern) {
            sql += ` AND r.name ILIKE $${idx}`;
            params.push(`%${roleNamePattern}%`);
            idx++;
        }
        if (search) {
            sql += ` AND (u.email ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx})`;
            params.push(`%${search}%`);
            idx++;
        }
        sql += ` GROUP BY u.id ORDER BY u.first_name ASC LIMIT $${idx} OFFSET $${idx + 1}`;
        params.push(limit, offset);
        const res = await db.query(sql, params);
        return res.rows;
    }
    
    static async getPermissions(userId) {
        const result = await db.query(`
            SELECT DISTINCT p.module, p.action, p.resource_type
            FROM permissions p
            JOIN role_permissions rp ON p.id = rp.permission_id
            JOIN user_roles ur ON rp.role_id = ur.role_id
            WHERE ur.user_id = $1 
            AND ur.is_active = true
            AND p.id IS NOT NULL;
        `, [userId]);
        
        return result.rows;
    }

    static async getSummary() {
        const res = await db.query(`
            SELECT
              COUNT(*) AS total,
              COUNT(*) FILTER (WHERE is_deleted = false) AS active,
              COUNT(*) FILTER (WHERE is_deleted = true) AS deleted
            FROM users;
        `);
        return res.rows[0];
    }

    static async bulkUpdateStatus(ids = [], isActive = true, updatedBy = null) {
        if (!Array.isArray(ids) || ids.length === 0) return { rowCount: 0 };
        const res = await db.query(`
            UPDATE users
            SET is_active = $1, updated_at = CURRENT_TIMESTAMP, updated_by = $2
            WHERE id = ANY($3::int[])
        `, [isActive, updatedBy, ids]);
        return res;
    }
}

module.exports = User;