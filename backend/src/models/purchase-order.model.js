const db = require('../database/db');

class PurchaseOrder {
    static async findAll(filters = {}) {
        const { 
            supplierId, status, search, 
            page = 1, limit = 20, sortBy = 'order_date', sortOrder = 'DESC' 
        } = filters;
        
        let query = `
            SELECT 
                po.*,
                c.company_code as supplier_code,
                c.legal_name as supplier_name,
                cur.currency_code,
                COUNT(*) OVER() as total_count
            FROM purchase_orders po
            JOIN companies c ON po.supplier_id = c.id
            JOIN currencies cur ON po.currency_id = cur.id
            WHERE po.is_deleted = false
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (supplierId) {
            query += ` AND po.supplier_id = $${paramCount}`;
            queryParams.push(supplierId);
            paramCount++;
        }
        
        if (status) {
            query += ` AND po.status = $${paramCount}`;
            queryParams.push(status);
            paramCount++;
        }
        
        if (search) {
            query += ` AND (
                po.po_number ILIKE $${paramCount} OR
                c.legal_name ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
            paramCount++;
        }
        
        query += ` ORDER BY po.${sortBy} ${sortOrder}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                po.*,
                c.company_code as supplier_code,
                c.legal_name as supplier_name,
                c.trading_name as supplier_trading_name,
                cur.currency_code,
                pt.term_name as payment_term
            FROM purchase_orders po
            JOIN companies c ON po.supplier_id = c.id
            JOIN currencies cur ON po.currency_id = cur.id
            LEFT JOIN payment_terms pt ON c.payment_term_id = pt.id
            WHERE po.id = $1 AND po.is_deleted = false
        `, [id]);
        
        return result.rows[0];
    }
    
    static async create(purchaseOrderData) {
        const {
            poNumber, supplierId, orderDate, expectedDeliveryDate,
            currencyId, priority, notes, items, createdBy
        } = purchaseOrderData;
        
        const result = await db.transaction(async (client) => {
            // Create purchase order
            const poResult = await client.query(`
                INSERT INTO purchase_orders (
                    uuid, po_number, supplier_id, order_date, expected_delivery_date,
                    currency_id, priority, notes, created_by
                ) VALUES (
                    uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8
                ) RETURNING *
            `, [
                poNumber, supplierId, orderDate, expectedDeliveryDate,
                currencyId, priority || 'normal', notes, createdBy
            ]);
            
            const purchaseOrder = poResult.rows[0];
            
            // Create purchase order items
            if (items && items.length > 0) {
                let subtotal = 0;
                
                for (const item of items) {
                    const lineTotal = item.quantity_ordered * item.unit_cost;
                    subtotal += lineTotal;
                    
                    await client.query(`
                        INSERT INTO purchase_order_items (
                            purchase_order_id, product_id, quantity_ordered,
                            unit_cost, line_total
                        ) VALUES ($1, $2, $3, $4, $5)
                    `, [
                        purchaseOrder.id,
                        item.product_id,
                        item.quantity_ordered,
                        item.unit_cost,
                        lineTotal
                    ]);
                }
                
                // Update subtotal
                await client.query(`
                    UPDATE purchase_orders 
                    SET subtotal = $1, total_amount = $1
                    WHERE id = $2
                `, [subtotal, purchaseOrder.id]);
                
                purchaseOrder.subtotal = subtotal;
                purchaseOrder.total_amount = subtotal;
            }
            
            return purchaseOrder;
        });
        
        return result;
    }
    
    static async updateStatus(id, status, userId) {
        const result = await db.query(`
            UPDATE purchase_orders 
            SET status = $1::po_status_enum,
                updated_at = CURRENT_TIMESTAMP,
                approved_by = CASE WHEN $1::po_status_enum = 'approved'::po_status_enum THEN $3 ELSE approved_by END,
                approved_at = CASE WHEN $1::po_status_enum = 'approved'::po_status_enum THEN CURRENT_TIMESTAMP ELSE approved_at END
            WHERE id = $2 AND is_deleted = false
            RETURNING *
        `, [status, id, userId]);
        
        return result.rows[0];
    }

    static async update(id, purchaseOrderData, userId) {
        const {
            poNumber,
            supplierId,
            orderDate,
            expectedDeliveryDate,
            currencyId,
            priority,
            status,
            notes,
            items = [],
        } = purchaseOrderData;

        const updated = await db.transaction(async (client) => {
            const poResult = await client.query(`
                UPDATE purchase_orders
                SET po_number = $1,
                    supplier_id = $2,
                    order_date = $3,
                    expected_delivery_date = $4,
                    currency_id = $5,
                    priority = $6,
                    status = $7::po_status_enum,
                    notes = $8,
                    updated_at = CURRENT_TIMESTAMP,
                    approved_by = CASE WHEN $7::po_status_enum = 'approved'::po_status_enum THEN $10 ELSE approved_by END,
                    approved_at = CASE WHEN $7::po_status_enum = 'approved'::po_status_enum THEN CURRENT_TIMESTAMP ELSE approved_at END
                WHERE id = $9 AND is_deleted = false
                RETURNING *
            `, [
                poNumber,
                supplierId,
                orderDate,
                expectedDeliveryDate || null,
                currencyId,
                priority || 'normal',
                status || 'draft',
                notes,
                id,
                userId,
            ]);

            const purchaseOrder = poResult.rows[0];
            if (!purchaseOrder) return null;

            // Replace items
            await client.query('DELETE FROM purchase_order_items WHERE purchase_order_id = $1', [id]);

            let subtotal = 0;
            for (const item of items) {
                const lineTotal = Number(item.quantity_ordered) * Number(item.unit_cost);
                subtotal += lineTotal;

                await client.query(`
                    INSERT INTO purchase_order_items (
                        purchase_order_id, product_id, quantity_ordered, unit_cost, line_total
                    ) VALUES ($1, $2, $3, $4, $5)
                `, [
                    id,
                    item.product_id,
                    item.quantity_ordered,
                    item.unit_cost,
                    lineTotal,
                ]);
            }

            await client.query(
                'UPDATE purchase_orders SET subtotal = $1, total_amount = $1 WHERE id = $2',
                [subtotal, id]
            );

            purchaseOrder.subtotal = subtotal;
            purchaseOrder.total_amount = subtotal;
            return purchaseOrder;
        });

        if (!updated) return null;
        const fresh = await this.findById(id);
        const freshItems = await this.getItems(id);
        return { ...fresh, items: freshItems };
    }
    
    static async getItems(purchaseOrderId) {
        const result = await db.query(`
            SELECT 
                poi.*,
                p.sku,
                p.name as product_name,
                uom.uom_code,
                uom.uom_name
            FROM purchase_order_items poi
            JOIN products p ON poi.product_id = p.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            WHERE poi.purchase_order_id = $1
            ORDER BY poi.id
        `, [purchaseOrderId]);
        
        return result.rows;
    }
    
    static async updateReceivedQuantity(itemId, receivedQuantity) {
        const result = await db.query(`
            UPDATE purchase_order_items 
            SET received_quantity = $1
            WHERE id = $2
            RETURNING *
        `, [receivedQuantity, itemId]);
        
        return result.rows[0];
    }

    static async getSummary() {
        const result = await db.query(`
            SELECT
                COUNT(*) FILTER (WHERE is_deleted = false) AS total,
                COUNT(*) FILTER (WHERE status IN ('draft','submitted') AND is_deleted = false) AS draft_submitted,
                COUNT(*) FILTER (WHERE status IN ('approved','sent','confirmed') AND is_deleted = false) AS awaiting_delivery,
                COUNT(*) FILTER (WHERE status = 'completed' AND is_deleted = false) AS completed
            FROM purchase_orders
        `);
        return result.rows[0] || { total: 0, draft_submitted: 0, awaiting_delivery: 0, completed: 0 };
    }

    static async getRecentActivities(limit = 6) {
        const result = await db.query(
            `
            SELECT
                po.id,
                po.po_number,
                po.status,
                po.updated_at,
                po.created_at,
                c.legal_name AS supplier_name,
                COALESCE(po.updated_at, po.created_at) AS activity_time
            FROM purchase_orders po
            JOIN companies c ON po.supplier_id = c.id
            WHERE po.is_deleted = false
            ORDER BY COALESCE(po.updated_at, po.created_at) DESC
            LIMIT $1
            `,
            [limit]
        );
        return result.rows;
    }
}

module.exports = PurchaseOrder;