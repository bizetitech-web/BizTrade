const db = require('../database/db');

const DEFAULT_ADDRESS_TYPE_ID = 1;
const DEFAULT_COUNTRY_ID = 1;

class Address {
  static async create({
    address_type_id = DEFAULT_ADDRESS_TYPE_ID,
    address_line1,
    address_line2 = null,
    city,
    state_province = null,
    postal_code = null,
    country_id = DEFAULT_COUNTRY_ID,
    is_primary = false,
  }) {
    const res = await db.query(
      `INSERT INTO addresses (
        address_type_id, address_line1, address_line2, city, state_province, postal_code, country_id, is_primary
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *`,
      [address_type_id, address_line1, address_line2, city, state_province, postal_code, country_id, is_primary]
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
      `UPDATE addresses SET ${setters.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`,
      values
    );
    return res.rows[0];
  }

  static async findById(id) {
    const res = await db.query('SELECT * FROM addresses WHERE id = $1', [id]);
    return res.rows[0];
  }

  static async softDelete(id, deletedBy = null) {
    const res = await db.query(
      'UPDATE addresses SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, deleted_by = $2 WHERE id = $1 RETURNING *',
      [id, deletedBy]
    );
    return res.rows[0];
  }
}

module.exports = Address;
