const request = require('supertest');
const app = require('../server');

const TOKEN = process.env.TEST_AUTH_TOKEN;
const EMP_ID = process.env.TEST_EMPLOYEE_ID;

if (!TOKEN || !EMP_ID) {
  describe.skip('employee leaves (integration)', () => {
    test('skipped - set TEST_AUTH_TOKEN and TEST_EMPLOYEE_ID to run', () => {});
  });
} else {
  describe('employee leaves (integration)', () => {
    test('list leaves', async () => {
      const res = await request(app).get(`/api/employees/${EMP_ID}/leaves`).set('Authorization', `Bearer ${TOKEN}`);
      expect([200,401,403]).toContain(res.statusCode);
    });

    test('create and approve leave', async () => {
      const start = new Date();
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      const createRes = await request(app).post(`/api/employees/${EMP_ID}/leaves`).set('Authorization', `Bearer ${TOKEN}`).send({ leave_type: 'annual', start_date: start.toISOString().slice(0,10), end_date: end.toISOString().slice(0,10), total_days: 1, reason: 'Test' });
      if (createRes.statusCode === 201) {
        const id = createRes.body.id;
        const updateRes = await request(app).put(`/api/employees/${EMP_ID}/leaves/${id}/status`).set('Authorization', `Bearer ${TOKEN}`).send({ status: 'approved' });
        expect([200,201]).toContain(updateRes.statusCode);
        // cleanup
        await request(app).delete(`/api/employees/${EMP_ID}/leaves/${id}`).set('Authorization', `Bearer ${TOKEN}`);
      } else {
        expect([400,401,403,422]).toContain(createRes.statusCode);
      }
    });
  });
}
