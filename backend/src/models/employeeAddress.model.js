const db = require('../database/db');

class EmployeeAddress {
  static async create({ employee_id, address_id, address_purpose = 'home' }) {
    const res = await db.query(`INSERT INTO employee_addresses (employee_id, address_id, address_purpose) VALUES ($1,$2,$3) RETURNING *`, [employee_id, address_id, address_purpose]);
    return res.rows[0];
  }

  static async findByEmployee(employeeId) {
    const res = await db.query(`SELECT ea.*, a.* FROM employee_addresses ea JOIN addresses a ON ea.address_id = a.id WHERE ea.employee_id = $1 ORDER BY ea.created_at DESC`, [employeeId]);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(`SELECT ea.*, a.* FROM employee_addresses ea JOIN addresses a ON ea.address_id = a.id WHERE ea.id = $1`, [id]);
    return res.rows[0];
  }

  static async remove(id) {
    const res = await db.query(`DELETE FROM employee_addresses WHERE id = $1 RETURNING *`, [id]);
    return res.rows[0];
  }
}

module.exports = EmployeeAddress;
