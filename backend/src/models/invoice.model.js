const db = require('../database/db');

class Invoice {
    static async findAll(filters = {}) {
        const { 
            invoiceType, status, customerId, supplierId, 
            page = 1, limit = 20, sortBy = 'invoice_date', sortOrder = 'DESC' 
        } = filters;
        
        let query = `
            SELECT 
                i.*,
                cur.currency_code,
                CASE 
                    WHEN i.entity_type = 'sales_order' THEN 
                        (SELECT c.company_code FROM sales_orders so 
                         JOIN companies c ON so.customer_id = c.id 
                         WHERE so.id = i.entity_id)
                    WHEN i.entity_type = 'purchase_order' THEN 
                        (SELECT c.company_code FROM purchase_orders po 
                         JOIN companies c ON po.supplier_id = c.id 
                         WHERE po.id = i.entity_id)
                    ELSE NULL
                END as entity_code,
                CASE 
                    WHEN i.entity_type = 'sales_order' THEN 
                        (SELECT c.legal_name FROM sales_orders so 
                         JOIN companies c ON so.customer_id = c.id 
                         WHERE so.id = i.entity_id)
                    WHEN i.entity_type = 'purchase_order' THEN 
                        (SELECT c.legal_name FROM purchase_orders po 
                         JOIN companies c ON po.supplier_id = c.id 
                         WHERE po.id = i.entity_id)
                    ELSE NULL
                END as entity_name,
                COUNT(*) OVER() as total_count
            FROM invoices i
            JOIN currencies cur ON i.currency_id = cur.id
            WHERE i.is_deleted = false
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (invoiceType) {
            query += ` AND i.invoice_type = $${paramCount}`;
            queryParams.push(invoiceType);
            paramCount++;
        }
        
        if (status) {
            query += ` AND i.status = $${paramCount}`;
            queryParams.push(status);
            paramCount++;
        }
        
        if (customerId && invoiceType === 'sales') {
            query += ` AND i.entity_type = 'sales_order' 
                      AND EXISTS (SELECT 1 FROM sales_orders so 
                                 WHERE so.id = i.entity_id AND so.customer_id = $${paramCount})`;
            queryParams.push(customerId);
            paramCount++;
        }
        
        if (supplierId && invoiceType === 'purchase') {
            query += ` AND i.entity_type = 'purchase_order' 
                      AND EXISTS (SELECT 1 FROM purchase_orders po 
                                 WHERE po.id = i.entity_id AND po.supplier_id = $${paramCount})`;
            queryParams.push(supplierId);
            paramCount++;
        }
        
        query += ` ORDER BY i.${sortBy} ${sortOrder}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                i.*,
                cur.currency_code,
                CASE 
                    WHEN i.entity_type = 'sales_order' THEN 
                        (SELECT so.so_number FROM sales_orders so WHERE so.id = i.entity_id)
                    WHEN i.entity_type = 'purchase_order' THEN 
                        (SELECT po.po_number FROM purchase_orders po WHERE po.id = i.entity_id)
                    ELSE NULL
                END as entity_reference,
                CASE 
                    WHEN i.entity_type = 'sales_order' THEN 
                        (SELECT c.legal_name FROM sales_orders so 
                         JOIN companies c ON so.customer_id = c.id 
                         WHERE so.id = i.entity_id)
                    WHEN i.entity_type = 'purchase_order' THEN 
                        (SELECT c.legal_name FROM purchase_orders po 
                         JOIN companies c ON po.supplier_id = c.id 
                         WHERE po.id = i.entity_id)
                    ELSE NULL
                END as entity_name
            FROM invoices i
            JOIN currencies cur ON i.currency_id = cur.id
            WHERE i.id = $1 AND i.is_deleted = false
        `, [id]);
        
        return result.rows[0];
    }
    
    static async create(invoiceData) {
        const {
            invoiceNumber, invoiceType, entityId, entityType,
            invoiceDate, dueDate, currencyId, taxRate, 
            paymentTerms, notes, items, createdBy
        } = invoiceData;
        
        const result = await db.transaction(async (client) => {
            // Calculate totals
            let subtotal = 0;
            let taxAmount = 0;
            
            if (items && items.length > 0) {
                for (const item of items) {
                    const lineTotal = item.quantity * item.unit_price;
                    subtotal += lineTotal;
                }
                
                taxAmount = subtotal * (taxRate || 0) / 100;
            }
            
            const totalAmount = subtotal + taxAmount;
            
            // Create invoice
            const invoiceResult = await client.query(`
                INSERT INTO invoices (
                    uuid, invoice_number, invoice_type, entity_id, entity_type,
                    invoice_date, due_date, currency_id, subtotal, tax_amount,
                    total_amount, payment_terms, notes, created_by
                ) VALUES (
                    uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9,
                    $10, $11, $12, $13
                ) RETURNING *
            `, [
                invoiceNumber, invoiceType, entityId, entityType,
                invoiceDate, dueDate, currencyId, subtotal, taxAmount,
                totalAmount, paymentTerms, notes, createdBy
            ]);
            
            const invoice = invoiceResult.rows[0];
            
            // Create invoice items
            if (items && items.length > 0) {
                for (const item of items) {
                    const lineTotal = item.quantity * item.unit_price;
                    const itemTaxAmount = lineTotal * (item.tax_rate || taxRate || 0) / 100;
                    
                    await client.query(`
                        INSERT INTO invoice_items (
                            invoice_id, product_id, description,
                            quantity, unit_price, tax_rate, line_total
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                    `, [
                        invoice.id,
                        item.product_id,
                        item.description,
                        item.quantity,
                        item.unit_price,
                        item.tax_rate || taxRate || 0,
                        lineTotal
                    ]);
                }
            }
            
            return invoice;
        });
        
        return result;
    }
    
    static async updateStatus(id, status) {
        const result = await db.query(`
            UPDATE invoices 
            SET status = $1, 
                updated_at = CURRENT_TIMESTAMP,
                ${status === 'paid' ? 'paid_at = CURRENT_TIMESTAMP,' : ''}
                ${status === 'sent' ? 'sent_at = CURRENT_TIMESTAMP,' : ''}
                ${status === 'issued' ? 'issued_at = CURRENT_TIMESTAMP,' : ''}
            WHERE id = $2 AND is_deleted = false
            RETURNING *
        `, [status, id]);
        
        return result.rows[0];
    }
    
    static async getItems(invoiceId) {
        const result = await db.query(`
            SELECT 
                ii.*,
                p.sku,
                p.name as product_name,
                uom.uom_code,
                uom.uom_name
            FROM invoice_items ii
            LEFT JOIN products p ON ii.product_id = p.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            WHERE ii.invoice_id = $1
            ORDER BY ii.id
        `, [invoiceId]);
        
        return result.rows;
    }
    
    static async getPayments(invoiceId) {
        const result = await db.query(`
            SELECT 
                p.*,
                cur.currency_code,
                u.first_name as paid_by_first_name,
                u.last_name as paid_by_last_name
            FROM payments p
            JOIN currencies cur ON p.currency_id = cur.id
            LEFT JOIN users u ON p.paid_by = u.id
            WHERE p.invoice_id = $1 AND p.is_deleted = false
            ORDER BY p.payment_date DESC
        `, [invoiceId]);
        
        return result.rows;
    }
    
    static async addPayment(invoiceId, paymentData) {
        const {
            paymentNumber, paymentDate, paymentMethod, amount,
            currencyId, exchangeRate, referenceNumber, notes, createdBy
        } = paymentData;
        
        const result = await db.transaction(async (client) => {
            // Create payment
            const paymentResult = await client.query(`
                INSERT INTO payments (
                    uuid, payment_number, invoice_id, payment_date,
                    payment_method, amount, currency_id, exchange_rate,
                    reference_number, notes, created_by, paid_by, paid_at
                ) VALUES (
                    uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9,
                    $10, $11, CURRENT_TIMESTAMP
                ) RETURNING *
            `, [
                paymentNumber, invoiceId, paymentDate, paymentMethod,
                amount, currencyId, exchangeRate || 1,
                referenceNumber, notes, createdBy, createdBy
            ]);
            
            const payment = paymentResult.rows[0];
            
            // Update invoice status based on payments
            const invoiceResult = await client.query(`
                SELECT 
                    i.total_amount,
                    COALESCE(SUM(p.amount * p.exchange_rate), 0) as total_paid
                FROM invoices i
                LEFT JOIN payments p ON i.id = p.invoice_id AND p.is_deleted = false
                WHERE i.id = $1
                GROUP BY i.id, i.total_amount
            `, [invoiceId]);
            
            if (invoiceResult.rows[0]) {
                const { total_amount, total_paid } = invoiceResult.rows[0];
                const newTotalPaid = total_paid + (amount * (exchangeRate || 1));
                
                let newStatus = 'partially_paid';
                if (newTotalPaid >= total_amount) {
                    newStatus = 'paid';
                } else if (newTotalPaid > 0) {
                    newStatus = 'partially_paid';
                }
                
                await client.query(`
                    UPDATE invoices 
                    SET status = $1, updated_at = CURRENT_TIMESTAMP
                    WHERE id = $2
                `, [newStatus, invoiceId]);
            }
            
            return payment;
        });
        
        return result;
    }
    
    static async getOutstandingAmount(invoiceId) {
        const result = await db.query(`
            SELECT 
                i.total_amount,
                COALESCE(SUM(p.amount * p.exchange_rate), 0) as total_paid,
                (i.total_amount - COALESCE(SUM(p.amount * p.exchange_rate), 0)) as outstanding_amount
            FROM invoices i
            LEFT JOIN payments p ON i.id = p.invoice_id AND p.is_deleted = false
            WHERE i.id = $1 AND i.is_deleted = false
            GROUP BY i.id, i.total_amount
        `, [invoiceId]);
        
        return result.rows[0];
    }
}

module.exports = Invoice;