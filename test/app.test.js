import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';

test('health endpoint reports database status', async () => {
  const response = await request(app).get('/health');
  assert.ok(response.status === 200 || response.status === 503);
  assert.equal(typeof response.body.status, 'string');
});

test('unknown routes return 404', async () => {
  const response = await request(app).get('/does-not-exist');
  assert.equal(response.status, 404);
  assert.equal(response.body.success, false);
});

test('student write routes require authentication', async () => {
  const response = await request(app)
    .post('/api/students')
    .send({ name: 'Alex', rollNumber: 'R-100', email: 'alex@example.com' });
  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
});

test('registration rejects short credentials', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name: 'A', email: 'not-an-email', password: 'short' });
  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
});
