/*
 * Smoke test for inventory receive/reserve/issue/transfer with/without lot/location.
 * Uses the real database (env-configured) and the Express app via supertest.
 */
const request = require('supertest');
const db = require('../src/database/db');
const app = require('../server');

async function ensureWarehouse(countNeeded = 2) {
  const { rows } = await db.query('SELECT id, name FROM warehouses ORDER BY id ASC');
  if (rows.length >= countNeeded) return rows.slice(0, countNeeded);
  const toCreate = countNeeded - rows.length;
  const created = [];
  for (let i = 0; i < toCreate; i++) {
    const name = `Smoke Warehouse ${Date.now()}-${i}`;
    const res = await db.query(
      "INSERT INTO warehouses (name, code, address, is_active) VALUES ($1, $2, $3, true) RETURNING id, name",
      [name, `SMK-${rows.length + i + 1}`, 'Smoke generated']
    );
    created.push(res.rows[0]);
  }
  return [...rows, ...created].slice(0, countNeeded);
}

async function ensureLocation(warehouseId) {
  const { rows } = await db.query(
    'SELECT id, code FROM warehouse_locations WHERE warehouse_id = $1 ORDER BY id ASC LIMIT 1',
    [warehouseId]
  );
  if (rows.length) return rows[0];
  const res = await db.query(
    "INSERT INTO warehouse_locations (warehouse_id, code, name, is_active) VALUES ($1, 'SMK-L1', 'Smoke Location', true) RETURNING id, code",
    [warehouseId]
  );
  return res.rows[0];
}

async function getAnyProduct() {
  const { rows } = await db.query('SELECT id, name FROM products ORDER BY id ASC LIMIT 1');
  if (!rows.length) throw new Error('No products found; seed data missing');
  return rows[0];
}

async function main() {
  const product = await getAnyProduct();
  const [wh1, wh2] = await ensureWarehouse(2);
  const loc1 = await ensureLocation(wh1.id);

  const lotNumberExplicit = `SMOKE-LOT-${Date.now()}`;
  const keys = {
    receiveNoLot: `smoke-receive-nolot-${Date.now()}`,
    receiveWithLot: `smoke-receive-lot-${Date.now()}`,
    reserveAuto: `smoke-reserve-auto-${Date.now()}`,
    reserveExplicit: `smoke-reserve-explicit-${Date.now()}`,
    issue: `smoke-issue-${Date.now()}`,
    transfer: `smoke-transfer-${Date.now()}`,
  };

  // 1) Receive without explicit lot/location
  const recv1 = await request(app)
    .post('/api/inventory/receive')
    .send({
      productId: product.id,
      warehouseId: wh1.id,
      quantity: 5,
      referenceType: 'smoke',
      referenceId: 7001,
      idempotencyKey: keys.receiveNoLot,
    });
  console.log('Receive (no lot/location) status:', recv1.status, 'body:', recv1.body);

  // 2) Receive with explicit lot/location
  const recv2 = await request(app)
    .post('/api/inventory/receive')
    .send({
      productId: product.id,
      warehouseId: wh1.id,
      quantity: 3,
      referenceType: 'smoke',
      referenceId: 7002,
      lotNumber: lotNumberExplicit,
      locationId: Number(loc1.id),
      idempotencyKey: keys.receiveWithLot,
    });
  console.log('Receive (with lot/location) status:', recv2.status, 'body:', recv2.body);

  const explicitLotId = recv2.body?.lot?.id || recv2.body?.inventory?.lot?.id || null;

  // 3) Reserve without explicit lot (FEFO)
  const resvAuto = await request(app)
    .post('/api/inventory/reserve')
    .send({
      productId: product.id,
      warehouseId: wh1.id,
      quantity: 2,
      referenceType: 'order',
      referenceId: 4242,
      idempotencyKey: keys.reserveAuto,
    });
  console.log('Reserve (auto FEFO) status:', resvAuto.status, 'body:', resvAuto.body);

  // 4) Reserve with explicit lot
  const resvExplicit = await request(app)
    .post('/api/inventory/reserve')
    .send({
      productId: product.id,
      warehouseId: wh1.id,
      quantity: 1,
      lotId: explicitLotId,
      referenceType: 'order',
      referenceId: 4243,
      idempotencyKey: keys.reserveExplicit,
    });
  console.log('Reserve (explicit lot) status:', resvExplicit.status, 'body:', resvExplicit.body);

  // 5) Issue against explicit lot
  const issue = await request(app)
    .post('/api/inventory/issue')
    .send({
      productId: product.id,
      warehouseId: wh1.id,
      quantity: 1,
      lotId: explicitLotId,
      idempotencyKey: keys.issue,
      referenceType: 'ship',
      referenceId: 9001,
    });
  console.log('Issue (explicit lot) status:', issue.status, 'body:', issue.body);

  // 6) Transfer quantity to second warehouse (lot sticks)
  const transfer = await request(app)
    .post('/api/inventory/transfer')
    .send({
      productId: product.id,
      fromWarehouseId: wh1.id,
      toWarehouseId: wh2.id,
      quantity: 1,
      lotNumber: lotNumberExplicit,
      idempotencyKey: keys.transfer,
      notes: 'smoke-transfer',
    });
  console.log('Transfer status:', transfer.status, 'body:', transfer.body);

  // Fetch list + summary
  const list = await request(app).get('/api/inventory').query({ warehouseId: wh1.id, page: 1, limit: 10 });
  const summary = await request(app).get('/api/inventory/summary');
  console.log('Inventory list (w1) status:', list.status);
  console.dir(list.body, { depth: 3 });
  console.log('Summary status:', summary.status, 'summary:', summary.body);

  // Direct table checks for reservations and movements
  const reservations = await db.query(
    'SELECT id, product_id, warehouse_id, quantity_reserved, status, lot_id, lot_number, location_id, created_at FROM inventory_reservations ORDER BY id DESC LIMIT 5'
  );
  console.log('Reservations (latest 5):', reservations.rows);

  const movements = await db.query(
    'SELECT id, movement_type, change_qty, product_id, warehouse_id, lot_id, lot_number, location_id, qty_before, qty_after, created_at FROM inventory_movements ORDER BY id DESC LIMIT 10'
  );
  console.log('Movements (latest 10):', movements.rows);

  await db.pool.end?.();
}

main()
  .then(() => {
    console.log('Smoke run completed');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Smoke run failed', err);
    process.exit(1);
  });
