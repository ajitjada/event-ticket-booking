import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';

process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-tdd';
process.env.JWT_EXPIRES_IN = '1h';

jest.mock('../src/models/user.model', () => ({
  __esModule: true,
  UserModel: {
    findOne: jest.fn(),
    create: jest.fn(),
    findById: jest.fn(),
  },
}));

import app from '../src/app';
import { UserModel } from '../src/models/user.model';

const mockedUserModel = UserModel as unknown as {
  findOne: jest.Mock;
  create: jest.Mock;
  findById: jest.Mock;
};

describe('Authentication API (/api/auth)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('1. should register a new user successfully and return a JWT without password hash', async () => {
      mockedUserModel.findOne.mockResolvedValue(null);
      mockedUserModel.create.mockImplementation(async (payload) => ({
        _id: '507f1f77bcf86cd799439011',
        name: payload.name,
        email: payload.email,
        password: payload.password,
        role: payload.role,
      }));

      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'StrongPassword123!',
      });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toEqual({
        id: '507f1f77bcf86cd799439011',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(response.body.data.user.password).toBeUndefined();
      expect(typeof response.body.data.token).toBe('string');

      const decoded = jwt.verify(
        response.body.data.token,
        process.env.JWT_SECRET as string,
      ) as jwt.JwtPayload;
      expect(decoded.sub).toBe('507f1f77bcf86cd799439011');
      expect(decoded.email).toBe('alice@example.com');
      expect(decoded.role).toBe('user');
    });

    it('13. should ignore role: "admin" in public registration and force role: "user"', async () => {
      mockedUserModel.findOne.mockResolvedValue(null);
      mockedUserModel.create.mockImplementation(async (payload) => ({
        _id: '507f1f77bcf86cd799439019',
        name: payload.name,
        email: payload.email,
        password: payload.password,
        role: payload.role,
      }));

      const response = await request(app).post('/api/auth/register').send({
        name: 'Escalation Attempt',
        email: 'attacker@example.com',
        password: 'StrongPassword123!',
        role: 'admin',
      });

      expect(response.status).toBe(201);
      expect(mockedUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'attacker@example.com',
          role: 'user',
        }),
      );
      expect(response.body.data.user.role).toBe('user');
    });

    it('2. should reject duplicate email registration with 409', async () => {
      mockedUserModel.findOne.mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        email: 'alice@example.com',
      });

      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'StrongPassword123!',
      });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(mockedUserModel.create).not.toHaveBeenCalled();
    });

    it('3. should reject missing required fields with 400', async () => {
      const response = await request(app).post('/api/auth/register').send({
        email: 'alice@example.com',
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(mockedUserModel.findOne).not.toHaveBeenCalled();
    });

    it('4. should reject an invalid email format with 400', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'not-a-valid-email',
        password: 'StrongPassword123!',
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(mockedUserModel.findOne).not.toHaveBeenCalled();
    });

    it('5. should hash passwords using bcrypt before storing', async () => {
      mockedUserModel.findOne.mockResolvedValue(null);
      mockedUserModel.create.mockImplementation(async (payload) => ({
        _id: '507f1f77bcf86cd799439012',
        name: payload.name,
        email: payload.email,
        password: payload.password,
        role: payload.role,
      }));

      const plainPassword = 'MyPlainPassword123!';

      const response = await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: plainPassword,
      });

      expect(response.status).toBe(201);
      expect(mockedUserModel.create).toHaveBeenCalledTimes(1);

      const savedPayload = mockedUserModel.create.mock.calls[0][0];
      expect(savedPayload.password).toBeDefined();
      expect(savedPayload.password).not.toBe(plainPassword);
      expect(savedPayload.password).toMatch(/^\$2[aby]\$/);

      const matches = await bcrypt.compare(plainPassword, savedPayload.password);
      expect(matches).toBe(true);
    });

    it('should return 409 if UserModel.create throws duplicate key error (race condition)', async () => {
      mockedUserModel.findOne.mockResolvedValue(null);
      mockedUserModel.create.mockRejectedValue(
        Object.assign(new Error('E11000 duplicate key'), { code: 11000 }),
      );

      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'StrongPassword123!',
      });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
    });

    it('should validate JWT_SECRET before creating a user in the database', async () => {
      const originalSecret = process.env.JWT_SECRET;
      delete process.env.JWT_SECRET;
      mockedUserModel.findOne.mockResolvedValue(null);
      mockedUserModel.create.mockResolvedValue({ _id: 'should-not-be-called' });

      try {
        const response = await request(app).post('/api/auth/register').send({
          name: 'Alice Johnson',
          email: 'alice@example.com',
          password: 'StrongPassword123!',
        });

        expect(response.status).toBe(500);
        expect(mockedUserModel.create).not.toHaveBeenCalled();
      } finally {
        process.env.JWT_SECRET = originalSecret;
      }
    });
  });

  describe('POST /api/auth/login', () => {
    it('6 & 9. should login with correct credentials and generate a valid JWT without password hash', async () => {
      const passwordHash = await bcrypt.hash('CorrectPass123!', 10);
      const mockSelect = jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439013',
        name: 'Carol Danvers',
        email: 'carol@example.com',
        password: passwordHash,
        role: 'admin',
      });
      mockedUserModel.findOne.mockReturnValue({ select: mockSelect });

      const response = await request(app).post('/api/auth/login').send({
        email: 'Carol@Example.com',
        password: 'CorrectPass123!',
      });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toEqual({
        id: '507f1f77bcf86cd799439013',
        name: 'Carol Danvers',
        email: 'carol@example.com',
        role: 'admin',
      });
      expect(response.body.data.user.password).toBeUndefined();
      expect(typeof response.body.data.token).toBe('string');

      const decoded = jwt.verify(
        response.body.data.token,
        process.env.JWT_SECRET as string,
      ) as jwt.JwtPayload;
      expect(decoded.sub).toBe('507f1f77bcf86cd799439013');
      expect(decoded.email).toBe('carol@example.com');
      expect(decoded.role).toBe('admin');
      expect(typeof decoded.exp).toBe('number');
      expect(typeof decoded.iat).toBe('number');
    });

    it('7. should reject incorrect passwords with 401', async () => {
      const passwordHash = await bcrypt.hash('CorrectPass123!', 10);
      const mockSelect = jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439013',
        name: 'Carol Danvers',
        email: 'carol@example.com',
        password: passwordHash,
        role: 'user',
      });
      mockedUserModel.findOne.mockReturnValue({ select: mockSelect });

      const response = await request(app).post('/api/auth/login').send({
        email: 'carol@example.com',
        password: 'WrongPassword!',
      });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.data).toBeUndefined();
    });

    it('8. should reject login for an unknown email with 401', async () => {
      const mockSelect = jest.fn().mockResolvedValue(null);
      mockedUserModel.findOne.mockReturnValue({ select: mockSelect });

      const response = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'AnyPassword123!',
      });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('3b. should reject missing login fields with 400', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'carol@example.com',
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('4b. should reject invalid email on login with 400', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: 'SomePassword123!',
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/auth/me (Authenticated Profile)', () => {
    it('10. should reject requests without a token with 401', async () => {
      const response = await request(app).get('/api/auth/me');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('11. should reject invalid or expired tokens with 401', async () => {
      const invalidRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');

      expect(invalidRes.status).toBe(401);
      expect(invalidRes.body.success).toBe(false);

      const expiredToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439013', email: 'carol@example.com', role: 'user' },
        process.env.JWT_SECRET as string,
        { expiresIn: '-1s' },
      );

      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.success).toBe(false);
    });

    it('should return authenticated user profile without password when valid JWT is provided', async () => {
      mockedUserModel.findById.mockResolvedValue({
        _id: '507f1f77bcf86cd799439013',
        name: 'Carol Danvers',
        email: 'carol@example.com',
        role: 'user',
      });

      const validToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439013', email: 'carol@example.com', role: 'user' },
        process.env.JWT_SECRET as string,
        { expiresIn: '1h' },
      );

      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toEqual({
        id: '507f1f77bcf86cd799439013',
        name: 'Carol Danvers',
        email: 'carol@example.com',
        role: 'user',
      });
    });

    it('should return 404 when authenticated user no longer exists', async () => {
      mockedUserModel.findById.mockResolvedValue(null);

      const validToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439013', email: 'carol@example.com', role: 'user' },
        process.env.JWT_SECRET as string,
        { expiresIn: '1h' },
      );

      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });
});
