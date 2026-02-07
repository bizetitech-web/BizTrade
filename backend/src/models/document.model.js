const db = require('../database/db');
const fs = require('fs').promises;
const path = require('path');

class Document {
    static async findAll(filters = {}) {
        const { 
            documentTypeId, entityType, entityId, status, 
            page = 1, limit = 20, sortBy = 'document_date', sortOrder = 'DESC' 
        } = filters;
        
        let query = `
            SELECT 
                d.*,
                dt.type_code,
                dt.type_name,
                dt.category,
                u.first_name as created_by_first_name,
                u.last_name as created_by_last_name,
                COUNT(*) OVER() as total_count
            FROM documents d
            JOIN document_types dt ON d.document_type_id = dt.id
            LEFT JOIN users u ON d.created_by = u.id
            WHERE d.is_deleted = false
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (documentTypeId) {
            query += ` AND d.document_type_id = $${paramCount}`;
            queryParams.push(documentTypeId);
            paramCount++;
        }
        
        if (entityType) {
            query += ` AND d.entity_type = $${paramCount}`;
            queryParams.push(entityType);
            paramCount++;
        }
        
        if (entityId) {
            query += ` AND d.entity_id = $${paramCount}`;
            queryParams.push(entityId);
            paramCount++;
        }
        
        if (status) {
            query += ` AND d.status = $${paramCount}`;
            queryParams.push(status);
            paramCount++;
        }
        
        query += ` ORDER BY d.${sortBy} ${sortOrder}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                d.*,
                dt.type_code,
                dt.type_name,
                dt.category,
                u.first_name as created_by_first_name,
                u.last_name as created_by_last_name,
                u2.first_name as issued_by_first_name,
                u2.last_name as issued_by_last_name,
                u3.first_name as approved_by_first_name,
                u3.last_name as approved_by_last_name
            FROM documents d
            JOIN document_types dt ON d.document_type_id = dt.id
            LEFT JOIN users u ON d.created_by = u.id
            LEFT JOIN users u2 ON d.issued_by = u2.id
            LEFT JOIN users u3 ON d.approved_by = u3.id
            WHERE d.id = $1 AND d.is_deleted = false
        `, [id]);
        
        return result.rows[0];
    }
    
    static async create(documentData, file) {
        const {
            documentTypeId, documentNumber, documentDate,
            entityType, entityId, description,
            createdBy
        } = documentData;
        
        // Create uploads directory if it doesn't exist
        const uploadDir = process.env.UPLOAD_DIR || './uploads/documents';
        await fs.mkdir(uploadDir, { recursive: true });
        
        // Generate unique filename
        const fileExt = path.extname(file.originalname);
        const fileName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${fileExt}`;
        const filePath = path.join(uploadDir, fileName);
        
        // Save file
        await fs.writeFile(filePath, file.buffer);
        
        const result = await db.query(`
            INSERT INTO documents (
                uuid, document_type_id, document_number, document_date,
                entity_type, entity_id, file_name, file_path, file_size,
                mime_type, description, created_by
            ) VALUES (
                uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11
            ) RETURNING *
        `, [
            documentTypeId, documentNumber, documentDate,
            entityType, entityId, file.originalname,
            filePath, file.size, file.mimetype,
            description, createdBy
        ]);
        
        return result.rows[0];
    }
    
    static async updateStatus(id, status, userId) {
        let query = `
            UPDATE documents 
            SET status = $1, 
                updated_at = CURRENT_TIMESTAMP
        `;
        
        const queryParams = [status, id];
        
        if (status === 'issued') {
            query += `, issued_by = $3, issued_at = CURRENT_TIMESTAMP`;
            queryParams.push(userId);
        } else if (status === 'approved') {
            query += `, approved_by = $3, approved_at = CURRENT_TIMESTAMP`;
            queryParams.push(userId);
        }
        
        query += ` WHERE id = $2 AND is_deleted = false RETURNING *`;
        
        const result = await db.query(query, queryParams);
        return result.rows[0];
    }
    
    static async delete(id, userId) {
        // Mark as deleted (soft delete)
        const result = await db.query(`
            UPDATE documents 
            SET is_deleted = true, 
                deleted_at = CURRENT_TIMESTAMP,
                deleted_by = $2
            WHERE id = $1
            RETURNING *
        `, [id, userId]);
        
        return result.rows[0];
    }
    
    static async getDocumentTypes(category = null) {
        let query = `
            SELECT * FROM document_types 
            WHERE is_active = true AND is_deleted = false
        `;
        
        const queryParams = [];
        if (category) {
            query += ` AND category = $1`;
            queryParams.push(category);
        }
        
        query += ` ORDER BY type_name`;
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async getRequiredDocuments(entityType, entityId) {
        const result = await db.query(`
            SELECT 
                dt.*,
                CASE 
                    WHEN d.id IS NOT NULL THEN true
                    ELSE false
                END as is_uploaded,
                d.document_number,
                d.document_date,
                d.status as document_status
            FROM document_types dt
            LEFT JOIN documents d ON dt.id = d.document_type_id 
                AND d.entity_type = $1 
                AND d.entity_id = $2
                AND d.is_deleted = false
            WHERE dt.is_active = true 
                AND dt.is_deleted = false
                AND dt.is_required = true
            ORDER BY dt.type_name
        `, [entityType, entityId]);
        
        return result.rows;
    }
    
    static async getFileStream(id) {
        const result = await db.query(`
            SELECT file_path, mime_type, file_name
            FROM documents 
            WHERE id = $1 AND is_deleted = false
        `, [id]);
        
        if (result.rows.length === 0) {
            return null;
        }
        
        const document = result.rows[0];
        
        try {
            const stats = await fs.stat(document.file_path);
            const fileStream = fs.createReadStream(document.file_path);
            
            return {
                stream: fileStream,
                mimeType: document.mime_type,
                fileName: document.file_name,
                fileSize: stats.size
            };
        } catch (error) {
            console.error('Error reading file:', error);
            return null;
        }
    }
}

module.exports = Document;