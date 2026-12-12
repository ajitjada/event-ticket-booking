import dotenv from 'dotenv';

dotenv.config({ quiet: true });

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
