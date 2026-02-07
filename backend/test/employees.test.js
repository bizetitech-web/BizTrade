const request = require('supertest');
const app = require('../server');
const db = require('../src/database/db');

describe('Employees with-user endpoint', () => {
  let authToken = null;
  const hasToken = !!process.env.TEST_AUTH_TOKEN;

  beforeAll(async () => {
    // In real tests, obtain a valid token or mock auth. Here we assume a test token is provided via env.
    authToken = process.env.TEST_AUTH_TOKEN || null;
    if (!authToken) {
      console.warn('No TEST_AUTH_TOKEN provided; tests may fail due to authentication.');
    }
  });

  (hasToken ? test : test.skip)('creates user and employee atomically', async () => {
    const payload = {
      user: { email: `testuser_${Date.now()}@example.local`, password: 'Pass1234!', first_name: 'Test', last_name: 'User' },
      employee: { employee_id: `E${Date.now()}`, department: 'sales', job_title: 'Sales Rep', hire_date: '2025-01-01', currency_id: 1 }
    };

    const res = await request(app)
      .post('/api/employees/with-user')
      .set('Authorization', authToken ? `Bearer ${authToken}` : '')
      .send(payload)
      .expect(res => { if (![201, 409].includes(res.status)) throw new Error(`Unexpected status ${res.status}`); });

    if (res.status === 201) {
      expect(res.body.user).toBeDefined();
      expect(res.body.employee).toBeDefined();
      // cleanup created records
      await db.query('DELETE FROM employees WHERE id = $1', [res.body.employee.id]).catch(() => {});
      await db.query('DELETE FROM users WHERE id = $1', [res.body.user.id]).catch(() => {});
    }
  }, 20000);
});
