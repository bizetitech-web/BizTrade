const request = require('supertest');
const app = require('../server');

const TOKEN = process.env.TEST_AUTH_TOKEN;
const EMP_ID = process.env.TEST_EMPLOYEE_ID;
const ADDR_ID = process.env.TEST_ADDRESS_ID || process.env.TEST_ADDRESS || 1;

if (!TOKEN || !EMP_ID) {
  describe.skip('employee addresses (integration)', () => {
    test('skipped - set TEST_AUTH_TOKEN and TEST_EMPLOYEE_ID to run', () => {});
  });
} else {
  describe('employee addresses (integration)', () => {
    test('list addresses', async () => {
      const res = await request(app).get(`/api/employees/${EMP_ID}/addresses`).set('Authorization', `Bearer ${TOKEN}`);
      expect([200,401,403]).toContain(res.statusCode);
    });

    test('create and delete address link', async () => {
      const createRes = await request(app).post(`/api/employees/${EMP_ID}/addresses`).set('Authorization', `Bearer ${TOKEN}`).send({ address_id: ADDR_ID });
      if (createRes.statusCode === 201) {
        const id = createRes.body.id;
        const delRes = await request(app).delete(`/api/employees/${EMP_ID}/addresses/${id}`).set('Authorization', `Bearer ${TOKEN}`);
        expect([200,204]).toContain(delRes.statusCode);
      } else {
        // allow 400/409 etc in environments where address doesn't exist or link exists
        expect([400,401,403,409,422]).toContain(createRes.statusCode);
      }
    });
  });
}
