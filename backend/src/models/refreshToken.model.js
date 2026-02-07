const db = require('../database/db');
const crypto = require('crypto');

class RefreshToken {
  static hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  static async create({ token, userId, expiresAt, ip = null, userAgent = null }) {
    const tokenHash = this.hashToken(token);
    const res = await db.query(`
      INSERT INTO refresh_tokens (token_hash, user_id, expires_at, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5) RETURNING *
    `, [tokenHash, userId, expiresAt, ip, userAgent]);
    return res.rows[0];
  }

  static async findByToken(token) {
    const tokenHash = this.hashToken(token);
    const res = await db.query(`SELECT * FROM refresh_tokens WHERE token_hash = $1 LIMIT 1`, [tokenHash]);
    return res.rows[0];
  }

  static async revoke(token, replacedBy = null) {
    const tokenHash = this.hashToken(token);
    await db.query(`UPDATE refresh_tokens SET revoked = true, replaced_by_token = $2 WHERE token_hash = $1`, [tokenHash, replacedBy]);
  }

  static async revokeById(id) {
    await db.query(`UPDATE refresh_tokens SET revoked = true WHERE id = $1`, [id]);
  }

  static async revokeAllForUser(userId) {
    await db.query(`UPDATE refresh_tokens SET revoked = true WHERE user_id = $1`, [userId]);
  }

  static async deleteExpired() {
    await db.query(`DELETE FROM refresh_tokens WHERE expires_at < NOW()`);
  }

  static async findByUser(userId, { includeRevoked = false } = {}) {
    const q = `
      SELECT id, user_id, created_at, expires_at, ip_address, user_agent, revoked
      FROM refresh_tokens
      WHERE user_id = $1
      ${includeRevoked ? '' : 'AND revoked = false AND expires_at > NOW()'}
      ORDER BY created_at DESC
    `;
    const res = await db.query(q, [userId]);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(`
      SELECT id, user_id, created_at, expires_at, ip_address, user_agent, revoked
      FROM refresh_tokens WHERE id = $1 LIMIT 1
    `, [id]);
    return res.rows[0];
  }
}

module.exports = RefreshToken;
