const db = require('../src/database/db');
(async ()=>{
  try {
    const r = await db.query("SELECT to_regclass('public.inventory_movements') as movements, to_regclass('public.inventory_reservations') as reservations");
    console.log('tables:', r.rows[0]);
    await db.close();
  } catch (e) { console.error(e); try{await db.close()}catch(_){} }
})();
