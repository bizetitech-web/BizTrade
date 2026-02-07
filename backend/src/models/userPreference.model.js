const db = require('../database/db');

class UserPreference {
  static async getByUserId(userId) {
    const res = await db.query(`SELECT id, user_id, preferences, created_at, updated_at FROM user_preferences WHERE user_id = $1`, [userId]);
    const row = res.rows[0];
    if (!row) return null;
    const prefs = row.preferences || {};
    return {
      id: row.id,
      user_id: row.user_id,
      theme: prefs.theme || 'system',
      language: prefs.language || 'en',
      notifications_enabled: prefs.notifications_enabled ?? true,
      email_notifications: prefs.email_notifications ?? true,
      created_at: row.created_at,
      updated_at: row.updated_at,
      preferences: prefs
    };
  }

  static async upsert(userId, prefs = {}) {
    const res = await db.query(`
      INSERT INTO user_preferences (user_id, preferences, created_at, updated_at)
      VALUES ($1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (user_id) DO UPDATE SET preferences = EXCLUDED.preferences, updated_at = CURRENT_TIMESTAMP
      RETURNING id, user_id, preferences, created_at, updated_at
    `, [userId, JSON.stringify(prefs)]);
    const row = res.rows[0];
    const p = row.preferences || {};
    return {
      id: row.id,
      user_id: row.user_id,
      theme: p.theme || 'system',
      language: p.language || 'en',
      notifications_enabled: p.notifications_enabled ?? true,
      email_notifications: p.email_notifications ?? true,
      created_at: row.created_at,
      updated_at: row.updated_at,
      preferences: p
    };
  }
}

module.exports = UserPreference;
