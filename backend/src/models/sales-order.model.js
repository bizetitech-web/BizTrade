const db = require('../database/db');

const ALLOWED_STATUS_TRANSITIONS = {
    draft: ['submitted', 'cancelled'],
    submitted: ['credit_check', 'approved', 'rejected', 'cancelled'],
    credit_check: ['approved', 'rejected', 'cancelled'],
    approved: ['confirmed', 'cancelled'],
    rejected: ['cancelled'],
    confirmed: ['picked', 'shipped', 'cancelled'],
    picked: ['shipped', 'cancelled'],
    shipped: ['delivered', 'cancelled'],
    delivered: ['invoiced', 'paid', 'cancelled'],
    invoiced: ['paid', 'cancelled'],
    paid: [],
    cancelled: [],
};

class SalesOrder {
    static async findAll(filters = {}) {
        const { 
            customerId, status, search, 
            page = 1, limit = 20, sortBy = 'order_date', sortOrder = 'DESC' 
        } = filters;
        
        let query = `
            SELECT 
                so.*,
                c.company_code as customer_code,
                c.legal_name as customer_name,
                cur.currency_code,
                COUNT(*) OVER() as total_count
            FROM sales_orders so
            JOIN companies c ON so.customer_id = c.id
            JOIN currencies cur ON so.currency_id = cur.id
            WHERE so.is_deleted = false
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (customerId) {
            query += ` AND so.customer_id = $${paramCount}`;
            queryParams.push(customerId);
            paramCount++;
        }
        
        if (status) {
            query += ` AND so.status = $${paramCount}`;
            queryParams.push(status);
            paramCount++;
        }
        
        if (search) {
            query += ` AND (
                so.so_number ILIKE $${paramCount} OR
                c.legal_name ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
            paramCount++;
        }
        
        query += ` ORDER BY so.${sortBy} ${sortOrder}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                so.*,
                c.company_code as customer_code,
                c.legal_name as customer_name,
                c.trading_name as customer_trading_name,
                cur.currency_code,
                a.address_line1, a.city, a.state_province, 
                a.postal_code, co.name as country_name
            FROM sales_orders so
            JOIN companies c ON so.customer_id = c.id
            JOIN currencies cur ON so.currency_id = cur.id
            LEFT JOIN addresses a ON so.shipping_address_id = a.id
            LEFT JOIN countries co ON a.country_id = co.id
            WHERE so.id = $1 AND so.is_deleted = false
        `, [id]);
        
        return result.rows[0];
    }

    static async getSummary() {
        const result = await db.query(`
            SELECT
                COUNT(*) FILTER (WHERE is_deleted = false) AS total,
                COUNT(*) FILTER (WHERE status IN ('draft','submitted') AND is_deleted = false) AS draft_submitted,
                COUNT(*) FILTER (WHERE status IN ('credit_check','approved','confirmed','picked','shipped') AND is_deleted = false) AS in_flight,
                COUNT(*) FILTER (WHERE status IN ('delivered','invoiced','paid') AND is_deleted = false) AS delivered_invoiced
            FROM sales_orders
        `);
        return result.rows[0] || { total: 0, draft_submitted: 0, in_flight: 0, delivered_invoiced: 0 };
    }

    static async getRecentActivities(limit = 6) {
        const result = await db.query(
            `
            SELECT 
                so.id,
                so.so_number,
                so.status,
                so.updated_at,
                so.created_at,
                c.legal_name AS customer_name,
                coalesce(so.updated_at, so.created_at) AS activity_time
            FROM sales_orders so
            JOIN companies c ON so.customer_id = c.id
            WHERE so.is_deleted = false
            ORDER BY coalesce(so.updated_at, so.created_at) DESC
            LIMIT $1
            `,
            [limit]
        );
        return result.rows;
    }
    
    static async create(salesOrderData) {
        const {
            soNumber, customerId, orderDate, requestedDeliveryDate,
            currencyId, priority, shippingAddressId, notes, items, createdBy
        } = salesOrderData;
        
        const result = await db.transaction(async (client) => {
            // Check customer credit if needed
            if (salesOrderData.checkCredit) {
                const creditCheck = await client.query(`
                    SELECT 
                        cd.credit_limit,
                        cd.current_balance,
                        (cd.credit_limit - cd.current_balance) as available_credit
                    FROM customer_details cd
                    WHERE cd.company_id = $1
                `, [customerId]);
                
                if (creditCheck.rows[0] && creditCheck.rows[0].available_credit < 0) {
                    throw new Error('Customer credit limit exceeded');
                }
            }
            
            // Create sales order
            const soResult = await client.query(`
                INSERT INTO sales_orders (
                    uuid, so_number, customer_id, order_date, requested_delivery_date,
                    currency_id, priority, shipping_address_id, notes, created_by
                ) VALUES (
                    uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9
                ) RETURNING *
            `, [
                soNumber, customerId, orderDate, requestedDeliveryDate,
                currencyId, priority || 'normal', shippingAddressId, notes, createdBy
            ]);
            
            const salesOrder = soResult.rows[0];
            
            // Create sales order items
            if (items && items.length > 0) {
                let subtotal = 0;
                
                for (const item of items) {
                    const lineTotal = item.quantity_ordered * item.unit_price;
                    subtotal += lineTotal;
                    
                    await client.query(`
                        INSERT INTO sales_order_items (
                            sales_order_id, product_id, quantity_ordered,
                            unit_price, line_total
                        ) VALUES ($1, $2, $3, $4, $5)
                    `, [
                        salesOrder.id,
                        item.product_id,
                        item.quantity_ordered,
                        item.unit_price,
                        lineTotal
                    ]);
                    
                    // Create stock reservation if product requires it
                    if (item.reserve_stock) {
                        await client.query(`
                            INSERT INTO stock_reservations (
                                uuid, product_id, warehouse_id, sales_order_id,
                                quantity_reserved, reserved_until
                            ) VALUES (
                                uuid_generate_v4(), $1, $2, $3, $4, 
                                CURRENT_TIMESTAMP + INTERVAL '7 days'
                            )
                        `, [
                            item.product_id,
                            item.warehouse_id || 1,
                            salesOrder.id,
                            item.quantity_ordered
                        ]);
                    }
                }
                
                // Update subtotal
                await client.query(`
                    UPDATE sales_orders 
                    SET subtotal = $1, total_amount = $1
                    WHERE id = $2
                `, [subtotal, salesOrder.id]);
                
                salesOrder.subtotal = subtotal;
                salesOrder.total_amount = subtotal;
            }
            
            return salesOrder;
        });
        
        return result;
    }
    
    static async update(id, order) {
        try {
            const result = await db.transaction(async (client) => {
                const subtotal = (order.items || []).reduce((sum, item) => {
                    const qty = Number(item.quantity_ordered) || 0;
                    const price = Number(item.unit_price) || 0;
                    return sum + qty * price;
                }, 0);

                const totalAmount = order.totalAmount !== undefined ? order.totalAmount : subtotal;

                const updateOrderQuery = `
                    UPDATE sales_orders
                    SET so_number = $1,
                        customer_id = $2,
                        order_date = $3,
                        requested_delivery_date = $4,
                        status = $5,
                        currency_id = $6,
                        priority = $7,
                        shipping_address_id = $8,
                        subtotal = $9,
                        total_amount = $10,
                        notes = $11,
                        updated_by = $12,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = $13 AND is_deleted = false
                    RETURNING *
                `;

                const orderValues = [
                    order.soNumber,
                    order.customerId,
                    order.orderDate,
                    order.requestedDeliveryDate || null,
                    order.status || 'draft',
                    order.currencyId,
                    order.priority || 'normal',
                    order.shippingAddressId || null,
                    subtotal,
                    totalAmount,
                    order.notes || '',
                    order.updatedBy,
                    id,
                ];

                const orderResult = await client.query(updateOrderQuery, orderValues);
                const updatedOrder = orderResult.rows[0];

                if (!updatedOrder) {
                    throw new Error('NOT_FOUND');
                }

                await client.query('DELETE FROM sales_order_items WHERE sales_order_id = $1', [id]);

                const insertItemQuery = `
                    INSERT INTO sales_order_items (sales_order_id, product_id, quantity_ordered, unit_price, line_total)
                    VALUES ($1, $2, $3, $4, $5)
                `;

                for (const item of order.items || []) {
                    const lineTotal = (Number(item.quantity_ordered) || 0) * (Number(item.unit_price) || 0);
                    await client.query(insertItemQuery, [
                        id,
                        item.product_id,
                        item.quantity_ordered,
                        item.unit_price,
                        lineTotal,
                    ]);
                }

                updatedOrder.subtotal = subtotal;
                updatedOrder.total_amount = totalAmount;

                return updatedOrder;
            });

            return result;
        } catch (error) {
            if (error.message === 'NOT_FOUND') {
                return null;
            }
            throw error;
        }
    }

    static isValidStatusTransition(currentStatus, nextStatus) {
        const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
        return allowed.includes(nextStatus);
    }

    static async updateStatus(id, status, userId) {
        const current = await db.query(
            'SELECT status FROM sales_orders WHERE id = $1 AND is_deleted = false',
            [id]
        );

        if (!current.rows[0]) {
            return null;
        }

        const currentStatus = current.rows[0].status;

        if (!this.isValidStatusTransition(currentStatus, status)) {
            const error = new Error('INVALID_STATUS_TRANSITION');
            error.currentStatus = currentStatus;
            error.allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
            throw error;
        }

        const queryParams = [status, id];
        let auditFragment = '';

        if (status === 'approved') {
            auditFragment = ', approved_by = $3, approved_at = CURRENT_TIMESTAMP';
            queryParams.push(userId);
        } else if (status === 'credit_check') {
            auditFragment = ', credit_checked_by = $3, credit_checked_at = CURRENT_TIMESTAMP';
            queryParams.push(userId);
        }

        const result = await db.query(
            `
                UPDATE sales_orders 
                SET status = $1,
                    updated_at = CURRENT_TIMESTAMP
                    ${auditFragment}
                WHERE id = $2 AND is_deleted = false
                RETURNING *
            `,
            queryParams
        );

        return result.rows[0];
    }
    
    static async getItems(salesOrderId) {
        const result = await db.query(`
            SELECT 
                soi.*,
                p.sku,
                p.name as product_name,
                uom.uom_code,
                uom.uom_name,
                COALESCE(sr.quantity_reserved, 0) as quantity_reserved
            FROM sales_order_items soi
            JOIN products p ON soi.product_id = p.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            LEFT JOIN stock_reservations sr ON soi.sales_order_id = sr.sales_order_id 
                AND soi.product_id = sr.product_id
                AND sr.status = 'reserved'
            WHERE soi.sales_order_id = $1
            ORDER BY soi.id
        `, [salesOrderId]);
        
        return result.rows;
    }
    
    static async updateShippedQuantity(itemId, shippedQuantity) {
        const result = await db.query(`
            UPDATE sales_order_items 
            SET shipped_quantity = $1
            WHERE id = $2
            RETURNING *
        `, [shippedQuantity, itemId]);
        
        return result.rows[0];
    }
}

module.exports = SalesOrder;