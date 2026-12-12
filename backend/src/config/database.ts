import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI environment variable is required to connect to MongoDB Atlas.');
  }

  await mongoose.connect(env.mongodbUri);
}
