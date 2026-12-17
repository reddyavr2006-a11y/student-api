import mongoose from 'mongoose';

let connectionPromise;

export async function connectDB() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required');
  }
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectionPromise) return connectionPromise;

  const attempt = mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  }).then(() => mongoose.connection);
  connectionPromise = attempt.finally(() => {
    connectionPromise = undefined;
  });
  return connectionPromise;
}
