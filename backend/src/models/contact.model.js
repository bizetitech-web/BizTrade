const db = require('../database/db');

const DEFAULT_CONTACT_TYPE_ID = 1;

class Contact {
  static async create({
    contact_type_id = DEFAULT_CONTACT_TYPE_ID,
    salutation = null,
    first_name,
    last_name,
    position = null,
    email = null,
    phone = null,
    mobile = null,
    is_primary = false,
  }) {
    const res = await db.query(
      `INSERT INTO contacts (
        contact_type_id, salutation, first_name, last_name, position,
        email, phone, mobile, is_primary
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *`,
      [contact_type_id, salutation, first_name, last_name, position, email, phone, mobile, is_primary]
    );
    return res.rows[0];
  }

  static async update(id, fields = {}) {
    const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
    if (!entries.length) return this.findById(id);
    const cols = entries.map(([k]) => k);
    const values = entries.map(([, v]) => v);
    const setters = cols.map((col, idx) => `${col} = $${idx + 1}`);
    values.push(id);
    const res = await db.query(
      `UPDATE contacts SET ${setters.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`,
      values
    );
    return res.rows[0];
  }

  static async findById(id) {
    const res = await db.query('SELECT * FROM contacts WHERE id = $1', [id]);
    return res.rows[0];
  }

  static async softDelete(id, deletedBy = null) {
    const res = await db.query(
      'UPDATE contacts SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, deleted_by = $2 WHERE id = $1 RETURNING *',
      [id, deletedBy]
    );
    return res.rows[0];
  }
}

module.exports = Contact;
