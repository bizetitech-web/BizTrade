const db = require('../database/db');

class PermissionService {
  static async getAllPermissions() {
    const res = await db.query(`SELECT id, module, action, resource_type, description FROM permissions ORDER BY module, action`);
    return res.rows;
  }

  static async getModules() {
    const res = await db.query(`SELECT DISTINCT module FROM permissions ORDER BY module`);
    return res.rows.map(r => r.module);
  }

  static async validatePermissionIds(ids = []) {
    if (!ids || ids.length === 0) return [];
    const params = ids.map((_, i) => `$${i + 1}`).join(',');
    const res = await db.query(`SELECT id FROM permissions WHERE id IN (${params})`, ids);
    return res.rows.map(r => r.id);
  }

  static async getPermissionTree() {
    const perms = await this.getAllPermissions();
    const tree = {};
    for (const p of perms) {
      if (!tree[p.module]) tree[p.module] = [];
      tree[p.module].push(p);
    }
    return tree;
  }
}

module.exports = PermissionService;
