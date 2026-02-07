const db = require('../database/db');

class Audit {
  static async log({ userId, eventType, action = null, resourceType = null, resourceId = null, ip = null, userAgent = null, meta = {} }) {
    const actionValue = action || eventType || 'unknown';
    // ensure resource_type is non-null (schema requires it)
    const resourceTypeValue = resourceType || actionValue || 'system';
    // schema has `description` instead of `meta` column — stringify meta into description
    const description = typeof meta === 'string' ? meta : JSON.stringify(meta);
    await db.query(`
      INSERT INTO audit_logs (user_id, action, resource_type, resource_id, description, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [userId, actionValue, resourceTypeValue, resourceId, description, ip, userAgent]);
  }

  static async findAll({ limit = 100, offset = 0 } = {}) {
    const res = await db.query(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]);
    return res.rows;
  }
}

module.exports = Audit;
