import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-tdd';
process.env.JWT_EXPIRES_IN = '1h';

import { authenticate, authorizeRoles } from '../src/middleware/auth.middleware';
import { errorHandler } from '../src/middleware/error.middleware';
import { UserModel } from '../src/models/user.model';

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

  it('should reject empty Bearer token and invalid JWT payload shape with 401', async () => {
    const emptyBearer = await request(testApp)
      .get('/protected/user')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);

    const invalidPayloadToken = jwt.sign(
      { sub: 'u1', email: 'user@example.com', role: 'superadmin' },
      process.env.JWT_SECRET as string,
      { expiresIn: '1h' },
    );
    const invalidPayloadRes = await request(testApp)
      .get('/protected/user')
      .set('Authorization', `Bearer ${invalidPayloadToken}`);
    expect(invalidPayloadRes.status).toBe(401);
  });

  it('authorizeRoles should forward 401 when req.user is missing', () => {
    const req = {} as Request;
    const res = {} as Response;
    const next = jest.fn();

    authorizeRoles('admin')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(401);
  });

  describe('Authoritative MongoDB Role Resolution', () => {
    const originalReadyState = mongoose.connection.readyState;

    afterEach(() => {
      jest.restoreAllMocks();
      Object.defineProperty(mongoose.connection, 'readyState', {
        value: originalReadyState,
        configurable: true,
      });
    });

    it('should allow admin access when DB role is promoted to admin even if JWT still carries user role', async () => {
      Object.defineProperty(mongoose.connection, 'readyState', {
        value: 1,
        configurable: true,
      });

      const selectMock = jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        email: 'ajit1@gmail.com',
        role: 'admin',
      });
      jest.spyOn(UserModel, 'findById').mockReturnValue({ select: selectMock } as never);

      const staleUserJwt = jwt.sign(
        { sub: '507f1f77bcf86cd799439011', email: 'ajit1@gmail.com', role: 'user' },
        process.env.JWT_SECRET as string,
        { expiresIn: '1h' },
      );

      const res = await request(testApp)
        .get('/protected/admin')
        .set('Authorization', `Bearer ${staleUserJwt}`);

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe('admin');
    });

    it('should deny admin access (403) when DB role is user even if JWT carries stale admin role', async () => {
      Object.defineProperty(mongoose.connection, 'readyState', {
        value: 1,
        configurable: true,
      });

      const selectMock = jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439012',
        email: 'demoted@example.com',
        role: 'user',
      });
      jest.spyOn(UserModel, 'findById').mockReturnValue({ select: selectMock } as never);

      const staleAdminJwt = jwt.sign(
        { sub: '507f1f77bcf86cd799439012', email: 'demoted@example.com', role: 'admin' },
        process.env.JWT_SECRET as string,
        { expiresIn: '1h' },
      );

      const res = await request(testApp)
        .get('/protected/admin')
        .set('Authorization', `Bearer ${staleAdminJwt}`);

      expect(res.status).toBe(403);
    });

    it('should reject with 401 when user no longer exists in DB', async () => {
      Object.defineProperty(mongoose.connection, 'readyState', {
        value: 1,
        configurable: true,
      });

      const selectMock = jest.fn().mockResolvedValue(null);
      jest.spyOn(UserModel, 'findById').mockReturnValue({ select: selectMock } as never);

      const validToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439013', email: 'deleted@example.com', role: 'admin' },
        process.env.JWT_SECRET as string,
        { expiresIn: '1h' },
      );

      const res = await request(testApp)
        .get('/protected/admin')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(401);
    });
  });
});
