const db = require('../database/db');

class WarehouseLocation {
  static async findByWarehouse(warehouseId) {
    const res = await db.query('SELECT id, warehouse_id, code, name, meta, is_active FROM warehouse_locations WHERE warehouse_id = $1 ORDER BY code', [warehouseId]);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query('SELECT id, warehouse_id, code, name, meta, is_active FROM warehouse_locations WHERE id = $1', [id]);
    return res.rows[0];
  }

  static async create({ warehouseId, code, name, meta = null, isActive = true }) {
    const res = await db.query(
      `INSERT INTO warehouse_locations (warehouse_id, code, name, meta, is_active) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [warehouseId, code, name, meta, isActive]
    );
    return res.rows[0];
  }

  static async update(id, { code, name, meta, isActive }) {
    const res = await db.query(
      `UPDATE warehouse_locations SET code = COALESCE($2, code), name = COALESCE($3, name), meta = COALESCE($4, meta), is_active = COALESCE($5, is_active), updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [id, code, name, meta, isActive]
    );
    return res.rows[0];
  }

  static async remove(id) {
    await db.query('DELETE FROM warehouse_locations WHERE id = $1', [id]);
  }
}

module.exports = WarehouseLocation;
