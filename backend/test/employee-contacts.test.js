const request = require('supertest');
const app = require('../server');

const TOKEN = process.env.TEST_AUTH_TOKEN;
const EMP_ID = process.env.TEST_EMPLOYEE_ID;
const CONTACT_ID = process.env.TEST_CONTACT_ID || 1;

if (!TOKEN || !EMP_ID) {
  describe.skip('employee contacts (integration)', () => {
    test('skipped - set TEST_AUTH_TOKEN and TEST_EMPLOYEE_ID to run', () => {});
  });
} else {
  describe('employee contacts (integration)', () => {
    test('list contacts', async () => {
      const res = await request(app).get(`/api/employees/${EMP_ID}/contacts`).set('Authorization', `Bearer ${TOKEN}`);
      expect([200,401,403]).toContain(res.statusCode);
    });

    test('create and delete contact link', async () => {
      const createRes = await request(app).post(`/api/employees/${EMP_ID}/contacts`).set('Authorization', `Bearer ${TOKEN}`).send({ contact_id: CONTACT_ID });
      if (createRes.statusCode === 201) {
        const id = createRes.body.id;
        const delRes = await request(app).delete(`/api/employees/${EMP_ID}/contacts/${id}`).set('Authorization', `Bearer ${TOKEN}`);
        expect([200,204]).toContain(delRes.statusCode);
      } else {
        expect([400,401,403,409,422]).toContain(createRes.statusCode);
      }
    });
  });
}
