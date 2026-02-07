const db = require('../database/db');

class Product {
    static async findAll(filters = {}) {
        const { 
            categoryId, includeDescendants, search, hasCategory, hasHscode,
            isActive, deleted, includeDeleted,
                page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC',
            minPrice, maxPrice
            } = filters;

        const sortWhitelist = {
            created_at: 'p.created_at',
            updated_at: 'p.updated_at',
            unit_price: 'p.unit_price',
            name: 'p.name',
            sku: 'p.sku'
        };
        const sortField = sortWhitelist[sortBy] || 'p.created_at';
        const sortDir = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
        
        let query = `
            SELECT 
                p.*,
                c.name as category_name,
                uom.uom_name as primary_uom_name,
                co.name as country_of_origin_name,
                COUNT(*) OVER() as total_count
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            LEFT JOIN countries co ON p.country_of_origin_id = co.id
            WHERE 1=1
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (includeDeleted === true || includeDeleted === 'true') {
            // no where clause for deleted
        } else if (deleted === true || deleted === 'true') {
            query += ` AND p.is_deleted = true`;
        } else {
            query += ` AND p.is_deleted = false`;
        }

        if (isActive === true || isActive === 'true') {
            query += ` AND p.is_active = true`;
        } else if (isActive === false || isActive === 'false') {
            query += ` AND p.is_active = false`;
        }

        if (categoryId) {
            if (includeDescendants === true || includeDescendants === 'true') {
                const treeRes = await db.query(
                    `WITH RECURSIVE cat_tree AS (
                        SELECT id, parent_id FROM categories WHERE id = $1 AND is_deleted = false
                        UNION ALL
                        SELECT c.id, c.parent_id FROM categories c
                        INNER JOIN cat_tree ct ON c.parent_id = ct.id
                        WHERE c.is_deleted = false
                    ) SELECT id FROM cat_tree`,
                    [categoryId]
                );
                const ids = treeRes.rows.map((r) => r.id);
                if (ids.length > 0) {
                    query += ` AND p.category_id = ANY($${paramCount}::bigint[])`;
                    queryParams.push(ids);
                    paramCount++;
                }
            } else {
                query += ` AND p.category_id = $${paramCount}`;
                queryParams.push(categoryId);
                paramCount++;
            }
        }
        
        if (search) {
            query += ` AND (
                p.sku ILIKE $${paramCount} OR
                p.name ILIKE $${paramCount} OR
                p.description ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
            paramCount++;
        }

        if (minPrice !== undefined) {
            query += ` AND p.unit_price >= $${paramCount}`;
            queryParams.push(minPrice);
            paramCount++;
        }

        if (maxPrice !== undefined) {
            query += ` AND p.unit_price <= $${paramCount}`;
            queryParams.push(maxPrice);
            paramCount++;
        }

        if (hasCategory === true || hasCategory === 'true') {
            query += ` AND p.category_id IS NOT NULL`;
        }

        if (hasHscode === true || hasHscode === 'true') {
            query += ` AND p.hscode IS NOT NULL AND p.hscode <> ''`;
        }
        
        query += ` ORDER BY ${sortField} ${sortDir}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }

    // Return all matching products without pagination (for exports)
    static async findAllExport(filters = {}) {
        const { 
            categoryId, includeDescendants, search, hasCategory, hasHscode,
            isActive, deleted, includeDeleted, sortBy = 'created_at', sortOrder = 'DESC',
            minPrice, maxPrice
        } = filters;

        const sortWhitelist = {
            created_at: 'p.created_at',
            updated_at: 'p.updated_at',
            unit_price: 'p.unit_price',
            name: 'p.name',
            sku: 'p.sku'
        };
        const sortField = sortWhitelist[sortBy] || 'p.created_at';
        const sortDir = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        let query = `
            SELECT 
                p.*,
                c.name as category_name,
                uom.uom_name as primary_uom_name,
                co.name as country_of_origin_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            LEFT JOIN countries co ON p.country_of_origin_id = co.id
            WHERE 1=1
        `;

        const queryParams = [];
        let paramCount = 1;

        if (includeDeleted === true || includeDeleted === 'true') {
            // no where clause for deleted
        } else if (deleted === true || deleted === 'true') {
            query += ` AND p.is_deleted = true`;
        } else {
            query += ` AND p.is_deleted = false`;
        }

        if (isActive === true || isActive === 'true') {
            query += ` AND p.is_active = true`;
        } else if (isActive === false || isActive === 'false') {
            query += ` AND p.is_active = false`;
        }

        if (categoryId) {
            if (includeDescendants === true || includeDescendants === 'true') {
                const treeRes = await db.query(
                    `WITH RECURSIVE cat_tree AS (
                        SELECT id, parent_id FROM categories WHERE id = $1 AND is_deleted = false
                        UNION ALL
                        SELECT c.id, c.parent_id FROM categories c
                        INNER JOIN cat_tree ct ON c.parent_id = ct.id
                        WHERE c.is_deleted = false
                    ) SELECT id FROM cat_tree`,
                    [categoryId]
                );
                const ids = treeRes.rows.map((r) => r.id);
                if (ids.length > 0) {
                    query += ` AND p.category_id = ANY($${paramCount}::bigint[])`;
                    queryParams.push(ids);
                    paramCount++;
                }
            } else {
                query += ` AND p.category_id = $${paramCount}`;
                queryParams.push(categoryId);
                paramCount++;
            }
        }

        if (search) {
            query += ` AND (
                p.sku ILIKE $${paramCount} OR
                p.name ILIKE $${paramCount} OR
                p.description ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
            paramCount++;
        }

        if (minPrice !== undefined) {
            query += ` AND p.unit_price >= $${paramCount}`;
            queryParams.push(minPrice);
            paramCount++;
        }

        if (maxPrice !== undefined) {
            query += ` AND p.unit_price <= $${paramCount}`;
            queryParams.push(maxPrice);
            paramCount++;
        }

        if (hasCategory === true || hasCategory === 'true') {
            query += ` AND p.category_id IS NOT NULL`;
        }

        if (hasHscode === true || hasHscode === 'true') {
            query += ` AND p.hscode IS NOT NULL AND p.hscode <> ''`;
        }

        query += ` ORDER BY ${sortField} ${sortDir}`;

        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                p.*,
                c.name as category_name,
                uom.uom_name as primary_uom_name,
                co.name as country_of_origin_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            LEFT JOIN countries co ON p.country_of_origin_id = co.id
            WHERE p.id = $1
        `, [id]);
        
        return result.rows[0];
    }
    
    static async create(productData) {
        const {
            sku, name, description, categoryId,
            primaryUomId, weightUomId, volumeUomId,
            countryOfOriginId, hscode,
            weightPerUnit, volumePerUnit, shelfLifeDays,
            defaultUnitsPerCarton, unitPrice, priceChangeReason
        } = productData;
        
        const result = await db.query(`
            INSERT INTO products (
                uuid, sku, name, description, category_id,
                primary_uom_id, weight_uom_id, volume_uom_id,
                country_of_origin_id, hscode,
                weight_per_unit, volume_per_unit, shelf_life_days,
                default_units_per_carton, unit_price, created_by
                , price_change_reason
                ) VALUES (
                    uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
                ) RETURNING *
        `, [
            sku, name, description || null, categoryId || null,
            primaryUomId, weightUomId || null, volumeUomId || null,
            countryOfOriginId || null, hscode || null,
            weightPerUnit || 0, volumePerUnit || 0, shelfLifeDays || null,
                defaultUnitsPerCarton || 1, unitPrice || 0, priceChangeReason || null,
                productData.createdBy
        ]);
        
        return result.rows[0];
    }
    
    static async update(id, productData) {
        const camelToSnake = (k) => k.replace(/([A-Z])/g, (m) => `_${m.toLowerCase()}`);
                const allowed = [
          'sku', 'name', 'description', 'categoryId',
          'primaryUomId', 'weightUomId', 'volumeUomId',
                    'countryOfOriginId', 'hscode',
                                        'weightPerUnit', 'volumePerUnit', 'shelfLifeDays',
                                                                                                                                                                'defaultUnitsPerCarton', 'unitPrice', 'priceChangeReason', 'updatedBy',
                                                                                'isActive', 'isDeleted'
        ];

        const updateFields = [];
        const values = [];
        let paramCount = 1;
        
        Object.entries(productData).forEach(([key, value]) => {
            if (!allowed.includes(key)) return;
            if (value === undefined) return;
            updateFields.push(`${camelToSnake(key)} = $${paramCount}`);
            values.push(value);
            paramCount++;
        });

        if (updateFields.length === 0) {
            return this.findById(id);
        }

        values.push(id);

        const result = await db.query(`
            UPDATE products 
            SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
            WHERE id = $${paramCount}
            RETURNING *
        `, values);
        
        return result.rows[0];
    }
    
    static async delete(id, userId) {
        await db.query(`
            UPDATE products 
            SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, deleted_by = $2
            WHERE id = $1
        `, [id, userId]);
    }

    static async getPriceHistory(productId, { page = 1, limit = 20 } = {}) {
        const offset = (page - 1) * limit;
        const res = await db.query(
            `SELECT
               ph.id,
               ph.product_id,
               ph.effective_date,
               ph.unit_price,
               ph.change_reason,
               ph.changed_by,
               ph.created_at,
               CONCAT(u.first_name, ' ', u.last_name) AS changed_by_name,
               COUNT(*) OVER() AS total_count
             FROM product_price_history ph
             LEFT JOIN users u ON u.id = ph.changed_by
             WHERE ph.product_id = $1
             ORDER BY ph.effective_date DESC, ph.created_at DESC
             LIMIT $2 OFFSET $3`,
            [productId, limit, offset]
        );
        return res.rows;
    }

    static async getInventorySummary(productId) {
        const totalsPromise = db.query(
            `SELECT
               SUM(COALESCE(cartons,0)) AS cartons,
               SUM(COALESCE(units_per_carton,0)) AS units_per_carton_sum,
               SUM(COALESCE(quantity_on_hand,0)) AS quantity_on_hand,
               SUM(COALESCE(quantity_available,0)) AS quantity_available,
               SUM(COALESCE(quantity_committed,0)) AS quantity_committed,
               COUNT(*) AS warehouse_count
             FROM product_inventory
             WHERE product_id = $1`,
            [productId]
        );

        const perWarehousePromise = db.query(
            `SELECT
               pi.warehouse_id,
               w.name AS warehouse_name,
               pi.location_code,
               pi.cartons,
               pi.units_per_carton,
               pi.quantity_on_hand,
               pi.quantity_available,
               pi.quantity_committed,
               pi.updated_at
             FROM product_inventory pi
             JOIN warehouses w ON w.id = pi.warehouse_id
             WHERE pi.product_id = $1
             ORDER BY pi.updated_at DESC`,
            [productId]
        );

        const [totalsRes, perWarehouseRes] = await Promise.all([totalsPromise, perWarehousePromise]);
        return {
            totals: totalsRes.rows[0] || {
                cartons: 0,
                units_per_carton_sum: 0,
                quantity_on_hand: 0,
                quantity_available: 0,
                quantity_committed: 0,
                warehouse_count: 0,
            },
            byWarehouse: perWarehouseRes.rows,
        };
    }

    static async getSummary(filters = {}) {
        const {
            categoryId, includeDescendants, search,
            hasCategory, hasHscode,
            isActive, deleted, includeDeleted,
        } = filters;

        const where = ['1=1'];
        const params = [];
        let idx = 1;

        if (includeDeleted === true || includeDeleted === 'true') {
            // no op
        } else if (deleted === true || deleted === 'true') {
            where.push('p.is_deleted = true');
        } else {
            where.push('p.is_deleted = false');
        }

        if (isActive === true || isActive === 'true') {
            where.push('p.is_active = true');
        } else if (isActive === false || isActive === 'false') {
            where.push('p.is_active = false');
        }

        if (search) {
            where.push(`(p.sku ILIKE $${idx} OR p.name ILIKE $${idx} OR p.description ILIKE $${idx})`);
            params.push(`%${search}%`);
            idx += 1;
        }

        if (hasCategory === true || hasCategory === 'true') {
            where.push('p.category_id IS NOT NULL');
        }

        if (hasHscode === true || hasHscode === 'true') {
            where.push("p.hscode IS NOT NULL AND p.hscode <> ''");
        }

        if (categoryId) {
            if (includeDescendants === true || includeDescendants === 'true') {
                const treeRes = await db.query(
                    `WITH RECURSIVE cat_tree AS (
                        SELECT id, parent_id FROM categories WHERE id = $1 AND is_deleted = false
                        UNION ALL
                        SELECT c.id, c.parent_id FROM categories c
                        INNER JOIN cat_tree ct ON c.parent_id = ct.id
                        WHERE c.is_deleted = false
                    ) SELECT id FROM cat_tree`,
                    [categoryId]
                );
                const ids = treeRes.rows.map((r) => r.id);
                if (ids.length > 0) {
                    where.push(`p.category_id = ANY($${idx}::bigint[])`);
                    params.push(ids);
                    idx += 1;
                }
            } else {
                where.push(`p.category_id = $${idx}`);
                params.push(categoryId);
                idx += 1;
            }
        }

        const res = await db.query(
            `SELECT
                COUNT(*) AS total,
                COUNT(*) FILTER (WHERE p.category_id IS NOT NULL) AS categorized,
                COUNT(*) FILTER (WHERE p.hscode IS NOT NULL AND p.hscode <> '') AS with_hscode
            FROM products p
            WHERE ${where.join(' AND ')}
            `,
            params
        );
        return res.rows[0];
    }
}

module.exports = Product;