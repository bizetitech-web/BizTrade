const db = require('../database/db');

class Customs {
    static async findAll(filters = {}) {
        const { 
            declarationType, status, search, 
            page = 1, limit = 20, sortBy = 'declaration_date', sortOrder = 'DESC' 
        } = filters;
        
        let query = `
            SELECT 
                cd.*,
                s.shipment_reference,
                cur.currency_code,
                COUNT(*) OVER() as total_count
            FROM customs_declarations cd
            JOIN shipments s ON cd.shipment_id = s.id
            JOIN currencies cur ON cd.currency_id = cur.id
            WHERE cd.is_deleted = false
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (declarationType) {
            query += ` AND cd.declaration_type = $${paramCount}`;
            queryParams.push(declarationType);
            paramCount++;
        }
        
        if (status) {
            query += ` AND cd.status = $${paramCount}`;
            queryParams.push(status);
            paramCount++;
        }
        
        if (search) {
            query += ` AND (
                cd.declaration_number ILIKE $${paramCount} OR
                s.shipment_reference ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
            paramCount++;
        }
        
        query += ` ORDER BY cd.${sortBy} ${sortOrder}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                cd.*,
                s.shipment_reference,
                s.port_of_loading,
                s.port_of_discharge,
                cur.currency_code,
                u.first_name as filed_by_first_name,
                u.last_name as filed_by_last_name
            FROM customs_declarations cd
            JOIN shipments s ON cd.shipment_id = s.id
            JOIN currencies cur ON cd.currency_id = cur.id
            LEFT JOIN users u ON cd.filed_by = u.id
            WHERE cd.id = $1 AND cd.is_deleted = false
        `, [id]);
        
        return result.rows[0];
    }
    
    static async create(declarationData) {
        const {
            declarationNumber, shipmentId, declarationType,
            declarationDate, customsOffice, declaredValue,
            currencyId, dutyAmount, taxAmount, notes, createdBy
        } = declarationData;
        
        const totalPayable = (dutyAmount || 0) + (taxAmount || 0);
        
        const result = await db.query(`
            INSERT INTO customs_declarations (
                uuid, declaration_number, shipment_id, declaration_type,
                declaration_date, customs_office, declared_value,
                currency_id, duty_amount, tax_amount, total_payable,
                notes, created_by
            ) VALUES (
                uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
            ) RETURNING *
        `, [
            declarationNumber, shipmentId, declarationType,
            declarationDate, customsOffice, declaredValue,
            currencyId, dutyAmount || 0, taxAmount || 0, totalPayable,
            notes, createdBy
        ]);
        
        return result.rows[0];
    }
    
    static async updateStatus(id, status, userId) {
        let query = `
            UPDATE customs_declarations 
            SET status = $1, 
                updated_at = CURRENT_TIMESTAMP
        `;
        
        const queryParams = [status, id];
        
        if (status === 'filed') {
            query += `, filed_by = $3, filed_at = CURRENT_TIMESTAMP`;
            queryParams.push(userId);
        } else if (status === 'approved') {
            query += `, approved_by = $3, approved_at = CURRENT_TIMESTAMP`;
            queryParams.push(userId);
        } else if (status === 'paid') {
            query += `, paid_at = CURRENT_TIMESTAMP`;
        }
        
        query += ` WHERE id = $2 AND is_deleted = false RETURNING *`;
        
        const result = await db.query(query, queryParams);
        return result.rows[0];
    }
    
    static async getItems(declarationId) {
        const result = await db.query(`
            SELECT 
                cdi.*,
                p.sku,
                p.name as product_name,
                p.hscode,
                co.name as country_of_origin_name
            FROM customs_declaration_items cdi
            JOIN products p ON cdi.product_id = p.id
            LEFT JOIN countries co ON cdi.country_of_origin_id = co.id
            WHERE cdi.customs_declaration_id = $1
            ORDER BY cdi.id
        `, [declarationId]);
        
        return result.rows;
    }
    
    static async addItem(declarationId, itemData) {
        const {
            productId, quantity, unitValue, hscode,
            countryOfOriginId, dutyRate, taxRate
        } = itemData;
        
        const totalValue = quantity * unitValue;
        const dutyAmount = totalValue * (dutyRate || 0) / 100;
        const taxAmount = totalValue * (taxRate || 0) / 100;
        
        const result = await db.query(`
            INSERT INTO customs_declaration_items (
                customs_declaration_id, product_id, quantity,
                unit_value, total_value, hscode,
                country_of_origin_id, duty_rate, tax_rate
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [
            declarationId, productId, quantity, unitValue,
            totalValue, hscode, countryOfOriginId,
            dutyRate || 0, taxRate || 0
        ]);
        
        return result.rows[0];
    }
    
    static async getRequiredDocuments(shipmentId) {
        const result = await db.query(`
            SELECT 
                dt.type_code,
                dt.type_name,
                dt.category,
                dt.is_required,
                CASE 
                    WHEN d.id IS NOT NULL THEN true
                    ELSE false
                END as is_uploaded,
                d.document_number,
                d.document_date
            FROM document_types dt
            LEFT JOIN documents d ON dt.id = d.document_type_id 
                AND d.entity_type = 'shipment' 
                AND d.entity_id = $1
                AND d.is_deleted = false
            WHERE dt.category IN ('customs', 'shipping')
            ORDER BY dt.is_required DESC, dt.type_name
        `, [shipmentId]);
        
        return result.rows;
    }
}

module.exports = Customs;