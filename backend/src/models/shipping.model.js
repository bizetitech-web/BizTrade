const db = require('../database/db');

class Shipping {
    static async findAll(filters = {}) {
        const { 
            carrierId, status, search, method, poId, soId,
            page = 1, limit = 20, sortBy = 'created_at', sortOrder = 'DESC' 
        } = filters;
        
        let query = `
            SELECT 
                s.*,
                c.company_code as carrier_code,
                c.legal_name as carrier_name,
                cur.currency_code,
                po.po_number,
                so.so_number,
                COUNT(si.id) AS items_count,
                COUNT(*) OVER() as total_count
            FROM shipments s
            LEFT JOIN companies c ON s.carrier_id = c.id
            JOIN currencies cur ON s.currency_id = cur.id
            LEFT JOIN purchase_orders po ON s.purchase_order_id = po.id
            LEFT JOIN sales_orders so ON s.sales_order_id = so.id
            LEFT JOIN shipment_items si ON si.shipment_id = s.id
            WHERE s.is_deleted = false
        `;
        
        const queryParams = [];
        let paramCount = 1;
        
        if (carrierId) {
            query += ` AND s.carrier_id = $${paramCount}`;
            queryParams.push(carrierId);
            paramCount++;
        }
        
        if (poId) {
            query += ` AND s.purchase_order_id = $${paramCount}`;
            queryParams.push(poId);
            paramCount++;
        }

        if (soId) {
            query += ` AND s.sales_order_id = $${paramCount}`;
            queryParams.push(soId);
            paramCount++;
        }

        if (method) {
            query += ` AND s.shipping_method = $${paramCount}`;
            queryParams.push(method);
            paramCount++;
        }

        if (status) {
            query += ` AND s.status = $${paramCount}`;
            queryParams.push(status);
            paramCount++;
        }
        
        if (search) {
            query += ` AND (
                s.shipment_reference ILIKE $${paramCount} OR
                s.tracking_number ILIKE $${paramCount} OR
                c.legal_name ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
            paramCount++;
        }
        
        query += ` GROUP BY s.id, c.company_code, c.legal_name, cur.currency_code, po.po_number, so.so_number`;
        query += ` ORDER BY s.${sortBy} ${sortOrder}`;
        query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
        queryParams.push(limit, (page - 1) * limit);
        
        const result = await db.query(query, queryParams);
        return result.rows;
    }
    
    static async findById(id) {
        const result = await db.query(`
            SELECT 
                s.*,
                c.company_code as carrier_code,
                c.legal_name as carrier_name,
                cur.currency_code,
                po.po_number,
                so.so_number,
                COUNT(si.id) AS items_count
            FROM shipments s
            LEFT JOIN companies c ON s.carrier_id = c.id
            JOIN currencies cur ON s.currency_id = cur.id
            LEFT JOIN purchase_orders po ON s.purchase_order_id = po.id
            LEFT JOIN sales_orders so ON s.sales_order_id = so.id
            LEFT JOIN shipment_items si ON si.shipment_id = s.id
            WHERE s.id = $1 AND s.is_deleted = false
            GROUP BY s.id, c.company_code, c.legal_name, cur.currency_code, po.po_number, so.so_number
        `, [id]);
        
        return result.rows[0];
    }
    
    static async create(shipmentData) {
        const {
            shipmentReference, purchaseOrderId, salesOrderId, carrierId,
            shippingMethod, freightForwarder, vesselFlightNumber,
            portOfLoading, portOfDischarge, estimatedDepartureDate,
            estimatedArrivalDate, trackingNumber, carrierReference,
            freightCharges, insuranceCharges, currencyId, createdBy,
            items = [], status = 'booked', totalCharges,
        } = shipmentData;

        const created = await db.transaction(async (client) => {
            const result = await client.query(`
                INSERT INTO shipments (
                    uuid, shipment_reference, purchase_order_id, sales_order_id,
                    carrier_id, shipping_method, freight_forwarder,
                    vessel_flight_number, port_of_loading, port_of_discharge,
                    estimated_departure_date, estimated_arrival_date,
                    tracking_number, carrier_reference, freight_charges,
                    insurance_charges, total_charges, currency_id, status, created_by
                ) VALUES (
                    uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8, $9,
                    $10, $11, $12, $13, $14, $15, $16, $17, $18, $19
                ) RETURNING *
            `, [
                shipmentReference, purchaseOrderId || null, salesOrderId || null, carrierId || null,
                shippingMethod, freightForwarder, vesselFlightNumber,
                portOfLoading, portOfDischarge, estimatedDepartureDate || null,
                estimatedArrivalDate || null, trackingNumber, carrierReference,
                freightCharges || 0, insuranceCharges || 0,
                totalCharges != null ? totalCharges : (freightCharges || 0) + (insuranceCharges || 0),
                currencyId, status, createdBy
            ]);

            const shipment = result.rows[0];

            for (const item of items) {
                await client.query(`
                    INSERT INTO shipment_items (
                        shipment_id, product_id, quantity_shipped
                    ) VALUES ($1, $2, $3)
                `, [
                    shipment.id,
                    item.product_id,
                    item.quantity_shipped,
                ]);
            }

            const refreshed = await this.findById(shipment.id);
            const refreshedItems = await this.getItems(shipment.id);
            return { ...refreshed, items: refreshedItems };
        });

        return created;
    }
    
    static async updateStatus(id, status) {
        const result = await db.query(`
            UPDATE shipments 
            SET status = $1::shipment_status_enum,
                updated_at = CURRENT_TIMESTAMP,
                actual_arrival_date = CASE WHEN $1::shipment_status_enum = 'delivered'::shipment_status_enum THEN CURRENT_DATE ELSE actual_arrival_date END,
                actual_departure_date = CASE WHEN $1::shipment_status_enum = 'in_transit'::shipment_status_enum THEN CURRENT_DATE ELSE actual_departure_date END
            WHERE id = $2 AND is_deleted = false
            RETURNING *
        `, [status, id]);
        
        return result.rows[0];
    }
    
    static async getItems(shipmentId) {
        const result = await db.query(`
            SELECT 
                si.*,
                p.sku,
                p.name as product_name,
                uom.uom_code,
                uom.uom_name
            FROM shipment_items si
            JOIN products p ON si.product_id = p.id
            LEFT JOIN units_of_measure uom ON p.primary_uom_id = uom.id
            WHERE si.shipment_id = $1
            ORDER BY si.id
        `, [shipmentId]);
        
        return result.rows;
    }
    
    static async addItem(shipmentId, itemData) {
        const { productId, quantityShipped } = itemData;
        
        const result = await db.query(`
            INSERT INTO shipment_items (
                shipment_id, product_id, quantity_shipped
            ) VALUES ($1, $2, $3)
            RETURNING *
        `, [shipmentId, productId, quantityShipped]);
        
        return result.rows[0];
    }

    static async replaceItems(shipmentId, items = []) {
        await db.transaction(async (client) => {
            await client.query('DELETE FROM shipment_items WHERE shipment_id = $1', [shipmentId]);
            for (const item of items) {
                await client.query(`
                    INSERT INTO shipment_items (shipment_id, product_id, quantity_shipped)
                    VALUES ($1, $2, $3)
                `, [shipmentId, item.product_id, item.quantity_shipped]);
            }
        });
        return this.getItems(shipmentId);
    }
    
    static async getLandedCosts(shipmentId) {
        const result = await db.query(`
            SELECT lc.*, cur.currency_code
            FROM landed_costs lc
            JOIN currencies cur ON lc.currency_id = cur.id
            WHERE lc.shipment_id = $1
            ORDER BY lc.created_at
        `, [shipmentId]);
        
        return result.rows;
    }
    
    static async addLandedCost(shipmentId, costData) {
        const {
            costType, description, amount, currencyId,
            exchangeRate, createdBy
        } = costData;
        
        const result = await db.query(`
            INSERT INTO landed_costs (
                uuid, shipment_id, cost_type, description,
                amount, currency_id, exchange_rate,
                amount_base_currency, created_by
            ) VALUES (
                uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, $8
            ) RETURNING *
        `, [
            shipmentId, costType, description, amount,
            currencyId, exchangeRate || 1,
            amount * (exchangeRate || 1), createdBy
        ]);
        
        return result.rows[0];
    }

    static async getSummary() {
        const result = await db.query(`
            SELECT
                COUNT(*) FILTER (WHERE is_deleted = false) AS total,
                COUNT(*) FILTER (WHERE status = 'booked' AND is_deleted = false) AS booked,
                COUNT(*) FILTER (WHERE status = 'in_transit' AND is_deleted = false) AS in_transit,
                COUNT(*) FILTER (WHERE status = 'customs_clearance' AND is_deleted = false) AS customs,
                COUNT(*) FILTER (WHERE status = 'delivered' AND is_deleted = false) AS delivered
            FROM shipments
        `);
        return result.rows[0] || { total: 0, booked: 0, in_transit: 0, customs: 0, delivered: 0 };
    }

    static async getRecentActivities(limit = 6) {
        const result = await db.query(
            `
            SELECT
                s.id,
                s.shipment_reference,
                s.status,
                s.carrier_id,
                c.legal_name AS carrier_name,
                s.estimated_arrival_date,
                COALESCE(s.updated_at, s.created_at) AS activity_time
            FROM shipments s
            LEFT JOIN companies c ON s.carrier_id = c.id
            WHERE s.is_deleted = false
            ORDER BY COALESCE(s.updated_at, s.created_at) DESC
            LIMIT $1
            `,
            [limit]
        );
        return result.rows;
    }

    static async update(id, shipmentData) {
        const {
            shipmentReference, purchaseOrderId, salesOrderId, carrierId,
            shippingMethod, freightForwarder, vesselFlightNumber,
            portOfLoading, portOfDischarge, estimatedDepartureDate,
            estimatedArrivalDate, trackingNumber, carrierReference,
            freightCharges, insuranceCharges, currencyId, status = 'booked',
            totalCharges, items = [],
        } = shipmentData;

        const updated = await db.transaction(async (client) => {
            const poResult = await client.query(`
                UPDATE shipments
                SET shipment_reference = $1,
                    purchase_order_id = $2,
                    sales_order_id = $3,
                    carrier_id = $4,
                    shipping_method = $5,
                    freight_forwarder = $6,
                    vessel_flight_number = $7,
                    port_of_loading = $8,
                    port_of_discharge = $9,
                    estimated_departure_date = $10,
                    estimated_arrival_date = $11,
                    tracking_number = $12,
                    carrier_reference = $13,
                    freight_charges = $14,
                    insurance_charges = $15,
                    total_charges = $16,
                    currency_id = $17,
                    status = $18::shipment_status_enum,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $19 AND is_deleted = false
                RETURNING *
            `, [
                shipmentReference, purchaseOrderId || null, salesOrderId || null, carrierId || null,
                shippingMethod, freightForwarder, vesselFlightNumber,
                portOfLoading, portOfDischarge, estimatedDepartureDate || null,
                estimatedArrivalDate || null, trackingNumber, carrierReference,
                freightCharges || 0, insuranceCharges || 0,
                totalCharges != null ? totalCharges : (freightCharges || 0) + (insuranceCharges || 0),
                currencyId, status, id,
            ]);

            const shipment = poResult.rows[0];
            if (!shipment) return null;

            // replace items
            await client.query('DELETE FROM shipment_items WHERE shipment_id = $1', [id]);
            for (const item of items) {
                await client.query(`
                    INSERT INTO shipment_items (shipment_id, product_id, quantity_shipped)
                    VALUES ($1, $2, $3)
                `, [id, item.product_id, item.quantity_shipped]);
            }

            return shipment;
        });

        if (!updated) return null;
        const fresh = await this.findById(id);
        const freshItems = await this.getItems(id);
        return { ...fresh, items: freshItems };
    }
}

module.exports = Shipping;