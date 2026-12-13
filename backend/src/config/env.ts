import dotenv from 'dotenv';
import path from 'path';

export const backendEnvPath = path.resolve(__dirname, '../../.env');

if (process.env.NODE_ENV !== 'test' && !process.env.JEST_WORKER_ID) {
  dotenv.config({ path: backendEnvPath, quiet: true });
}

export interface EnvConfig {
  port: number;
  nodeEnv: string;
  corsOrigin: string;
  mongodbUri: string | undefined;
  jwtSecret: string | undefined;
  jwtExpiresIn: string;
}

const parsedPort = Number(process.env.PORT);

export const env: EnvConfig = {
  port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
};

export function getMongoDbUri(): string {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required to connect to MongoDB Atlas.');
  }
  return uri;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }
  return secret;
}

export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN?.trim() || env.jwtExpiresIn || '1d';
}

export function validateRequiredEnv(): void {
  getMongoDbUri();
  getJwtSecret();
}
