const db = require('../database/db');

class Role {
  static async findAll({ page = 1, limit = 20, search = '', systemOnly = null } = {}) {
    const offset = (page - 1) * limit;
    const where = ['is_deleted = false'];
    const params = [];
    let idx = 1;

    if (search) {
      where.push(`(name ILIKE $${idx} OR description ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    if (systemOnly === true) {
      where.push(`is_system_role = true`);
    } else if (systemOnly === false) {
      where.push(`is_system_role = false`);
    }

    // capture params for count (before limit/offset)
    const countParams = params.slice();

    params.push(limit);
    params.push(offset);

    const sql = `SELECT id, uuid, name, description, is_system_role, is_active, created_at,
      (SELECT COUNT(*) FROM role_permissions rp WHERE rp.role_id = roles.id) as permission_count
      FROM roles WHERE ${where.join(' AND ')} ORDER BY name LIMIT $${idx} OFFSET $${idx + 1}`;

    const res = await db.query(sql, params);

    // total count
    const countSql = `SELECT COUNT(*)::int as total FROM roles WHERE ${where.join(' AND ')}`;
    const countRes = await db.query(countSql, countParams);
    const total = countRes.rows[0] ? parseInt(countRes.rows[0].total, 10) : res.rows.length;
    return { rows: res.rows, total };
  }

  static async findById(id) {
    const res = await db.query(`SELECT id, uuid, name, description, is_system_role, is_active, created_at,
      (SELECT COUNT(*) FROM role_permissions rp WHERE rp.role_id = roles.id) as permission_count
      FROM roles WHERE id = $1 AND is_deleted = false`, [id]);
    return res.rows[0];
  }

  static async create({ name, description, is_active = true, is_system_role = false }) {
    const res = await db.query(`INSERT INTO roles (uuid, name, description, is_system_role, is_active) VALUES (uuid_generate_v4(), $1, $2, $3, $4) RETURNING id, uuid, name, description, is_system_role, is_active, created_at`, [name, description, is_system_role, is_active]);
    return res.rows[0];
  }

  static async update(id, { name, description, is_active }) {
    const fields = [];
    const params = [];
    let idx = 1;
    if (name !== undefined) { fields.push(`name = $${idx++}`); params.push(name); }
    if (description !== undefined) { fields.push(`description = $${idx++}`); params.push(description); }
    if (is_active !== undefined) { fields.push(`is_active = $${idx++}`); params.push(is_active); }
    if (fields.length === 0) return this.findById(id);
    params.push(id);
    const sql = `UPDATE roles SET ${fields.join(', ')} WHERE id = $${idx} RETURNING id, uuid, name, description, is_system_role, is_active`;
    const res = await db.query(sql, params);
    return res.rows[0];
  }

  static async delete(id, deletedBy = null) {
    // soft delete
    await db.query(`UPDATE roles SET is_deleted = true, is_active = false WHERE id = $1`, [id]);
  }

  static async getPermissions(roleId) {
    const res = await db.query(`SELECT p.id, p.module, p.action, p.resource_type, p.description
      FROM permissions p JOIN role_permissions rp ON p.id = rp.permission_id WHERE rp.role_id = $1`, [roleId]);
    return res.rows;
  }

  static async assignPermissions(roleId, permissionIds = []) {
    return db.transaction(async (client) => {
      await client.query(`DELETE FROM role_permissions WHERE role_id = $1`, [roleId]);
      if (!permissionIds || permissionIds.length === 0) return [];
      const values = permissionIds.map((_, i) => `($1, $${i + 2})`).join(',');
      const params = [roleId, ...permissionIds];
      const res = await client.query(`INSERT INTO role_permissions (role_id, permission_id) VALUES ${values} RETURNING *`, params);
      return res.rows;
    });
  }

  static async isSystemRole(id) {
    const res = await db.query(`SELECT is_system_role FROM roles WHERE id = $1`, [id]);
    return res.rows[0] && res.rows[0].is_system_role;
  }
}

module.exports = Role;

