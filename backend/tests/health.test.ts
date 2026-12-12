import request from 'supertest';
import app from '../src/app';

describe('Health Check API', () => {
  it('GET /api/health should return 200 and service health metadata', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        success: true,
        status: 'ok',
        service: 'event-ticket-booking-api',
      }),
    );
    expect(typeof response.body.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
    expect(typeof response.body.uptime).toBe('number');
  });

  it('GET /api/unknown-route should return 404 from centralized not-found handler', async () => {
    const response = await request(app).get('/api/unknown-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'Route not found: GET /api/unknown-route',
    });
  });
});
