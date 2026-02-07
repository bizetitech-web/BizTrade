const db = require('../database/db');

class LoginHistory {
  static async createEntry({ user_id, ip_address = null, user_agent = null, login_at = null, logout_at = null, session_duration = null }) {
    const res = await db.query(`
      INSERT INTO login_history (user_id, ip_address, user_agent, login_at, logout_at, session_duration)
      VALUES ($1, $2, $3, COALESCE($4, CURRENT_TIMESTAMP), $5, $6)
      RETURNING id, user_id, ip_address, user_agent, login_at, logout_at, session_duration
    `, [user_id, ip_address, user_agent, login_at, logout_at, session_duration]);
    return res.rows[0];
  }

  static async findByUserId(userId, { limit = 20, page = 1, from = null, to = null } = {}) {
    const offset = (page - 1) * limit;
    const where = ['user_id = $1'];
    const params = [userId];
    let idx = 2;
    if (from) { where.push(`login_at >= $${idx}`); params.push(from); idx++; }
    if (to) { where.push(`login_at <= $${idx}`); params.push(to); idx++; }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sql = `SELECT id, user_id, ip_address, user_agent, login_at, logout_at, session_duration FROM login_history ${whereSql} ORDER BY login_at DESC LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(limit, offset);
    const res = await db.query(sql, params);

    const countSql = `SELECT COUNT(*)::int as total FROM login_history ${whereSql}`;
    const countRes = await db.query(countSql, params.slice(0, params.length - 2));
    const total = parseInt(countRes.rows[0]?.total || res.rows.length, 10);

    return { rows: res.rows, total };
  }
}

module.exports = LoginHistory;
