const db = require('../database/db');

class SupplierDetails {
  static normalizeIncoterms(input) {
    if (!input) return null;
    if (Array.isArray(input)) return input.filter(Boolean);
    if (typeof input === 'string') {
      const parts = input.split(',').map((s) => s.trim()).filter(Boolean);
      return parts.length ? parts : null;
    }
    return null;
  }

  static async create(data) {
    const cols = [
      'company_id', 'supplier_type', 'quality_rating', 'reliability_rating',
      'on_time_delivery_rate', 'accepted_incoterms', 'minimum_order_value',
      'lead_time_days', 'preferred_transport_mode'
    ];
    const provided = [];
    const params = [];

    cols.forEach((k) => {
      if (!Object.prototype.hasOwnProperty.call(data, k)) return;
      let val = data[k];
      if (k === 'accepted_incoterms') {
        const normalized = this.normalizeIncoterms(val);
        val = normalized ? JSON.stringify(normalized) : null;
      }
      if (typeof val === 'string' && val.trim() === '') val = null;
      provided.push(k);
      params.push(val);
    });

    if (!provided.length) throw new Error('No fields provided');

    const placeholders = provided.map((_, i) => `$${i + 1}`).join(', ');
    const insertCols = provided.join(', ');
    const res = await db.query(`INSERT INTO supplier_details (${insertCols}) VALUES (${placeholders}) RETURNING *`, params);
    return res.rows[0];
  }

  static async findAll({ limit = 50, offset = 0, search = null, supplierType = null } = {}) {
    const conditions = [];
    const params = [];
    let idx = 1;

    if (supplierType) {
      conditions.push(`sd.supplier_type = $${idx}`);
      params.push(supplierType);
      idx++;
    }
    if (search) {
      conditions.push(`(c.legal_name ILIKE $${idx} OR c.trading_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    let sql = `SELECT sd.*, c.legal_name AS company_name, c.trading_name, c.company_type FROM supplier_details sd JOIN companies c ON sd.company_id = c.id`;
    if (conditions.length) sql += ` WHERE ${conditions.join(' AND ')}`;
    sql += ` ORDER BY sd.id DESC LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(limit);
    params.push(offset);

    const res = await db.query(sql, params);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(`
      SELECT sd.*, c.legal_name AS company_name, c.trading_name, c.company_type
      FROM supplier_details sd
      JOIN companies c ON sd.company_id = c.id
      WHERE sd.id = $1
    `, [id]);
    return res.rows[0];
  }

  static async update(id, fields = {}) {
    const cols = [];
    const vals = [];
    let idx = 1;

    for (const [k, vRaw] of Object.entries(fields)) {
      let v = vRaw;
      if (k === 'accepted_incoterms') {
        const normalized = this.normalizeIncoterms(vRaw);
        v = normalized ? JSON.stringify(normalized) : null;
      }
      if (typeof v === 'string' && v.trim() === '') v = null;
      cols.push(`${k} = $${idx}`);
      vals.push(v);
      idx++;
    }

    if (!cols.length) return this.findById(id);

    vals.push(id);
    const res = await db.query(`UPDATE supplier_details SET ${cols.join(', ')} WHERE id = $${idx} RETURNING id`, vals);
    if (!res.rows[0]) return null;
    return this.findById(id);
  }

  static async delete(id) {
    const res = await db.query('DELETE FROM supplier_details WHERE id = $1 RETURNING id', [id]);
    return res.rows[0];
  }

  static async getSummary() {
    const res = await db.query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE supplier_type = 'manufacturer') AS manufacturers,
        COUNT(*) FILTER (WHERE supplier_type = 'distributor') AS distributors,
        COUNT(*) FILTER (WHERE supplier_type = 'wholesaler') AS wholesalers,
        COUNT(*) FILTER (WHERE supplier_type = 'broker') AS brokers,
        COUNT(*) FILTER (WHERE supplier_type = 'agent') AS agents
      FROM supplier_details
    `);
    return res.rows[0];
  }
}

module.exports = SupplierDetails;