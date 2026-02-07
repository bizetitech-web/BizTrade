const db = require('../database/db');

class CarrierDetails {
  static normalizeServices(input) {
    if (!input) return null;
    if (Array.isArray(input)) return input.map((s) => (s || '').toString().trim()).filter(Boolean);
    if (typeof input === 'string') {
      const parts = input.split(',').map((s) => s.trim()).filter(Boolean);
      return parts.length ? parts : null;
    }
    return null;
  }

  static async create(data) {
    const cols = [
      'company_id',
      'carrier_type',
      'services_offered',
      'iata_code',
      'fmc_license',
      'performance_rating',
      'reliability_rating',
      'emergency_contact',
      'emergency_phone',
    ];

    const provided = [];
    const params = [];

    cols.forEach((k) => {
      if (!Object.prototype.hasOwnProperty.call(data, k)) return;
      let val = data[k];
      if (k === 'services_offered') {
        val = this.normalizeServices(val);
      }
      if (typeof val === 'string' && val.trim() === '') val = null;
      provided.push(k);
      params.push(val);
    });

    if (!provided.length) throw new Error('No fields provided');

    const placeholders = provided.map((_, i) => `$${i + 1}`).join(', ');
    const insertCols = provided.join(', ');
    const res = await db.query(
      `INSERT INTO carrier_details (${insertCols}) VALUES (${placeholders}) RETURNING *`,
      params,
    );
    return res.rows[0];
  }

  static async findAll({ limit = 50, offset = 0, search = null, carrierType = null } = {}) {
    const conditions = [];
    const params = [];
    let idx = 1;

    if (carrierType) {
      conditions.push(`cd.carrier_type = $${idx}`);
      params.push(carrierType);
      idx++;
    }
    if (search) {
      conditions.push(`(c.legal_name ILIKE $${idx} OR c.trading_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    let sql = `SELECT cd.*, c.legal_name AS company_name, c.trading_name, c.company_type
               FROM carrier_details cd
               JOIN companies c ON cd.company_id = c.id`;
    if (conditions.length) sql += ` WHERE ${conditions.join(' AND ')}`;
    sql += ` ORDER BY cd.id DESC LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(limit);
    params.push(offset);

    const res = await db.query(sql, params);
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(
      `SELECT cd.*, c.legal_name AS company_name, c.trading_name, c.company_type
       FROM carrier_details cd
       JOIN companies c ON cd.company_id = c.id
       WHERE cd.id = $1`,
      [id],
    );
    return res.rows[0];
  }

  static async update(id, fields = {}) {
    const cols = [];
    const vals = [];
    let idx = 1;

    for (const [k, vRaw] of Object.entries(fields)) {
      let v = vRaw;
      if (k === 'services_offered') {
        v = this.normalizeServices(vRaw);
      }
      if (typeof v === 'string' && v.trim() === '') v = null;
      cols.push(`${k} = $${idx}`);
      vals.push(v);
      idx++;
    }

    if (!cols.length) return this.findById(id);

    vals.push(id);
    const res = await db.query(`UPDATE carrier_details SET ${cols.join(', ')} WHERE id = $${idx} RETURNING id`, vals);
    if (!res.rows[0]) return null;
    return this.findById(id);
  }

  static async delete(id) {
    const res = await db.query('DELETE FROM carrier_details WHERE id = $1 RETURNING id', [id]);
    return res.rows[0];
  }

  static async getSummary() {
    const res = await db.query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE carrier_type = 'airline') AS airlines,
        COUNT(*) FILTER (WHERE carrier_type = 'shipping_line') AS shipping_lines,
        COUNT(*) FILTER (WHERE carrier_type = 'trucking') AS trucking,
        COUNT(*) FILTER (WHERE carrier_type = 'courier') AS couriers,
        COUNT(*) FILTER (WHERE carrier_type = 'freight_forwarder') AS forwarders,
        COUNT(*) FILTER (WHERE carrier_type = 'broker') AS brokers
      FROM carrier_details
    `);
    return res.rows[0];
  }
}

module.exports = CarrierDetails;
