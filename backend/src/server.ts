import app from './app';
import { connectDatabase } from './config/database';
import { env } from './config/env';

async function startServer(): Promise<void> {
  if (env.mongodbUri) {
    await connectDatabase();
    console.log('Connected to MongoDB Atlas.');
  } else {
    console.warn('MONGODB_URI is not set. Starting server without database connection.');
  }

  app.listen(env.port, () => {
    console.log(`Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
