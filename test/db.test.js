import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDB } from '../db.js';

test('concurrent requests share one MongoDB connection attempt', async () => {
  const originalUri = process.env.MONGO_URI;
  const originalConnect = mongoose.connect;
  let resolveConnection;
  let connectCalls = 0;

  process.env.MONGO_URI = 'mongodb://localhost/student_api_test';
  mongoose.connect = () => {
    connectCalls += 1;
    return new Promise((resolve) => {
      resolveConnection = resolve;
    });
  };

  try {
    const first = connectDB();
    const second = connectDB();

    assert.equal(connectCalls, 1);
    resolveConnection(mongoose);

    const [firstConnection, secondConnection] = await Promise.all([first, second]);
    assert.equal(firstConnection, mongoose.connection);
    assert.equal(secondConnection, mongoose.connection);
  } finally {
    mongoose.connect = originalConnect;
    if (originalUri === undefined) {
      delete process.env.MONGO_URI;
    } else {
      process.env.MONGO_URI = originalUri;
    }
  }
});

test('failed connection attempts can be retried', async () => {
  const originalUri = process.env.MONGO_URI;
  const originalConnect = mongoose.connect;
  let connectCalls = 0;

  process.env.MONGO_URI = 'mongodb://localhost/student_api_test';
  mongoose.connect = () => {
    connectCalls += 1;
    return connectCalls === 1
      ? Promise.reject(new Error('connection failed'))
      : Promise.resolve(mongoose);
  };

  try {
    await assert.rejects(connectDB(), /connection failed/);
    await connectDB();
    assert.equal(connectCalls, 2);
  } finally {
    mongoose.connect = originalConnect;
    if (originalUri === undefined) {
      delete process.env.MONGO_URI;
    } else {
      process.env.MONGO_URI = originalUri;
    }
  }
});
