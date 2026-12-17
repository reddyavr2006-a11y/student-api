import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';

const accessSecret = 'auth-route-access-test-secret';
const refreshSecret = 'auth-route-refresh-test-secret';
const userId = '507f1f77bcf86cd799439011';
const email = 'alex@example.com';

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

async function withSecrets(run) {
  const originalAccessSecret = process.env.JWT_SECRET;
  const originalRefreshSecret = process.env.JWT_REFRESH_SECRET;
  process.env.JWT_SECRET = accessSecret;
  process.env.JWT_REFRESH_SECRET = refreshSecret;

  try {
    return await run();
  } finally {
    if (originalAccessSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalAccessSecret;
    }
    if (originalRefreshSecret === undefined) {
      delete process.env.JWT_REFRESH_SECRET;
    } else {
      process.env.JWT_REFRESH_SECRET = originalRefreshSecret;
    }
  }
}

test('registration hashes the password and returns no password data', async () => {
  const originalFindOne = User.findOne;
  const originalCreate = User.create;
  let createdUser;
  User.findOne = async () => null;
  User.create = async (data) => {
    createdUser = data;
    return { _id: userId, name: data.name, email: data.email };
  };

  try {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alex Student', email, password: 'secure-password' });

    assert.equal(response.status, 201);
    assert.equal(response.body.data.name, 'Alex Student');
    assert.equal(response.body.data.email, email);
    assert.equal(Object.hasOwn(response.body.data, 'password'), false);
    assert.notEqual(createdUser.password, 'secure-password');
    assert.equal(await bcrypt.compare('secure-password', createdUser.password), true);
  } finally {
    User.findOne = originalFindOne;
    User.create = originalCreate;
  }
});

test('login issues seven-day access and thirty-day refresh tokens', async () => {
  const originalFindOne = User.findOne;
  const password = 'secure-password';
  const user = {
    _id: userId,
    email,
    password: await bcrypt.hash(password, 4),
    refreshTokenHash: undefined,
    async save() {},
  };
  User.findOne = () => ({
    select(fields) {
      assert.equal(fields, '+password +refreshTokenHash');
      return Promise.resolve(user);
    },
  });

  try {
    await withSecrets(async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email, password });

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);

      const access = jwt.verify(response.body.accessToken, accessSecret);
      const refresh = jwt.verify(response.body.refreshToken, refreshSecret);
      assert.equal(access.type, 'access');
      assert.equal(access.exp - access.iat, 7 * 24 * 60 * 60);
      assert.equal(refresh.type, 'refresh');
      assert.equal(refresh.exp - refresh.iat, 30 * 24 * 60 * 60);
      assert.equal(user.refreshTokenHash, hashToken(response.body.refreshToken));

      const authorized = await request(app)
        .patch('/api/students/not-an-id')
        .send({ name: 'Updated name' })
        .set('Authorization', `Bearer ${response.body.accessToken}`);
      assert.equal(authorized.status, 400);

      const refreshRejectedAsAccess = await request(app)
        .patch('/api/students/not-an-id')
        .send({ name: 'Updated name' })
        .set('Authorization', `Bearer ${response.body.refreshToken}`);
      assert.equal(refreshRejectedAsAccess.status, 401);
    });
  } finally {
    User.findOne = originalFindOne;
  }
});

test('refresh rotates the token and rejects reuse of the previous token', async () => {
  const originalFindById = User.findById;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  const oldRefreshToken = jwt.sign({ id: userId, type: 'refresh' }, refreshSecret, {
    expiresIn: '30d',
  });
  const user = {
    _id: userId,
    email,
    refreshTokenHash: hashToken(oldRefreshToken),
    async save() {},
  };
  User.findById = (id) => ({
    select(fields) {
      assert.equal(id, userId);
      assert.equal(fields, '+refreshTokenHash');
      return Promise.resolve(user);
    },
  });
  User.findOneAndUpdate = async (filter, update) => {
    if (filter.refreshTokenHash !== user.refreshTokenHash) return null;
    user.refreshTokenHash = update.$set.refreshTokenHash;
    return user;
  };

  try {
    await withSecrets(async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: oldRefreshToken });

      assert.equal(response.status, 200);
      assert.notEqual(response.body.refreshToken, oldRefreshToken);
      assert.equal(user.refreshTokenHash, hashToken(response.body.refreshToken));
      assert.equal(jwt.verify(response.body.accessToken, accessSecret).type, 'access');

      const replay = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: oldRefreshToken });
      assert.equal(replay.status, 401);
    });
  } finally {
    User.findById = originalFindById;
    User.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('refresh rejects malformed tokens before looking up an account', async () => {
  const originalFindById = User.findById;
  User.findById = () => {
    throw new Error('Account lookup should not occur for an invalid token');
  };

  try {
    await withSecrets(async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' });

      assert.equal(response.status, 401);
    });
  } finally {
    User.findById = originalFindById;
  }
});
