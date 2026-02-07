const db = require('../database/db');

class CompanyContact {
  static async createLink({ company_id, contact_id, department = null, notes = null }) {
    const res = await db.query(
      `INSERT INTO company_contacts (company_id, contact_id, department, notes)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (company_id, contact_id) DO UPDATE SET department = EXCLUDED.department, notes = EXCLUDED.notes
       RETURNING *`,
      [company_id, contact_id, department, notes]
    );
    return res.rows[0];
  }

  static async updateLink({ company_id, contact_id, department = null, notes = null }) {
    const res = await db.query(
      `UPDATE company_contacts SET department = $3, notes = $4
       WHERE company_id = $1 AND contact_id = $2
       RETURNING *`,
      [company_id, contact_id, department, notes]
    );
    return res.rows[0];
  }

  static async removeLink({ company_id, contact_id }) {
    const res = await db.query(
      `DELETE FROM company_contacts WHERE company_id = $1 AND contact_id = $2 RETURNING *`,
      [company_id, contact_id]
    );
    return res.rows[0];
  }
}

module.exports = CompanyContact;
