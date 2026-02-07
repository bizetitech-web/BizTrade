const db = require('../database/db');

class EmployeeContact {
  static async create({ employee_id, contact_id, relationship = null, is_emergency_contact = false }) {
    const res = await db.query(`INSERT INTO employee_contacts (employee_id, contact_id, relationship, is_emergency_contact) VALUES ($1,$2,$3,$4) RETURNING *`, [employee_id, contact_id, relationship, is_emergency_contact]);
    return res.rows[0];
  }

  static async findByEmployee(employeeId) {
    const res = await db.query(`SELECT ec.*, c.* FROM employee_contacts ec JOIN contacts c ON ec.contact_id = c.id WHERE ec.employee_id = $1 ORDER BY ec.created_at DESC`, [employeeId]);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(`SELECT ec.*, c.* FROM employee_contacts ec JOIN contacts c ON ec.contact_id = c.id WHERE ec.id = $1`, [id]);
    return res.rows[0];
  }

  static async remove(id) {
    const res = await db.query(`DELETE FROM employee_contacts WHERE id = $1 RETURNING *`, [id]);
    return res.rows[0];
  }
}

module.exports = EmployeeContact;
