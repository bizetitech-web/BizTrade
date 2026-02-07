module.exports = async () => {
  try {
    const db = require('../src/database/db');
    if (db && typeof db.close === 'function') {
      await db.close();
    }
  } catch (err) {
    // swallow teardown errors to avoid masking test results
    console.error('Global teardown close failed', err);
  }
};
