const db = require('../database/db');

const STATUS_CASE = `CASE
  WHEN (pi.quantity_on_hand - pi.quantity_committed) <= 0 THEN 'critical'
  WHEN (pi.quantity_on_hand - pi.quantity_committed) <= pi.reorder_level THEN 'low'
  WHEN (pi.quantity_on_hand - pi.quantity_committed) <= pi.reorder_level * 1.25 THEN 'warning'
  ELSE 'good'
END`;

class InventoryModel {
  static async _useIdempotency(client, { key, endpoint }) {
    const existing = await client.query('SELECT id, status_code, response FROM idempotency_keys WHERE key = $1 FOR UPDATE', [key]);
    if (existing.rows.length) {
      const row = existing.rows[0];
      if (row.response) {
        return { hit: true, statusCode: row.status_code || 200, response: row.response };
      }
      return { hit: false, id: row.id };
    }
    const inserted = await client.query('INSERT INTO idempotency_keys(key, endpoint) VALUES ($1, $2) RETURNING id', [key, endpoint]);
    return { hit: false, id: inserted.rows[0].id };
  }

  static async _persistIdempotency(client, { key, statusCode = 200, response }) {
    await client.query('UPDATE idempotency_keys SET status_code = $1, response = $2 WHERE key = $3', [statusCode, response, key]);
  }

  static async _validateLocation(client, warehouseId, locationId) {
    if (!locationId) return null;
    const res = await client.query(
      'SELECT id, code FROM warehouse_locations WHERE id = $1 AND warehouse_id = $2 AND is_active = true',
      [locationId, warehouseId]
    );
    if (!res.rows.length) throw new Error('Invalid location for warehouse');
    return res.rows[0];
  }

  static async _resolveLot(client, { productId, warehouseId, lotId, lotNumber, expiresAt, manufacturedAt, allowCreate = false }) {
    if (!lotId && !lotNumber) return null;

    if (lotId) {
      const res = await client.query('SELECT * FROM inventory_lots WHERE id = $1 FOR UPDATE', [lotId]);
      if (!res.rows.length) throw new Error('Lot not found');
      const lot = res.rows[0];
      if (Number(lot.product_id) !== Number(productId) || Number(lot.warehouse_id) !== Number(warehouseId)) {
        throw new Error('Lot does not belong to product/warehouse');
      }
      return lot;
    }

    const existing = await client.query(
      'SELECT * FROM inventory_lots WHERE product_id = $1 AND warehouse_id = $2 AND lot_number = $3 FOR UPDATE',
      [productId, warehouseId, lotNumber]
    );
    if (existing.rows.length) return existing.rows[0];

    if (!allowCreate) throw new Error('Lot not found');

    const created = await client.query(
      `INSERT INTO inventory_lots (product_id, warehouse_id, lot_number, expires_at, manufactured_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [productId, warehouseId, lotNumber, expiresAt || null, manufacturedAt || null]
    );
    return created.rows[0];
  }

  static async list({ page = 1, limit = 20, search, warehouseId, status, categoryId }) {
    const offset = (page - 1) * limit;
    const where = ['p.is_deleted = false', 'w.is_deleted = false'];
    const params = [];
    let idx = 1;

    // Check if optional inventory columns exist to keep queries safe when migrations
    // haven't been applied yet (avoids SQL parse errors referencing missing columns).
    const colCheck = await db.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'product_inventory' AND column_name IN ('cartons','units_per_carton')"
    );
    const hasCartons = colCheck.rows.some((r) => r.column_name === 'cartons');
    const hasUnitsPerCarton = colCheck.rows.some((r) => r.column_name === 'units_per_carton');

    if (warehouseId) {
      where.push(`pi.warehouse_id = $${idx}`);
      params.push(warehouseId);
      idx += 1;
    }

    if (status) {
      where.push(`${STATUS_CASE} = $${idx}`);
      params.push(status);
      idx += 1;
    }

    if (categoryId) {
      where.push(`p.category_id = $${idx}`);
      params.push(categoryId);
      idx += 1;
    }

    if (search) {
      where.push(`(p.sku ILIKE $${idx} OR p.name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx += 1;
    }

    params.push(limit, offset);

    // Build select list conditionally to avoid referencing missing columns
    const conditionalColumns = [];
    if (hasCartons) conditionalColumns.push('pi.cartons');
    if (hasUnitsPerCarton) conditionalColumns.push('pi.units_per_carton');

    const res = await db.query(
      `SELECT
         pi.id,
         pi.product_id,
         pi.warehouse_id,
         pi.location_code,
             (SELECT id FROM warehouse_locations wl WHERE wl.warehouse_id = pi.warehouse_id AND wl.code = pi.location_code LIMIT 1) AS location_id,
             (SELECT im.lot_id FROM inventory_movements im WHERE im.product_id = pi.product_id AND im.warehouse_id = pi.warehouse_id AND im.lot_id IS NOT NULL ORDER BY im.created_at DESC LIMIT 1) AS last_lot_id,
             (SELECT im.lot_number FROM inventory_movements im WHERE im.product_id = pi.product_id AND im.warehouse_id = pi.warehouse_id AND im.lot_number IS NOT NULL ORDER BY im.created_at DESC LIMIT 1) AS last_lot_number,
             (SELECT l.expires_at FROM inventory_lots l WHERE l.id = (SELECT im2.lot_id FROM inventory_movements im2 WHERE im2.product_id = pi.product_id AND im2.warehouse_id = pi.warehouse_id AND im2.lot_id IS NOT NULL ORDER BY im2.created_at DESC LIMIT 1)) AS last_lot_expires_at,
         ${conditionalColumns.length ? conditionalColumns.join(',\n         ') + ',' : ''}
         pi.quantity_on_hand,
         pi.quantity_committed,
         (pi.quantity_on_hand - pi.quantity_committed) AS quantity_available,
         pi.reorder_level,
         pi.last_counted_at,
         pi.updated_at,
         p.sku,
         p.name AS product_name,
         w.name AS warehouse_name,
         w.code AS warehouse_code,
         ${STATUS_CASE} AS stock_status,
         COUNT(*) OVER() AS total_count
       FROM product_inventory pi
       JOIN products p ON p.id = pi.product_id
       JOIN warehouses w ON w.id = pi.warehouse_id
       WHERE ${where.join(' AND ')}
       ORDER BY pi.updated_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );

    return res.rows;
  }

  static async summary() {
    const res = await db.query(
      `SELECT
         COUNT(*)::int AS total_items,
         COUNT(*) FILTER (WHERE (quantity_on_hand - quantity_committed) <= reorder_level AND (quantity_on_hand - quantity_committed) > 0)::int AS low_stock,
         COUNT(*) FILTER (WHERE (quantity_on_hand - quantity_committed) <= 0)::int AS out_of_stock,
         COALESCE(SUM(quantity_on_hand - quantity_committed), 0) AS total_available,
         COALESCE(SUM(quantity_committed), 0) AS total_committed,
         COALESCE(SUM(quantity_on_hand), 0) AS total_on_hand
       FROM product_inventory`
    );
    return res.rows[0] || { total_items: 0, low_stock: 0, out_of_stock: 0, total_available: 0, total_committed: 0 };
  }

  static async history({ productId, warehouseId, page = 1, limit = 20 }) {
    const offset = (page - 1) * limit;
    const params = [productId];
    let idx = 2;
    let where = 'im.product_id = $1';
    if (warehouseId) {
      where += ` AND im.warehouse_id = $${idx}`;
      params.push(warehouseId);
      idx += 1;
    }
    params.push(limit, offset);

    const res = await db.query(
      `SELECT
         im.id,
         im.movement_type,
         im.change_qty,
         im.change_cartons,
         im.reference_type,
         im.reference_id,
         im.notes,
         im.qty_before,
         im.qty_after,
         im.location_id,
         im.lot_id,
         im.lot_number,
         im.created_at,
         im.warehouse_id,
         im.location_code,
         COUNT(*) OVER() AS total_count
       FROM inventory_movements im
       WHERE ${where}
       ORDER BY im.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params
    );
    return res.rows;
  }

  static async _upsertInventory(client, { productId, warehouseId, deltaOnHand = 0, deltaCommitted = 0, setOnHandTo = null, reorderLevel, locationCode }) {
    const dh = Number.isFinite(deltaOnHand) ? deltaOnHand : 0; // units
    const dc = Number.isFinite(deltaCommitted) ? deltaCommitted : 0; // units
    const setTo = Number.isFinite(setOnHandTo) ? setOnHandTo : null; // units
    const rl = Number.isFinite(reorderLevel) ? reorderLevel : null;
    const loc = locationCode && String(locationCode).trim().length ? String(locationCode).trim() : null;

    // Determine units_per_carton to convert unit quantities to cartons.
    // The `units_per_carton` column may not exist if migrations haven't run yet,
    // so attempt to read it and fall back to the product default when unavailable.
    let unitsPerCarton;
    try {
      const upcRes = await client.query(`SELECT units_per_carton FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`, [productId, warehouseId]);
      unitsPerCarton = upcRes.rows[0]?.units_per_carton;
    } catch (err) {
      // Column missing or other error — ignore and fall back to product default
      unitsPerCarton = undefined;
    }

    if (!unitsPerCarton) {
      const p = await client.query(`SELECT default_units_per_carton FROM products WHERE id = $1`, [productId]);
      unitsPerCarton = p.rows[0]?.default_units_per_carton || 1;
    }

    // Convert unit deltas to carton deltas (allow fractional cartons)
    const cartonsDelta = unitsPerCarton ? (dh / unitsPerCarton) : 0;
    const cartonsSet = setTo !== null ? (unitsPerCarton ? (setTo / unitsPerCarton) : 0) : null;

    // Detect whether the product_inventory table has the new columns
    const colRes = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'product_inventory' AND column_name IN ('cartons','units_per_carton')"
    );
    const hasCartons = colRes.rows.some((r) => r.column_name === 'cartons');
    const hasUnitsPerCarton = colRes.rows.some((r) => r.column_name === 'units_per_carton');

    if (hasCartons || hasUnitsPerCarton) {
      const params = [productId, warehouseId, loc, cartonsSet, unitsPerCarton, dc, rl, cartonsDelta];
      console.log('upsertInventory - using cartons branch', params);
      // Insert/update cartons and units_per_carton; trigger will derive quantity_on_hand and quantity_available
      return client.query(
        `INSERT INTO product_inventory (product_id, warehouse_id, location_code, cartons, units_per_carton, quantity_committed, reorder_level, created_at, updated_at)
         VALUES ($1, $2, $3::text, COALESCE($4::numeric, 0), $5::int, COALESCE($6::numeric, 0), COALESCE($7::numeric, 0), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT (product_id, warehouse_id)
         DO UPDATE SET
           location_code = COALESCE($3::text, product_inventory.location_code),
           cartons = COALESCE($4::numeric, product_inventory.cartons + $8::numeric),
           units_per_carton = COALESCE($5::int, product_inventory.units_per_carton),
           quantity_committed = product_inventory.quantity_committed + $6::numeric,
           reorder_level = COALESCE($7::numeric, product_inventory.reorder_level),
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        params
      );
    }
    console.log('upsertInventory - using fallback branch', { productId, warehouseId, qtySet, dc, rl, qtyDelta, loc });

    // Fallback for older schemas without cartons/units_per_carton: update quantity_on_hand directly
    // Use unit values here (setTo and dh) instead of cartons.
    const qtyDelta = dh; // units
    const qtySet = setTo; // units or null
    return client.query(
      `INSERT INTO product_inventory (product_id, warehouse_id, location_code, quantity_on_hand, quantity_committed, reorder_level, created_at, updated_at)
      VALUES ($1, $2, $7::text, COALESCE($3::numeric, 0), COALESCE($4::numeric, 0), COALESCE($5::numeric, 0), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT (product_id, warehouse_id)
       DO UPDATE SET
         location_code = COALESCE($7::text, product_inventory.location_code),
         quantity_on_hand = COALESCE($3::numeric, product_inventory.quantity_on_hand + $6::numeric),
         quantity_committed = product_inventory.quantity_committed + $4::numeric,
         reorder_level = COALESCE($5::numeric, product_inventory.reorder_level),
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [productId, warehouseId, qtySet, dc, rl, qtyDelta, loc]
    );
  }

  static async _insertTransaction(client, { productId, warehouseId, transactionType, qtyChange, qtyBefore = null, qtyAfter = null, referenceId, referenceType, notes, locationCode, locationId = null, lotId = null, lotNumber = null, createdBy = null, changeCartons = null }) {
    const sql = `INSERT INTO inventory_movements (
         product_id, warehouse_id, location_code, location_id,
         change_qty, change_cartons, movement_type,
         reference_type, reference_id, notes, created_by,
         qty_before, qty_after, lot_id, lot_number
       ) VALUES (
         $1, $2, $3::text, $4,
         $5, $6, $7,
         $8::text, $9::bigint, $10::text, $11::bigint,
         $12, $13, $14, $15
       )`;
    const params = [
      productId,
      warehouseId,
      locationCode || null,
      locationId,
      qtyChange,
      changeCartons,
      transactionType,
      referenceType || null,
      referenceId || null,
      notes || null,
      createdBy,
      qtyBefore,
      qtyAfter,
      lotId,
      lotNumber,
    ];
    console.log('insertTransaction SQL:', sql);
    console.log('insertTransaction params:', params);
    await client.query(sql, params);
  }

  static async receive({ productId, warehouseId, quantity, referenceId, referenceType, notes, reorderLevel, locationCode, locationId, lotId, lotNumber, lotExpiry, lotManufactured, idempotencyKey }) {
    if (quantity <= 0) throw new Error('Quantity must be positive');
    return db.transaction(async (client) => {
      let cached;
      if (idempotencyKey) {
        cached = await this._useIdempotency(client, { key: idempotencyKey, endpoint: 'inventory.receive' });
        if (cached.hit) return cached.response;
      }

      const location = await this._validateLocation(client, warehouseId, locationId);
      const lot = await this._resolveLot(client, {
        productId,
        warehouseId,
        lotId,
        lotNumber,
        expiresAt: lotExpiry,
        manufacturedAt: lotManufactured,
        allowCreate: Boolean(lotNumber || lotId),
      });

      const effectiveLocationCode = locationCode || location?.code || null;

      const current = await client.query(
        `SELECT quantity_on_hand, quantity_committed FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`,
        [productId, warehouseId]
      );
      const before = current.rows[0] || { quantity_on_hand: 0, quantity_committed: 0 };
      const afterOnHand = before.quantity_on_hand + quantity;
      const afterCommitted = before.quantity_committed;
      const upsertRes = await this._upsertInventory(client, {
        productId,
        warehouseId,
        deltaOnHand: quantity,
        deltaCommitted: 0,
        reorderLevel,
        locationCode: effectiveLocationCode,
      });
      await this._insertTransaction(client, {
        productId,
        warehouseId,
        transactionType: 'purchase_receipt',
        qtyBefore: before.quantity_on_hand,
        qtyChange: quantity,
        qtyAfter: afterOnHand,
        referenceId,
        referenceType,
        notes,
        locationCode: effectiveLocationCode,
        locationId: location?.id || null,
        lotId: lot?.id || null,
        lotNumber: lot?.lot_number || lotNumber || null,
      });
      const result = upsertRes.rows[0];
      if (idempotencyKey && cached && !cached.hit) {
        await this._persistIdempotency(client, { key: idempotencyKey, statusCode: 200, response: result });
      }
      return result;
    });
  }

  static async issue({ productId, warehouseId, quantity, referenceId, referenceType, notes, locationId, lotId, lotNumber, idempotencyKey }) {
    if (quantity <= 0) throw new Error('Quantity must be positive');
    return db.transaction(async (client) => {
      const idemKey = idempotencyKey || (referenceType === 'idempotent' && referenceId ? `issue:${referenceId}` : null);
      let cached;
      if (idemKey) {
        cached = await this._useIdempotency(client, { key: idemKey, endpoint: 'inventory.issue' });
        if (cached.hit) return cached.response;
      }

      const location = await this._validateLocation(client, warehouseId, locationId);
      const lot = await this._resolveLot(client, {
        productId,
        warehouseId,
        lotId,
        lotNumber,
        allowCreate: false,
      });
      const effectiveLocationCode = location?.code || null;

      const current = await client.query(
        `SELECT quantity_on_hand, quantity_committed FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`,
        [productId, warehouseId]
      );
      const before = current.rows[0] || { quantity_on_hand: 0, quantity_committed: 0 };
      const afterOnHand = before.quantity_on_hand - quantity;
      if (afterOnHand < 0) throw new Error('Insufficient stock');

      let result = null;

      if (lot || lotNumber) {
        const upsertRes = await this._upsertInventory(client, {
          productId,
          warehouseId,
          deltaOnHand: -quantity,
          deltaCommitted: 0,
        });
        await this._insertTransaction(client, {
          productId,
          warehouseId,
          transactionType: 'sales_shipment',
          qtyBefore: before.quantity_on_hand,
          qtyChange: -quantity,
          qtyAfter: afterOnHand,
          referenceId,
          referenceType,
          notes,
          locationCode: effectiveLocationCode,
          locationId: location?.id || null,
          lotId: lot?.id || null,
          lotNumber: lot?.lot_number || lotNumber || null,
        });
        result = upsertRes.rows[0];
      } else {
        // auto-allocate across lots (FEFO) and write one warehouse-level inventory update
        const allocations = await this._allocateByLot(client, { productId, warehouseId, quantity });
        if (!allocations || allocations.totalAllocated < quantity) throw new Error('Insufficient stock for allocation');

        // decrement warehouse inventory once
        const upsertRes = await this._upsertInventory(client, {
          productId,
          warehouseId,
          deltaOnHand: -quantity,
          deltaCommitted: 0,
        });

        // create per-lot movement records
        for (const a of allocations.buckets) {
          await this._insertTransaction(client, {
            productId,
            warehouseId,
            transactionType: 'sales_shipment',
            qtyBefore: before.quantity_on_hand,
            qtyChange: -a.qty,
            qtyAfter: before.quantity_on_hand - a.qty, // best-effort per-bucket
            referenceId,
            referenceType,
            notes,
            locationCode: effectiveLocationCode,
            locationId: location?.id || null,
            lotId: a.lotId || null,
            lotNumber: a.lotNumber || null,
          });
        }
        result = upsertRes.rows[0];
      }
      if (idemKey && cached && !cached.hit) {
        await this._persistIdempotency(client, { key: idemKey, statusCode: 200, response: result });
      }
      return result;
    });
  }

  static async transfer({ productId, fromWarehouseId, toWarehouseId, quantity, notes, fromLocationId, toLocationId, lotId, lotNumber, lotExpiry, lotManufactured, idempotencyKey }) {
    if (quantity <= 0) throw new Error('Quantity must be positive');
    if (fromWarehouseId === toWarehouseId) throw new Error('Warehouses must differ');
    return db.transaction(async (client) => {
      const idemKey = idempotencyKey || (notes && notes.startsWith('idem:') ? notes : null);
      let cached;
      if (idemKey) {
        cached = await this._useIdempotency(client, { key: idemKey, endpoint: 'inventory.transfer' });
        if (cached.hit) return cached.response;
      }

      const fromLocation = await this._validateLocation(client, fromWarehouseId, fromLocationId);
      const toLocation = await this._validateLocation(client, toWarehouseId, toLocationId);
      const sourceLot = await this._resolveLot(client, {
        productId,
        warehouseId: fromWarehouseId,
        lotId,
        lotNumber,
        allowCreate: false,
      });

      let destLot = null;
      if (sourceLot) {
        destLot = await this._resolveLot(client, {
          productId,
          warehouseId: toWarehouseId,
          lotNumber: sourceLot.lot_number,
          expiresAt: sourceLot.expires_at,
          manufacturedAt: sourceLot.manufactured_at,
          allowCreate: true,
        });
      } else if (lotNumber) {
        destLot = await this._resolveLot(client, {
          productId,
          warehouseId: toWarehouseId,
          lotNumber,
          expiresAt: lotExpiry,
          manufacturedAt: lotManufactured,
          allowCreate: true,
        });
      }

      // lock source
      const src = await client.query(
        `SELECT quantity_on_hand, quantity_committed FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`,
        [productId, fromWarehouseId]
      );
      const srcBefore = src.rows[0] || { quantity_on_hand: 0, quantity_committed: 0 };
      const srcAfter = srcBefore.quantity_on_hand - quantity;
      if (srcAfter < 0) throw new Error('Insufficient stock at source');

      const dst = await client.query(
        `SELECT quantity_on_hand, quantity_committed FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`,
        [productId, toWarehouseId]
      );
      const dstBefore = dst.rows[0] || { quantity_on_hand: 0, quantity_committed: 0 };
      const dstAfter = dstBefore.quantity_on_hand + quantity;

      await this._upsertInventory(client, { productId, warehouseId: fromWarehouseId, deltaOnHand: -quantity, deltaCommitted: 0 });
      await this._upsertInventory(client, { productId, warehouseId: toWarehouseId, deltaOnHand: quantity, deltaCommitted: 0 });

      await this._insertTransaction(client, {
        productId,
        warehouseId: fromWarehouseId,
        transactionType: 'stock_transfer',
        qtyBefore: srcBefore.quantity_on_hand,
        qtyChange: -quantity,
        qtyAfter: srcAfter,
        referenceId: toWarehouseId,
        referenceType: 'transfer',
        notes,
        locationCode: fromLocation?.code || null,
        locationId: fromLocation?.id || null,
        lotId: sourceLot?.id || null,
        lotNumber: sourceLot?.lot_number || lotNumber || null,
      });
      await this._insertTransaction(client, {
        productId,
        warehouseId: toWarehouseId,
        transactionType: 'stock_transfer',
        qtyBefore: dstBefore.quantity_on_hand,
        qtyChange: quantity,
        qtyAfter: dstAfter,
        referenceId: fromWarehouseId,
        referenceType: 'transfer',
        notes,
        locationCode: toLocation?.code || null,
        locationId: toLocation?.id || null,
        lotId: destLot?.id || null,
        lotNumber: destLot?.lot_number || sourceLot?.lot_number || lotNumber || null,
      });

      const result = { from: { before: srcBefore, after: srcAfter }, to: { before: dstBefore, after: dstAfter } };
      if (idemKey && cached && !cached.hit) {
        await this._persistIdempotency(client, { key: idemKey, statusCode: 200, response: result });
      }
      return result;
    });
  }

  static async adjust({ productId, warehouseId, countedQuantity, notes, reorderLevel, locationCode, locationId, idempotencyKey }) {
    return db.transaction(async (client) => {
      let cached;
      if (idempotencyKey) {
        cached = await this._useIdempotency(client, { key: idempotencyKey, endpoint: 'inventory.adjust' });
        if (cached.hit) return cached.response;
      }

      const location = await this._validateLocation(client, warehouseId, locationId);
      const effectiveLocationCode = locationCode || location?.code || null;

      const current = await client.query(
        `SELECT quantity_on_hand, quantity_committed FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`,
        [productId, warehouseId]
      );
      const before = current.rows[0] || { quantity_on_hand: 0, quantity_committed: 0 };
      if (countedQuantity < 0) throw new Error('countedQuantity cannot be negative');
      const delta = countedQuantity - before.quantity_on_hand;
      const upsertRes = await this._upsertInventory(client, {
        productId,
        warehouseId,
        setOnHandTo: countedQuantity,
        deltaCommitted: 0,
        reorderLevel,
        locationCode: effectiveLocationCode,
      });
      const result = upsertRes.rows[0];
      await this._insertTransaction(client, {
        productId,
        warehouseId,
        transactionType: 'stock_adjustment',
        qtyBefore: before.quantity_on_hand,
        qtyChange: delta,
        qtyAfter: countedQuantity,
        referenceId: null,
        referenceType: 'adjustment',
        notes,
        locationCode: effectiveLocationCode,
        locationId: location?.id || null,
      });

      if (idempotencyKey && cached && !cached.hit) {
        await this._persistIdempotency(client, { key: idempotencyKey, statusCode: 200, response: result });
      }
      return result;
    });
  }

  static async _adjustWithClient(client, { productId, warehouseId, countedQuantity, notes, reorderLevel, locationCode, locationId, referenceId, referenceType }) {
    const location = await this._validateLocation(client, warehouseId, locationId);
    const effectiveLocationCode = locationCode || location?.code || null;

    const current = await client.query(
      `SELECT quantity_on_hand, quantity_committed FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`,
      [productId, warehouseId]
    );
    const before = current.rows[0] || { quantity_on_hand: 0, quantity_committed: 0 };
    if (countedQuantity < 0) throw new Error('countedQuantity cannot be negative');
    const delta = countedQuantity - before.quantity_on_hand;
    const upsertRes = await this._upsertInventory(client, {
      productId,
      warehouseId,
      setOnHandTo: countedQuantity,
      deltaCommitted: 0,
      reorderLevel,
      locationCode: effectiveLocationCode,
    });
    const result = upsertRes.rows[0];
    await this._insertTransaction(client, {
      productId,
      warehouseId,
      transactionType: 'stock_adjustment',
      qtyBefore: before.quantity_on_hand,
      qtyChange: delta,
      qtyAfter: countedQuantity,
      referenceId: referenceId || null,
      referenceType: referenceType || 'adjustment',
      notes,
      locationCode: effectiveLocationCode,
      locationId: location?.id || null,
    });
    return { result, before, delta };
  }

  static async stocktake({ warehouseId, lines, notes, createdBy }) {
    if (!Array.isArray(lines) || lines.length === 0) throw new Error('lines required');
    return db.transaction(async (client) => {
      const sessionRes = await client.query(
        `INSERT INTO stocktake_sessions (warehouse_id, notes, created_by)
         VALUES ($1, $2, $3) RETURNING *`,
        [warehouseId, notes || null, createdBy || null]
      );
      const session = sessionRes.rows[0];
      const outLines = [];

      for (const line of lines) {
        const productId = Number(line.productId);
        const countedQuantity = Number(line.countedQuantity);
        const locationId = line.locationId ? Number(line.locationId) : undefined;
        if (!Number.isFinite(productId) || productId <= 0) throw new Error('Invalid productId');
        if (!Number.isFinite(countedQuantity) || countedQuantity < 0) throw new Error('Invalid countedQuantity');
        const { result, before, delta } = await this._adjustWithClient(client, {
          productId,
          warehouseId,
          countedQuantity,
          notes: line.notes || notes || null,
          reorderLevel: undefined,
          locationCode: null,
          locationId,
          referenceId: session.id,
          referenceType: 'stocktake',
        });

        const lineRes = await client.query(
          `INSERT INTO stocktake_lines (session_id, product_id, warehouse_id, location_id, counted_quantity, previous_on_hand, previous_committed, delta, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING *`,
          [
            session.id,
            productId,
            warehouseId,
            locationId || null,
            countedQuantity,
            before.quantity_on_hand,
            before.quantity_committed,
            delta,
            line.notes || notes || null,
          ]
        );
        outLines.push({ ...lineRes.rows[0], inventory: result });
      }

      return { session, lines: outLines };
    });
  }

  static async listStocktakes({ warehouseId, limit = 50 }) {
    const res = await db.query(
      `SELECT s.id, s.warehouse_id, w.name AS warehouse_name, w.code AS warehouse_code, s.notes, s.created_at, s.created_by,
              COUNT(l.id) AS line_count,
              COALESCE(SUM(l.delta), 0) AS total_delta
         FROM stocktake_sessions s
         JOIN warehouses w ON w.id = s.warehouse_id
         LEFT JOIN stocktake_lines l ON l.session_id = s.id
        WHERE ($1::bigint IS NULL OR s.warehouse_id = $1)
        GROUP BY s.id, w.name, w.code
        ORDER BY s.created_at DESC
        LIMIT $2`,
      [warehouseId || null, limit]
    );
    return res.rows;
  }

  static async getStocktakeLines(sessionId) {
    const res = await db.query(
      `SELECT l.*, p.sku, p.name AS product_name, wl.code AS location_code, wl.name AS location_name
         FROM stocktake_lines l
         JOIN products p ON p.id = l.product_id
         LEFT JOIN warehouse_locations wl ON wl.id = l.location_id
        WHERE l.session_id = $1
        ORDER BY l.id DESC`,
      [sessionId]
    );
    return res.rows;
  }

  static async valuation({ warehouseId, method = 'avg' }) {
    // Note: costs are approximated using products.unit_price as no lot cost exists yet.
    const res = await db.query(
      `SELECT
         pi.product_id,
         pi.warehouse_id,
         pi.quantity_on_hand,
         pi.quantity_committed,
         (pi.quantity_on_hand - pi.quantity_committed) AS quantity_available,
         p.unit_price,
         p.sku,
         p.name AS product_name,
         w.name AS warehouse_name,
         w.code AS warehouse_code
       FROM product_inventory pi
       JOIN products p ON p.id = pi.product_id
       JOIN warehouses w ON w.id = pi.warehouse_id
       WHERE p.is_deleted = false AND w.is_deleted = false
         AND ($1::bigint IS NULL OR pi.warehouse_id = $1)`,
      [warehouseId || null]
    );

    const items = res.rows.map((r) => {
      const unitPrice = Number(r.unit_price || 0);
      const onHand = Number(r.quantity_on_hand || 0);
      // Derive available if not supplied by the query to avoid stale/null values in tests or non-materialized views.
      const available = r.quantity_available !== undefined && r.quantity_available !== null
        ? Number(r.quantity_available)
        : onHand - Number(r.quantity_committed || 0);
      const valueOnHand = unitPrice * onHand;
      const valueAvailable = unitPrice * available;
      return {
        ...r,
        unit_price: unitPrice,
        quantity_available: available,
        value_on_hand: valueOnHand,
        value_available: valueAvailable,
        method,
      };
    });

    const totals = items.reduce((acc, r) => {
      acc.total_value_on_hand += r.value_on_hand;
      acc.total_value_available += r.value_available;
      acc.total_on_hand += Number(r.quantity_on_hand || 0);
      acc.total_available += Number(r.quantity_available || 0);
      return acc;
    }, { total_value_on_hand: 0, total_value_available: 0, total_on_hand: 0, total_available: 0 });

    return { method, items, totals };
  }

  static async alerts({ warehouseId }) {
    const res = await db.query(
      `SELECT
         pi.product_id,
         pi.warehouse_id,
         pi.quantity_on_hand,
         pi.quantity_committed,
         (pi.quantity_on_hand - pi.quantity_committed) AS quantity_available,
         pi.reorder_level,
         p.sku,
         p.name AS product_name,
         w.name AS warehouse_name,
         w.code AS warehouse_code
       FROM product_inventory pi
       JOIN products p ON p.id = pi.product_id
       JOIN warehouses w ON w.id = pi.warehouse_id
       WHERE p.is_deleted = false AND w.is_deleted = false
         AND ($1::bigint IS NULL OR pi.warehouse_id = $1)
         AND ((pi.quantity_on_hand - pi.quantity_committed) <= pi.reorder_level OR (pi.quantity_on_hand - pi.quantity_committed) <= 0)
       ORDER BY (pi.quantity_on_hand - pi.quantity_committed) ASC`,
      [warehouseId || null]
    );
    return res.rows.map((r) => {
      const available = Number(r.quantity_available || 0);
      const severity = available <= 0 ? 'critical' : 'low';
      return { ...r, severity };
    });
  }

  static async reserve({ productId, warehouseId, quantity, referenceType, referenceId, expiresAt, notes, locationId, lotId, lotNumber, idempotencyKey }) {
    if (quantity <= 0) throw new Error('Quantity must be positive');
    return db.transaction(async (client) => {
      let cached;
      if (idempotencyKey) {
        cached = await this._useIdempotency(client, { key: idempotencyKey, endpoint: 'inventory.reserve' });
        if (cached.hit) return cached.response;
      }

      const location = await this._validateLocation(client, warehouseId, locationId);
      const lot = await this._resolveLot(client, {
        productId,
        warehouseId,
        lotId,
        lotNumber,
        allowCreate: false,
      });
      const effectiveLocationCode = location?.code || null;

      // allocation: if no lot requested, try FEFO allocation across lots
      const current = await client.query(
        `SELECT quantity_on_hand, quantity_committed FROM product_inventory WHERE product_id = $1 AND warehouse_id = $2 FOR UPDATE`,
        [productId, warehouseId]
      );
      const before = current.rows[0] || { quantity_on_hand: 0, quantity_committed: 0 };
      const available = before.quantity_on_hand - before.quantity_committed;
      if (available < quantity) throw new Error('Insufficient available stock');

      // If a specific lot was requested, create a single reservation row
      let reservations = [];
      if (lot || lotNumber) {
        await this._upsertInventory(client, {
          productId,
          warehouseId,
          deltaOnHand: 0,
          deltaCommitted: quantity,
        });

        const reservation = await client.query(
          `INSERT INTO inventory_reservations (product_id, warehouse_id, quantity_reserved, reference_type, reference_id, status, expires_at, location_id, lot_id, lot_number)
           VALUES ($1, $2, $3, $4, $5, 'active', $6, $7, $8, $9)
           RETURNING *`,
          [
            productId,
            warehouseId,
            quantity,
            referenceType || null,
            referenceId || null,
            expiresAt || null,
            location?.id || null,
            lot?.id || null,
            lot?.lot_number || lotNumber || null,
          ]
        );

        await this._insertTransaction(client, {
          productId,
          warehouseId,
          transactionType: 'reservation_hold',
          qtyBefore: before.quantity_on_hand,
          qtyChange: 0,
          qtyAfter: before.quantity_on_hand,
          referenceId: reservation.rows[0].id,
          referenceType: referenceType || 'reservation',
          notes: notes || null,
          locationCode: effectiveLocationCode,
          locationId: location?.id || null,
          lotId: lot?.id || null,
          lotNumber: lot?.lot_number || lotNumber || null,
        });
        reservations.push(reservation.rows[0]);
      } else {
        // Auto-allocate by FEFO across lots
        const allocations = await this._allocateByLot(client, { productId, warehouseId, quantity });
        if (!allocations || allocations.totalAllocated < quantity) throw new Error('Insufficient available stock for allocation');

        // Increase committed total once at warehouse-level
        await this._upsertInventory(client, {
          productId,
          warehouseId,
          deltaOnHand: 0,
          deltaCommitted: quantity,
        });

        for (const a of allocations.buckets) {
          const reservation = await client.query(
            `INSERT INTO inventory_reservations (product_id, warehouse_id, quantity_reserved, reference_type, reference_id, status, expires_at, location_id, lot_id, lot_number)
             VALUES ($1, $2, $3, $4, $5, 'active', $6, $7, $8, $9)
             RETURNING *`,
            [
              productId,
              warehouseId,
              a.qty,
              referenceType || null,
              referenceId || null,
              expiresAt || null,
              location?.id || null,
              a.lotId || null,
              a.lotNumber || null,
            ]
          );
          await this._insertTransaction(client, {
            productId,
            warehouseId,
            transactionType: 'reservation_hold',
            qtyBefore: before.quantity_on_hand,
            qtyChange: 0,
            qtyAfter: before.quantity_on_hand,
            referenceId: reservation.rows[0].id,
            referenceType: referenceType || 'reservation',
            notes: notes || null,
            locationCode: effectiveLocationCode,
            locationId: location?.id || null,
            lotId: a.lotId || null,
            lotNumber: a.lotNumber || null,
          });
          reservations.push(reservation.rows[0]);
        }
      }

      const result = { reservations, inventory: { before, available_after: available - quantity } };
      if (idempotencyKey && cached && !cached.hit) {
        await this._persistIdempotency(client, { key: idempotencyKey, statusCode: 200, response: result });
      }
      return result;
    });
  }

  static async _allocateByLot(client, { productId, warehouseId, quantity }) {
    // Bail out clearly if lots table is missing (older schema)
    const tableCheck = await client.query(
      "SELECT to_regclass('public.inventory_lots') AS exists"
    );
    if (!tableCheck.rows[0]?.exists) {
      throw new Error('inventory_lots table not found; run latest migrations');
    }

    // Determine available qty per lot (movement sums minus active reservations)
    const res = await client.query(
      `SELECT
         l.id AS lot_id,
         l.lot_number,
         l.expires_at,
         COALESCE(SUM(im.change_qty),0)::numeric AS qty_movement,
         COALESCE((SELECT SUM(quantity_reserved) FROM inventory_reservations r WHERE r.lot_id = l.id AND r.product_id = $1 AND r.warehouse_id = $2 AND r.status = 'active'),0)::numeric AS qty_reserved
       FROM inventory_lots l
       LEFT JOIN inventory_movements im ON im.lot_id = l.id AND im.product_id = $1 AND im.warehouse_id = $2
       WHERE l.product_id = $1 AND l.warehouse_id = $2
      GROUP BY l.id, l.lot_number, l.expires_at
      ORDER BY l.expires_at NULLS LAST, l.received_at ASC, l.id ASC`,
      [productId, warehouseId]
    );

    const buckets = [];
    let remaining = Number(quantity);
    for (const row of res.rows) {
      const qtyAvailable = Number(row.qty_movement || 0) - Number(row.qty_reserved || 0);
      if (qtyAvailable <= 0) continue;
      const take = Math.min(remaining, qtyAvailable);
      buckets.push({ lotId: row.lot_id, lotNumber: row.lot_number, expiresAt: row.expires_at, qty: take });
      remaining -= take;
      if (remaining <= 0) break;
    }
    return { buckets, totalAllocated: quantity - remaining };
  }

  static async releaseReservation({ reservationId, notes, idempotencyKey }) {
    return db.transaction(async (client) => {
      let cached;
      if (idempotencyKey) {
        cached = await this._useIdempotency(client, { key: idempotencyKey, endpoint: 'inventory.release' });
        if (cached.hit) return cached.response;
      }

      const resv = await client.query('SELECT * FROM inventory_reservations WHERE id = $1 FOR UPDATE', [reservationId]);
      if (!resv.rows.length) throw new Error('Reservation not found');
      const row = resv.rows[0];
      if (row.status !== 'active') return row;

      await this._upsertInventory(client, {
        productId: row.product_id,
        warehouseId: row.warehouse_id,
        deltaOnHand: 0,
        deltaCommitted: -row.quantity_reserved,
      });

      const updated = await client.query(
        `UPDATE inventory_reservations SET status = 'released' WHERE id = $1 RETURNING *`,
        [reservationId]
      );

      await this._insertTransaction(client, {
        productId: row.product_id,
        warehouseId: row.warehouse_id,
        transactionType: 'reservation_release',
        qtyBefore: row.quantity_reserved, // uses reserved qty as context
        qtyChange: 0,
        qtyAfter: row.quantity_reserved,
        referenceId: reservationId,
        referenceType: 'reservation',
        notes: notes || null,
        locationId: row.location_id || null,
        lotId: row.lot_id || null,
        lotNumber: row.lot_number || null,
      });
      const result = updated.rows[0];
      if (idempotencyKey && cached && !cached.hit) {
        await this._persistIdempotency(client, { key: idempotencyKey, statusCode: 200, response: result });
      }
      return result;
    });
  }
}

module.exports = InventoryModel;
