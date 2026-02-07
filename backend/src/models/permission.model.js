const db = require('../database/db');

class Permission {
  static async findAll({ search = '', module = null, action = null, resource_type = null, limit = 1000, page = 1 } = {}) {
    const where = [];
    const params = [];
    let idx = 1;
    if (search) {
      where.push(`(module ILIKE $${idx} OR action ILIKE $${idx} OR resource_type ILIKE $${idx} OR description ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (module) { where.push(`module = $${idx}`); params.push(module); idx++; }
    if (action) { where.push(`action = $${idx}`); params.push(action); idx++; }
    if (resource_type) { where.push(`resource_type = $${idx}`); params.push(resource_type); idx++; }

    const offset = (page - 1) * limit;
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const sql = `SELECT id, uuid, module, action, resource_type, description, created_at FROM permissions ${whereSql} ORDER BY module, action LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(limit, offset);
    const res = await db.query(sql, params);

    const countSql = `SELECT COUNT(*)::int as total FROM permissions ${whereSql}`;
    const countParams = params.slice(0, params.length - 2);
    const countRes = await db.query(countSql, countParams);
    const total = parseInt(countRes.rows[0]?.total || res.rows.length, 10);
    return { rows: res.rows, total };
  }

  static async findById(id) {
    const res = await db.query(`SELECT id, uuid, module, action, resource_type, description, created_at FROM permissions WHERE id = $1`, [id]);
    return res.rows[0];
  }

  static async findByModuleAction(moduleName, action, resourceType = 'all') {
    const res = await db.query(`SELECT id, uuid, module, action, resource_type, description FROM permissions WHERE module = $1 AND action = $2 AND resource_type = $3`, [moduleName, action, resourceType]);
    return res.rows[0];
  }

  static async register({ module, action, resource_type = 'all', description = null }) {
    const res = await db.query(
      `INSERT INTO permissions (uuid, module, action, resource_type, description) VALUES (uuid_generate_v4(), $1, $2, $3, $4) ON CONFLICT (module, action, resource_type) DO UPDATE SET description = COALESCE(EXCLUDED.description, permissions.description) RETURNING *`,
      [module, action, resource_type, description]
    );
    return res.rows[0];
  }

  static async bulkRegister(list = []) {
    if (!Array.isArray(list) || list.length === 0) return [];
    return db.transaction(async (client) => {
      const results = [];
      for (const p of list) {
        const rec = await client.query(
          `INSERT INTO permissions (uuid, module, action, resource_type, description) VALUES (uuid_generate_v4(), $1, $2, $3, $4) ON CONFLICT (module, action, resource_type) DO UPDATE SET description = COALESCE(EXCLUDED.description, permissions.description) RETURNING *`,
          [p.module, p.action, p.resource_type || 'all', p.description || null]
        );
        results.push(rec.rows[0]);
      }
      return results;
    });
  }

  static async getModules() {
    const res = await db.query(`SELECT DISTINCT module FROM permissions ORDER BY module`);
    return res.rows.map(r => r.module);
  }

  static async getPermissionTree() {
    const res = await db.query(`SELECT id, module, action, resource_type, description FROM permissions ORDER BY module, action, resource_type`);
    const tree = {};
    for (const p of res.rows) {
      tree[p.module] = tree[p.module] || {};
      tree[p.module][p.action] = tree[p.module][p.action] || {};
      tree[p.module][p.action][p.resource_type] = tree[p.module][p.action][p.resource_type] || [];
      tree[p.module][p.action][p.resource_type].push(p);
    }
    return tree;
  }

  static async validatePermissionIds(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return [];
    const params = ids.map((_, i) => `$${i + 1}`).join(',');
    const res = await db.query(`SELECT id FROM permissions WHERE id IN (${params})`, ids);
    return res.rows.map(r => r.id);
  }
}

module.exports = Permission;
