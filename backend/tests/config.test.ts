import path from 'path';

describe('Config & Database Initialization', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should resolve backend/.env path regardless of current working directory and load dotenv outside test env', async () => {
    const dotenv = await import('dotenv');
    const configSpy = jest.spyOn(dotenv.default, 'config').mockReturnValue({ parsed: {} });

    process.env.NODE_ENV = 'development';
    delete process.env.JEST_WORKER_ID;

    const { backendEnvPath } = await import('../src/config/env');

    expect(backendEnvPath).toBe(path.resolve(__dirname, '../.env'));
    expect(configSpy).toHaveBeenCalledWith({
      path: backendEnvPath,
      quiet: true,
    });

    configSpy.mockRestore();
  });

  it('getJwtSecret and validateRequiredEnv should throw when required env vars are missing', async () => {
    delete process.env.JWT_SECRET;
    delete process.env.MONGODB_URI;
    const { getJwtSecret, validateRequiredEnv } = await import('../src/config/env');

    expect(() => getJwtSecret()).toThrow('JWT_SECRET environment variable is required.');
    expect(() => validateRequiredEnv()).toThrow(
      'MONGODB_URI environment variable is required to connect to MongoDB Atlas.',
    );

    process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/db';
    expect(() => validateRequiredEnv()).toThrow('JWT_SECRET environment variable is required.');

    process.env.JWT_SECRET = 'configured-secret';
    expect(getJwtSecret()).toBe('configured-secret');
    expect(() => validateRequiredEnv()).not.toThrow();
  });

  it('connectDatabase should throw when MONGODB_URI is missing and connect when set', async () => {
    delete process.env.MONGODB_URI;
    const mongooseModule = await import('mongoose');
    const connectSpy = jest
      .spyOn(mongooseModule.default, 'connect')
      .mockResolvedValue(mongooseModule.default as never);

    const { connectDatabase } = await import('../src/config/database');
    await expect(connectDatabase()).rejects.toThrow(
      'MONGODB_URI environment variable is required to connect to MongoDB Atlas.',
    );
    expect(connectSpy).not.toHaveBeenCalled();

    jest.resetModules();
    process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/db';
    const freshMongoose = await import('mongoose');
    const freshConnectSpy = jest
      .spyOn(freshMongoose.default, 'connect')
      .mockResolvedValue(freshMongoose.default as never);
    const { connectDatabase: connectWithUri } = await import('../src/config/database');
    await connectWithUri();
    expect(freshConnectSpy).toHaveBeenCalledWith(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });

    connectSpy.mockRestore();
    freshConnectSpy.mockRestore();
  });
});
