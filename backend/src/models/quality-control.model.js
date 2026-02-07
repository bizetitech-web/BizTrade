const db = require('../database/db');

class QualityControl {
    static async findAll(filters = {}) {
        const { 
            checkType, entityType, overallStatus, 
            page = 1, limit = 20, sortBy = 'check_date', sortOrder = 'DESC' 
        } = filters;
        
        let query = `
            SELECT 
                qc.*,
                CASE 
                    WHEN qc.entity_type = 'sales_order' THEN 
                        (SELECT so.so_number FROM sales_orders so WHERE so.id = qc.entity_id)
                    WHEN qc.entity_type = 'purchase_order' THEN 
                        (SELECT po.po_number FROM purchase_orders po WHERE po.id = qc.entity_id)
                    ELSE NULL
                END as entity_reference,
                u.first_name as checked_by_first_name,
                u.last_name as checked_by_last_name,
                COUNT(*) OVER() as total_count
            FROM quality_checks qc
            LEFT JOIN users u ON qc.checked_by = u.id
            WHERE qc.is_deleted = false
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (checkType) {
            query += ` AND qc.check_type = $${paramCount}`;
            queryParams.push(checkType);
            paramCount++;
        }
        
        if (entityType) {
            query += ` AND qc.entity_type = $${paramCount}`;
            queryParams.push(entityType);
            paramCount++;
        }
        
        if (overallStatus) {
            query += ` AND qc.overall_status = $${paramCount}`;
            queryParams.push(overallStatus);
            paramCount++;
        }
        
        query += ` ORDER BY qc.${sortBy} ${sortOrder}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                qc.*,
                CASE 
                    WHEN qc.entity_type = 'sales_order' THEN 
                        (SELECT so.so_number FROM sales_orders so WHERE so.id = qc.entity_id)
                    WHEN qc.entity_type = 'purchase_order' THEN 
                        (SELECT po.po_number FROM purchase_orders po WHERE po.id = qc.entity_id)
                    ELSE NULL
                END as entity_reference,
                u.first_name as checked_by_first_name,
                u.last_name as checked_by_last_name
            FROM quality_checks qc
            LEFT JOIN users u ON qc.checked_by = u.id
            WHERE qc.id = $1 AND qc.is_deleted = false
        `, [id]);
        
        return result.rows[0];
    }
    
    static async create(qualityCheckData) {
        const {
            checkType, entityType, entityId, checkDate,
            checkedBy, overallStatus, defectsFound,
            correctiveActions, recommendations, createdBy
        } = qualityCheckData;
        
        const result = await db.query(`
            INSERT INTO quality_checks (
                uuid, check_type, entity_type, entity_id, check_date,
                checked_by, overall_status, defects_found,
                corrective_actions, recommendations, created_by
            ) VALUES (
                uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
            ) RETURNING *
        `, [
            checkType, entityType, entityId, checkDate,
            checkedBy, overallStatus || 'passed', defectsFound,
            correctiveActions, recommendations, createdBy
        ]);
        
        return result.rows[0];
    }
    
    static async getItems(qualityCheckId) {
        const result = await db.query(`
            SELECT 
                qci.*,
                p.sku,
                p.name as product_name,
                uom.uom_code,
                uom.uom_name
            FROM quality_check_items qci
            JOIN products p ON qci.product_id = p.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            WHERE qci.quality_check_id = $1
            ORDER BY qci.id
        `, [qualityCheckId]);
        
        return result.rows;
    }
    
    static async addItem(qualityCheckId, itemData) {
        const {
            productId, batchNumber, quantityChecked,
            quantityPassed, quantityRejected, rejectionReason, status
        } = itemData;
        
        // Validate quantities
        const totalChecked = quantityPassed + quantityRejected;
        if (Math.abs(totalChecked - quantityChecked) > 0.001) {
            throw new Error('Quantity passed + quantity rejected must equal quantity checked');
        }
        
        const result = await db.query(`
            INSERT INTO quality_check_items (
                quality_check_id, product_id, batch_number,
                quantity_checked, quantity_passed, quantity_rejected,
                rejection_reason, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
        `, [
            qualityCheckId, productId, batchNumber,
            quantityChecked, quantityPassed, quantityRejected,
            rejectionReason, status || 'passed'
        ]);
        
        return result.rows[0];
    }
    
    static async getSupplierQualityStats(supplierId) {
        const result = await db.query(`
            SELECT 
                COUNT(*) as total_checks,
                COUNT(CASE WHEN overall_status = 'passed' THEN 1 END) as passed_checks,
                COUNT(CASE WHEN overall_status = 'failed' THEN 1 END) as failed_checks,
                COUNT(CASE WHEN overall_status = 'conditional' THEN 1 END) as conditional_checks,
                ROUND(
                    COUNT(CASE WHEN overall_status = 'passed' THEN 1 END) * 100.0 / 
                    NULLIF(COUNT(*), 0), 2
                ) as pass_rate
            FROM quality_checks qc
            JOIN purchase_orders po ON qc.entity_id = po.id 
                AND qc.entity_type = 'purchase_order'
            WHERE po.supplier_id = $1
                AND qc.is_deleted = false
                AND qc.check_type = 'pre_shipment'
        `, [supplierId]);
        
        return result.rows[0];
    }
    
    static async getProductQualityStats(productId) {
        const result = await db.query(`
            SELECT 
                COUNT(*) as total_checks,
                SUM(qci.quantity_checked) as total_quantity_checked,
                SUM(qci.quantity_passed) as total_quantity_passed,
                SUM(qci.quantity_rejected) as total_quantity_rejected,
                ROUND(
                    SUM(qci.quantity_passed) * 100.0 / 
                    NULLIF(SUM(qci.quantity_checked), 0), 2
                ) as pass_rate
            FROM quality_check_items qci
            JOIN quality_checks qc ON qci.quality_check_id = qc.id
            WHERE qci.product_id = $1
                AND qc.is_deleted = false
            GROUP BY qci.product_id
        `, [productId]);
        
        return result.rows[0];
    }
}

module.exports = QualityControl;