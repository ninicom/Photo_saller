const request = require('supertest');
const app = require('../src/app'); // Assuming express app is available from app.js

describe('Backend API Status', () => {
  it('GET /health should return 200 OK', async () => {
    // If the server exports app without listening, this works cleanly:
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('status');
  });
});
