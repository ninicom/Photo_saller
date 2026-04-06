const request = require('supertest');
const app = require('../src/app');

describe('Backend API Routes Test', () => {
  it('GET /health should return 200 OK', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('status');
  });

  it('GET /api/v1/not-exist should return 404 NOT_FOUND', async () => {
    const res = await request(app).get('/api/v1/not-exist');
    expect(res.statusCode).toBe(404);
    expect(res.body.errors[0].code).toBe('NOT_FOUND');
  });
});
