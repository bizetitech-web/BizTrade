const db = require('../database/db');

class Unit {
  static async findAll() {
    // Some deployments may not have an is_deleted column; keep query simple to avoid 500s
    const res = await db.query(`SELECT * FROM units_of_measure ORDER BY uom_name ASC`);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(`SELECT * FROM units_of_measure WHERE id = $1 AND is_deleted = false`, [id]);
    return res.rows[0];
  }
}

module.exports = Unit;
