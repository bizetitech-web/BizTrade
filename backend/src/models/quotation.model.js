const db = require('../database/db');

class QuotationModel {
  static async list({ page = 1, limit = 20, search, status, customerId }) {
    const offset = (page - 1) * limit;
    const params = [];
    const where = ['q.is_deleted = false'];
    let idx = 1;

    if (status) {
      where.push(`q.status = $${idx}`);
      params.push(status);
      idx += 1;
    }

    if (customerId) {
      where.push(`q.customer_id = $${idx}`);
      params.push(customerId);
      idx += 1;
    }

    if (search) {
      where.push(`(q.quotation_number ILIKE $${idx} OR q.subject ILIKE $${idx} OR c.legal_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx += 1;
    }

    params.push(limit, offset);

    const res = await db.query(
      `SELECT
         q.id,
         q.quotation_number,
         q.subject,
         q.customer_id,
         c.legal_name AS customer_name,
         q.quotation_date,
         q.valid_until,
         q.status,
         q.subtotal,
         q.tax_rate,
         q.total_amount,
         q.currency_id,
         cur.currency_code,
         q.converted_to_so,
         q.sales_order_id,
         q.created_at,
         q.updated_at,
         COUNT(*) OVER() AS total_count
       FROM quotations q
      JOIN companies c ON c.id = q.customer_id
       JOIN currencies cur ON cur.id = q.currency_id
       WHERE ${where.join(' AND ')}
       ORDER BY q.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );

    return res.rows;
  }

  static async findById(id) {
    const headerRes = await db.query(
      `SELECT
         q.id,
         q.uuid,
         q.quotation_number,
         q.subject,
         q.customer_id,
         c.legal_name AS customer_name,
         q.quotation_date,
         q.valid_until,
         q.status,
         q.subtotal,
         q.tax_rate,
         q.total_amount,
         q.currency_id,
         cur.currency_code,
         q.notes,
         q.terms_conditions,
         q.converted_to_so,
         q.sales_order_id,
         q.created_at,
         q.updated_at
       FROM quotations q
       JOIN companies c ON c.id = q.customer_id
       JOIN currencies cur ON cur.id = q.currency_id
       WHERE q.id = $1 AND q.is_deleted = false`,
      [id]
    );
    if (headerRes.rows.length === 0) return null;

    const itemsRes = await db.query(
      `SELECT
         qi.id,
         qi.product_id,
         p.sku,
         p.name AS product_name,
         qi.quantity,
         qi.unit_price,
         qi.discount_percentage,
         qi.line_total,
         qi.notes
       FROM quotation_items qi
       JOIN products p ON p.id = qi.product_id
       WHERE qi.quotation_id = $1
       ORDER BY qi.id ASC`,
      [id]
    );

    return { ...headerRes.rows[0], items: itemsRes.rows };
  }

  static async create({ quotationNumber, customerId, currencyId, quotationDate, validUntil, taxRate = 0, subject, notes, termsConditions, status = 'draft', items = [], createdBy }) {
    const parsedTax = Number.isFinite(Number(taxRate)) ? Number(taxRate) : 0;
    const lines = Array.isArray(items) ? items : [];

    const computedItems = lines.map((item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice || item.unit_price) || 0;
      const disc = Number(item.discountPercentage || item.discount_percentage) || 0;
      const lineTotal = qty * price * (1 - disc / 100);
      return {
        productId: Number(item.productId || item.product_id),
        quantity: qty,
        unitPrice: price,
        discountPercentage: disc,
        lineTotal,
        notes: item.notes || null,
      };
    }).filter(i => Number.isFinite(i.productId) && i.productId > 0 && i.quantity > 0);

    const subtotal = computedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const total = subtotal * (1 + parsedTax / 100);

    return db.transaction(async (client) => {
      const headerRes = await client.query(
        `INSERT INTO quotations (
           quotation_number, customer_id, subject, quotation_date, valid_until, status,
           subtotal, tax_rate, total_amount, currency_id, notes, terms_conditions,
           converted_to_so, created_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, $8, $9, $10, $11, $12,
           false, $13
         ) RETURNING *`,
        [
          quotationNumber,
          customerId,
          subject || null,
          quotationDate,
          validUntil,
          status || 'draft',
          subtotal,
          parsedTax,
          total,
          currencyId,
          notes || null,
          termsConditions || null,
          createdBy || null,
        ]
      );

      const quotationId = headerRes.rows[0].id;

      for (const item of computedItems) {
        await client.query(
          `INSERT INTO quotation_items (
             quotation_id, product_id, quantity, unit_price, discount_percentage, line_total, notes
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            quotationId,
            item.productId,
            item.quantity,
            item.unitPrice,
            item.discountPercentage,
            item.lineTotal,
            item.notes,
          ]
        );
      }

      return { ...headerRes.rows[0], items: computedItems };
    });
  }

  static async update(id, { quotationNumber, customerId, currencyId, quotationDate, validUntil, taxRate = 0, subject, notes, termsConditions, status = 'draft', items = [], updatedBy }) {
    const parsedTax = Number.isFinite(Number(taxRate)) ? Number(taxRate) : 0;
    const lines = Array.isArray(items) ? items : [];

    const computedItems = lines.map((item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice || item.unit_price) || 0;
      const disc = Number(item.discountPercentage || item.discount_percentage) || 0;
      const lineTotal = qty * price * (1 - disc / 100);
      return {
        productId: Number(item.productId || item.product_id),
        quantity: qty,
        unitPrice: price,
        discountPercentage: disc,
        lineTotal,
        notes: item.notes || null,
      };
    }).filter(i => Number.isFinite(i.productId) && i.productId > 0 && i.quantity > 0);

    const subtotal = computedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const total = subtotal * (1 + parsedTax / 100);

    return db.transaction(async (client) => {
      const headerRes = await client.query(
        `UPDATE quotations
           SET quotation_number = $1,
               customer_id = $2,
               subject = $3,
               quotation_date = $4,
               valid_until = $5,
               status = $6,
               subtotal = $7,
               tax_rate = $8,
               total_amount = $9,
               currency_id = $10,
               notes = $11,
               terms_conditions = $12,
               updated_at = CURRENT_TIMESTAMP,
               updated_by = $13
         WHERE id = $14 AND is_deleted = false
         RETURNING *`,
        [
          quotationNumber,
          customerId,
          subject || null,
          quotationDate,
          validUntil,
          status || 'draft',
          subtotal,
          parsedTax,
          total,
          currencyId,
          notes || null,
          termsConditions || null,
          updatedBy || null,
          id,
        ]
      );

      if (headerRes.rows.length === 0) return null;

      await client.query('DELETE FROM quotation_items WHERE quotation_id = $1', [id]);

      for (const item of computedItems) {
        await client.query(
          `INSERT INTO quotation_items (
             quotation_id, product_id, quantity, unit_price, discount_percentage, line_total, notes
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            id,
            item.productId,
            item.quantity,
            item.unitPrice,
            item.discountPercentage,
            item.lineTotal,
            item.notes,
          ]
        );
      }

      return { ...headerRes.rows[0], items: computedItems };
    });
  }

  static async updateStatus(id, status) {
    const res = await db.query(
      `UPDATE quotations SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND is_deleted = false RETURNING *`,
      [status, id]
    );
    return res.rows[0] || null;
  }
}

module.exports = QuotationModel;
