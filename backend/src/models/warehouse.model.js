const db = require('../database/db');
const Address = require('./address.model');

class Warehouse {
  static async findAll({ page = 1, limit = 20, search, isActive, deleted, includeDeleted } = {}) {
    const offset = (page - 1) * limit;
    const where = ['w.is_deleted = false'];
    const params = [];
    let idx = 1;

    if (includeDeleted === true || includeDeleted === 'true') {
      where[0] = '1=1';
    } else if (deleted === true || deleted === 'true') {
      where[0] = 'w.is_deleted = true';
    }

    if (isActive === true || isActive === 'true') {
      where.push('w.is_active = true');
    } else if (isActive === false || isActive === 'false') {
      where.push('w.is_active = false');
    }

    if (search) {
      where.push(`(w.name ILIKE $${idx} OR w.code ILIKE $${idx} OR w.contact_person ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx} OR u.email ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx += 1;
    }

    params.push(limit, offset);

    const res = await db.query(
      `SELECT w.*, a.address_line1, a.address_line2, a.city, a.state_province, a.postal_code, a.country_id,
              u.id AS manager_user_id, u.first_name AS manager_first_name, u.last_name AS manager_last_name, u.email AS manager_email,
              COUNT(*) OVER() as total_count
       FROM warehouses w
       JOIN addresses a ON a.id = w.address_id
       LEFT JOIN users u ON u.id = w.manager_user_id
       WHERE ${where.join(' AND ')}
       ORDER BY w.name ASC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(
      `SELECT w.*, a.address_line1, a.address_line2, a.city, a.state_province, a.postal_code, a.country_id,
              u.id AS manager_user_id, u.first_name AS manager_first_name, u.last_name AS manager_last_name, u.email AS manager_email
       FROM warehouses w
       JOIN addresses a ON a.id = w.address_id
       LEFT JOIN users u ON u.id = w.manager_user_id
       WHERE w.id = $1`,
      [id]
    );
    return res.rows[0];
  }

  static async create(data) {
    const { name, code, addressId, managerUserId, isActive = true, address, meta } = data;

    let finalAddressId = addressId;
    if (!finalAddressId && address) {
      const createdAddress = await Address.create({
        address_line1: address.addressLine1,
        address_line2: address.addressLine2,
        city: address.city,
        state_province: address.stateProvince,
        postal_code: address.postalCode,
        country_id: address.countryId,
        address_type_id: address.addressTypeId,
      });
      finalAddressId = createdAddress.id;
    }

    if (!finalAddressId) {
      throw new Error('addressId is required');
    }

    const res = await db.query(
      `INSERT INTO warehouses (uuid, name, code, address_id, manager_user_id, meta, is_active)
       VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [name, code, finalAddressId, managerUserId || null, meta || null, isActive]
    );
    return res.rows[0];
  }

  static async update(id, data) {
    const fields = [];
    const values = [];
    let idx = 1;

    const push = (col, val) => {
      fields.push(`${col} = $${idx}`);
      values.push(val);
      idx += 1;
    };

    if (data.name !== undefined) push('name', data.name);
    if (data.code !== undefined) push('code', data.code);
    if (data.addressId !== undefined) push('address_id', data.addressId);
    // contact_person and contact_phone deprecated; do not write to these columns
    if (data.managerUserId !== undefined) push('manager_user_id', data.managerUserId || null);
    if (data.meta !== undefined) push('meta', data.meta || null);
    if (data.isActive !== undefined) push('is_active', data.isActive);

    if (fields.length === 0) return this.findById(id);

    values.push(id);

    const res = await db.query(
      `UPDATE warehouses SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${idx} RETURNING *`,
      values
    );
    return res.rows[0];
  }

  static async delete(id, userId) {
    await db.query(
      `UPDATE warehouses SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, deleted_by = $2 WHERE id = $1`,
      [id, userId || null]
    );
  }

  static async restore(id, userId) {
    const res = await db.query(
      `UPDATE warehouses
       SET is_deleted = false,
           deleted_at = NULL,
           deleted_by = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [id]
    );
    return res.rows[0];
  }

  static async summary() {
    const res = await db.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE is_active = true AND is_deleted = false)::int AS active,
         COUNT(*) FILTER (WHERE is_deleted = true)::int AS deleted
       FROM warehouses`
    );
    return res.rows[0] || { total: 0, active: 0, deleted: 0 };
  }
}

module.exports = Warehouse;
