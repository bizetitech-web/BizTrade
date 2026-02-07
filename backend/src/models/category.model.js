const db = require('../database/db');

class Category {
  static async findAll({ page = 1, limit = 100, search } = {}) {
    const offset = (page - 1) * limit;
    const params = [limit, offset];
    const filters = ['c.is_deleted = false'];

    if (search) {
      filters.push('(c.name ILIKE $3 OR c.description ILIKE $3)');
      params.push(`%${search}%`);
    }

    const res = await db.query(
      `
      SELECT 
        c.*, 
        p.name AS parent_name,
        COUNT(*) OVER() as total_count
      FROM categories c
      LEFT JOIN categories p ON p.id = c.parent_id
      WHERE ${filters.join(' AND ')}
      ORDER BY c.sort_order ASC, c.name ASC
      LIMIT $1 OFFSET $2
      `,
      params
    );
    return res.rows;
  }

  static async findById(id) {
    const res = await db.query(
      `SELECT c.*, p.name AS parent_name FROM categories c LEFT JOIN categories p ON p.id = c.parent_id WHERE c.id = $1 AND c.is_deleted = false`,
      [id]
    );
    return res.rows[0];
  }

  static async findTree() {
    const res = await db.query(
      `SELECT id, name, parent_id, sort_order, is_active FROM categories WHERE is_deleted = false ORDER BY sort_order ASC, name ASC`
    );

    const byId = new Map();
    const roots = [];
    res.rows.forEach((row) => {
      byId.set(row.id, { ...row, children: [] });
    });

    byId.forEach((node) => {
      if (node.parent_id && byId.has(node.parent_id)) {
        byId.get(node.parent_id).children.push(node);
      } else {
        roots.push(node);
      }
    });

    return roots;
  }

  static async create(data) {
    const {
      name,
      description,
      parentId,
      isActive = true,
      sortOrder = 0,
      createdBy
    } = data;

    const res = await db.query(`
      INSERT INTO categories (
        uuid, name, description, parent_id, is_active, sort_order, created_at
      ) VALUES (
        uuid_generate_v4(), $1, $2, $3, $4, $5, CURRENT_TIMESTAMP
      ) RETURNING *
    `, [name, description || null, parentId || null, isActive, sortOrder]);

    return res.rows[0];
  }

  static async update(id, data) {
    const { name, description, parentId, isActive, sortOrder } = data;
    const fields = [];
    const values = [];
    let idx = 1;

    const pushField = (col, val) => {
      fields.push(`${col} = $${idx}`);
      values.push(val);
      idx += 1;
    };

    if (name !== undefined) pushField('name', name);
    if (description !== undefined) pushField('description', description);
    if (parentId !== undefined) pushField('parent_id', parentId || null);
    if (isActive !== undefined) pushField('is_active', isActive);
    if (sortOrder !== undefined) pushField('sort_order', sortOrder);

    if (fields.length === 0) return this.findById(id);

    values.push(id);

    const res = await db.query(
      `UPDATE categories SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${idx} AND is_deleted = false RETURNING *`,
      values
    );
    return res.rows[0];
  }

  static async delete(id, userId) {
    await db.query(
      `UPDATE categories SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, deleted_by = $2 WHERE id = $1`,
      [id, userId || null]
    );
  }

  static async getSummary() {
    const res = await db.query(
      `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE is_active = true AND is_deleted = false) AS active FROM categories WHERE is_deleted = false`
    );
    return res.rows[0];
  }
}

module.exports = Category;
