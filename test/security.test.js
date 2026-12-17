import assert from 'node:assert/strict';
import request from 'supertest';

const originalCorsOrigin = process.env.CORS_ORIGIN;
process.env.CORS_ORIGIN = 'https://frontend.example';
const { default: app } = await import('../app.js');
const { default: Student } = await import('../models/Student.js');
if (originalCorsOrigin === undefined) {
  delete process.env.CORS_ORIGIN;
} else {
  process.env.CORS_ORIGIN = originalCorsOrigin;
}

test('CORS allows configured origins and omits headers for untrusted origins', async () => {
  const allowed = await request(app)
    .get('/health')
    .set('Origin', 'https://frontend.example');
  const denied = await request(app)
    .get('/health')
    .set('Origin', 'https://untrusted.example');

  assert.equal(allowed.headers['access-control-allow-origin'], 'https://frontend.example');
  assert.equal(denied.headers['access-control-allow-origin'], undefined);
  assert.equal(allowed.headers['x-content-type-options'], 'nosniff');
  assert.equal(allowed.headers['x-powered-by'], undefined);
});

test('student search rejects object-shaped NoSQL operators', async () => {
  const response = await request(app)
    .get('/api/students?search%5B%24ne%5D=x');

  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
});

test('server errors do not expose internal messages', async () => {
  const originalFind = Student.find;
  const originalConsoleError = console.error;
  Student.find = () => {
    throw new Error('private database connection detail');
  };
  console.error = () => {};

  try {
    const response = await request(app).get('/api/students');
    assert.equal(response.status, 500);
    assert.equal(response.body.message, 'Server error');
    assert.equal(JSON.stringify(response.body).includes('private database connection detail'), false);
  } finally {
    Student.find = originalFind;
    console.error = originalConsoleError;
  }
});

test('registration rejects object-shaped credentials', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({
      name: { $ne: '' },
      email: { $ne: '' },
      password: { $ne: '' },
    });

  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
});
