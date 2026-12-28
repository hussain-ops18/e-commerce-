import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects Mongoose to MONGO_URI, or launches an in-memory MongoDB instance
 * in non-production environments when MONGO_URI is omitted.
 */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return { mode: memoryServer ? 'memory' : 'external' };
  }

  const mongoUri = process.env.MONGO_URI?.trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (!mongoUri) {
    if (isProd) {
      throw new Error('MONGO_URI environment variable is required in production.');
    }

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log('Connected to in-memory MongoDB (development fallback)');
    return { mode: 'memory' };
  }

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');
  return { mode: 'external' };
}

/**
 * Gracefully closes Mongoose and stops any active in-memory MongoDB server.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
