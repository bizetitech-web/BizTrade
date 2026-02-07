const db = require('../database/db');

class CompanyAddress {
  static async createLink({ company_id, address_id, is_default_billing = false, is_default_shipping = false }) {
    const res = await db.query(
      `INSERT INTO company_addresses (company_id, address_id, is_default_billing, is_default_shipping)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (company_id, address_id) DO UPDATE
       SET is_default_billing = EXCLUDED.is_default_billing,
           is_default_shipping = EXCLUDED.is_default_shipping
       RETURNING *`,
      [company_id, address_id, is_default_billing, is_default_shipping]
    );
    return res.rows[0];
  }

  static async updateLink({ company_id, address_id, is_default_billing = false, is_default_shipping = false }) {
    const res = await db.query(
      `UPDATE company_addresses
       SET is_default_billing = $3, is_default_shipping = $4
       WHERE company_id = $1 AND address_id = $2
       RETURNING *`,
      [company_id, address_id, is_default_billing, is_default_shipping]
    );
    return res.rows[0];
  }

  static async removeLink({ company_id, address_id }) {
    const res = await db.query(
      `DELETE FROM company_addresses WHERE company_id = $1 AND address_id = $2 RETURNING *`,
      [company_id, address_id]
    );
    return res.rows[0];
  }
}

module.exports = CompanyAddress;
