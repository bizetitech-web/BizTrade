const db = require('../database/db');

class InventoryLot {
  static async _hasMetaColumn() {
    const res = await db.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'inventory_lots' AND column_name = 'meta'");
    return res.rows.length > 0;
  }

  static async findByProduct(productId, warehouseId) {
    const hasMeta = await this._hasMetaColumn();
    const select = hasMeta
      ? 'id, product_id, warehouse_id, lot_number, expires_at, manufactured_at, meta, created_at'
      : 'id, product_id, warehouse_id, lot_number, expires_at, manufactured_at, created_at';
    const res = await db.query(`SELECT ${select} FROM inventory_lots WHERE product_id = $1 AND warehouse_id = $2 ORDER BY expires_at NULLS LAST, created_at`, [productId, warehouseId]);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query('SELECT * FROM inventory_lots WHERE id = $1', [id]);
    return res.rows[0];
  }

  static async create({ productId, warehouseId, lotNumber, expiresAt = null, manufacturedAt = null, meta = null }) {
    const hasMeta = await this._hasMetaColumn();
    if (hasMeta) {
      const res = await db.query(
        `INSERT INTO inventory_lots (product_id, warehouse_id, lot_number, expires_at, manufactured_at, meta) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [productId, warehouseId, lotNumber, expiresAt, manufacturedAt, meta]
      );
      return res.rows[0];
    }
    const res = await db.query(
      `INSERT INTO inventory_lots (product_id, warehouse_id, lot_number, expires_at, manufactured_at) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [productId, warehouseId, lotNumber, expiresAt, manufacturedAt]
    );
    return res.rows[0];
  }

  static async update(id, { lotNumber, expiresAt, manufacturedAt, meta }) {
    const hasMeta = await this._hasMetaColumn();
    if (hasMeta) {
      const res = await db.query(
        `UPDATE inventory_lots SET lot_number = COALESCE($2, lot_number), expires_at = COALESCE($3, expires_at), manufactured_at = COALESCE($4, manufactured_at), meta = COALESCE($5, meta), updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [id, lotNumber, expiresAt, manufacturedAt, meta]
      );
      return res.rows[0];
    }
    const res = await db.query(
      `UPDATE inventory_lots SET lot_number = COALESCE($2, lot_number), expires_at = COALESCE($3, expires_at), manufactured_at = COALESCE($4, manufactured_at), updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [id, lotNumber, expiresAt, manufacturedAt]
    );
    return res.rows[0];
  }

  static async remove(id) {
    await db.query('DELETE FROM inventory_lots WHERE id = $1', [id]);
  }
}

module.exports = InventoryLot;
