const db = require('../database/db');

class LoginHistory {
  static async record({ userId = null, ip = null, successful = false, userAgent = null }) {
    await db.query(`INSERT INTO login_history (user_id, ip_address, successful, user_agent) VALUES ($1, $2, $3, $4)`, [userId, ip, successful, userAgent]);
  }

  static async findAll({ limit = 100, offset = 0 } = {}) {
    const res = await db.query(`SELECT * FROM login_history ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]);
    return res.rows;
  }
}

module.exports = LoginHistory;
