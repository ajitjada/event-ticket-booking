import mongoose from 'mongoose';
import { getMongoDbUri } from './env';

export async function connectDatabase(): Promise<void> {
  const mongoUri = getMongoDbUri();

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });
}
