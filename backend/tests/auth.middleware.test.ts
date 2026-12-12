import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';

process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-tdd';
process.env.JWT_EXPIRES_IN = '1h';

import { authenticate, authorizeRoles } from '../src/middleware/auth.middleware';
import { errorHandler } from '../src/middleware/error.middleware';

function createProtectedTestApp() {
  const testApp = express();
  testApp.use(express.json());

  testApp.get(
    '/protected/user',
    authenticate,
    authorizeRoles('user', 'admin'),
    (req: Request, res: Response) => {
      res.status(200).json({ success: true, user: req.user });
    },
  );

  testApp.get(
    '/protected/admin',
    authenticate,
    authorizeRoles('admin'),
    (req: Request, res: Response) => {
      res.status(200).json({ success: true, user: req.user });
    },
  );

  testApp.use(errorHandler);
  return testApp;
}

describe('JWT Authentication & Role Authorization Middleware', () => {
  const testApp = createProtectedTestApp();

  it('10. should reject requests without Authorization Bearer token', async () => {
    const resNoHeader = await request(testApp).get('/protected/user');
    expect(resNoHeader.status).toBe(401);
    expect(resNoHeader.body.success).toBe(false);

    const resWrongScheme = await request(testApp)
      .get('/protected/user')
      .set('Authorization', 'Basic abc123');
    expect(resWrongScheme.status).toBe(401);
    expect(resWrongScheme.body.success).toBe(false);
  });

  it('11. should reject tokens signed with wrong secret or expired tokens', async () => {
    const wrongSecretToken = jwt.sign(
      { sub: 'u1', email: 'a@example.com', role: 'user' },
      'wrong-secret',
      { expiresIn: '1h' },
    );

    const resWrongSecret = await request(testApp)
      .get('/protected/user')
      .set('Authorization', `Bearer ${wrongSecretToken}`);
    expect(resWrongSecret.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: 'u1', email: 'a@example.com', role: 'user' },
      process.env.JWT_SECRET as string,
      { expiresIn: '-10s' },
    );

    const resExpired = await request(testApp)
      .get('/protected/user')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(resExpired.status).toBe(401);
  });

  it('12. should allow authorized roles and reject unauthorized roles with 403', async () => {
    const userToken = jwt.sign(
      { sub: 'user-1', email: 'user@example.com', role: 'user' },
      process.env.JWT_SECRET as string,
      { expiresIn: '1h' },
    );

    const adminToken = jwt.sign(
      { sub: 'admin-1', email: 'admin@example.com', role: 'admin' },
      process.env.JWT_SECRET as string,
      { expiresIn: '1h' },
    );

    const userAccessToUserRoute = await request(testApp)
      .get('/protected/user')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userAccessToUserRoute.status).toBe(200);
    expect(userAccessToUserRoute.body.user.role).toBe('user');

    const userAccessToAdminRoute = await request(testApp)
      .get('/protected/admin')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userAccessToAdminRoute.status).toBe(403);
    expect(userAccessToAdminRoute.body.success).toBe(false);

    const adminAccessToAdminRoute = await request(testApp)
      .get('/protected/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAccessToAdminRoute.status).toBe(200);
    expect(adminAccessToAdminRoute.body.user.role).toBe('admin');
  });
});
