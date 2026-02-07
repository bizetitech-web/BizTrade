const request = require('supertest');
const app = require('../server');
const db = require('../src/database/db');

const hasCreds = !!(process.env.TEST_LOGIN_EMAIL && process.env.TEST_LOGIN_PASSWORD);
if (!hasCreds) {
  console.warn('Skipping auth login tests: TEST_LOGIN_EMAIL / TEST_LOGIN_PASSWORD not set.');
}

describe('Authentication API', () => {
  beforeAll(async () => {
    // Setup test database
  });

  afterAll(async () => {
    await db.close();
  });

  (hasCreds ? describe : describe.skip)('POST /api/auth/login', () => {
    const email = process.env.TEST_LOGIN_EMAIL || 'admin@importexport.com';
    const password = process.env.TEST_LOGIN_PASSWORD || 'Admin123!';

    it('should login with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email, password });
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('user');
    });

    it('should fail with invalid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'wrong@email.com',
          password: 'wrongpassword'
        });
      
      expect(response.status).toBe(401);
    });
  });
});