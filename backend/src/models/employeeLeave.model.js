const db = require('../database/db');

class EmployeeLeave {
  static async create({ employee_id, leave_type, start_date, end_date, total_days, reason }) {
    const res = await db.query(`INSERT INTO employee_leave (employee_id, leave_type, start_date, end_date, total_days, reason) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [employee_id, leave_type, start_date, end_date, total_days, reason]);
    return res.rows[0];
  }

  static async findByEmployee(employeeId) {
    const res = await db.query(`SELECT * FROM employee_leave WHERE employee_id = $1 ORDER BY start_date DESC`, [employeeId]);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(`SELECT * FROM employee_leave WHERE id = $1`, [id]);
    return res.rows[0];
  }

  static async updateStatus(id, status, approvedBy = null) {
    const approvedAt = status === 'approved' ? 'CURRENT_TIMESTAMP' : 'NULL';
    const res = await db.query(`UPDATE employee_leave SET status = $1, approved_by = $2, approved_at = ${approvedAt}, updated_at = CURRENT_TIMESTAMP WHERE id = $3 RETURNING *`, [status, approvedBy, id]);
    return res.rows[0];
  }

  static async remove(id) {
    const res = await db.query(`DELETE FROM employee_leave WHERE id = $1 RETURNING *`, [id]);
    return res.rows[0];
  }
}

module.exports = EmployeeLeave;
