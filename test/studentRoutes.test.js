import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';
import Student from '../models/Student.js';

const testSecret = 'student-route-tests-only';
const studentId = '507f1f77bcf86cd799439011';

async function withAuth(run) {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = testSecret;
  const token = jwt.sign({ id: studentId, type: 'access' }, testSecret);

  try {
    return await run(token);
  } finally {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  }
}

test('PUT replaces omitted optional student fields with defaults', async () => {
  const originalFindById = Student.findById;
  const student = {
    _id: studentId,
    set(replacement) {
      this.replacement = replacement;
    },
    async save() {},
  };
  Student.findById = async () => student;

  try {
    const response = await withAuth((token) => request(app)
      .put(`/api/students/${studentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Alex Student',
        rollNumber: 'R-100',
        email: 'alex@example.com',
        $set: { isActive: false },
        ignored: 'not editable',
      }));

    assert.equal(response.status, 200);
    assert.equal(student.replacement.name, 'Alex Student');
    assert.equal(student.replacement.rollNumber, 'R-100');
    assert.equal(student.replacement.email, 'alex@example.com');
    assert.deepEqual(student.replacement.marks, []);
    assert.ok(student.replacement.enrolledAt instanceof Date);
    assert.equal(student.replacement.isActive, true);
    assert.equal(Object.hasOwn(student.replacement, 'ignored'), false);
  } finally {
    Student.findById = originalFindById;
  }
});

test('DELETE responds with HTTP 200 and a consistent JSON body', async () => {
  const originalFindByIdAndDelete = Student.findByIdAndDelete;
  Student.findByIdAndDelete = async () => ({ _id: studentId });

  try {
    const response = await withAuth((token) => request(app)
      .delete(`/api/students/${studentId}`)
      .set('Authorization', `Bearer ${token}`));

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.id, studentId);
  } finally {
    Student.findByIdAndDelete = originalFindByIdAndDelete;
  }
});

test('student detail reads are public and still validate the ID', async () => {
  const response = await request(app).get('/api/students/not-an-id');
  assert.equal(response.status, 400);
  assert.equal(response.body.message, 'Invalid ID');
});

test('PATCH rejects a non-object or empty update body', async () => {
  await withAuth(async (token) => {
    const response = await request(app)
      .patch(`/api/students/${studentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send(null);

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'At least one editable field is required');
  });
});

test('student writes reject marks outside the allowed score range', async () => {
  await withAuth(async (token) => {
    const response = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Alex Student',
        rollNumber: 'R-100',
        email: 'alex@example.com',
        marks: [{ subject: 'Math', score: 101 }],
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });
});

test('student list rejects invalid pagination and sort parameters', async () => {
  await withAuth(async (token) => {
    const response = await request(app)
      .get('/api/students?page=0&limit=101&order=sideways')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });
});

test('student list searches email and applies validated pagination and sorting', async () => {
  const originalFind = Student.find;
  const originalCountDocuments = Student.countDocuments;
  const calls = {};
  const listQuery = {
    sort(value) {
      calls.sort = value;
      return this;
    },
    skip(value) {
      calls.skip = value;
      return this;
    },
    limit(value) {
      calls.limit = value;
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve([]).then(resolve, reject);
    },
  };
  Student.find = (filter) => {
    calls.filter = filter;
    return listQuery;
  };
  Student.countDocuments = async (filter) => {
    calls.countFilter = filter;
    return 0;
  };

  try {
    const response = await request(app)
      .get('/api/students')
      .query({
        page: 2,
        limit: 5,
        search: 'a.+@example.com',
        sort: 'marks',
        order: 'desc',
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.page, 2);
    assert.equal(response.body.limit, 5);
    assert.equal(response.body.total, 0);
    assert.equal(calls.skip, 5);
    assert.equal(calls.limit, 5);
    assert.deepEqual(calls.sort, { 'marks.score': -1 });
    assert.equal(calls.filter.$or[1].email.$regex, 'a\\.\\+@example\\.com');
    assert.deepEqual(calls.countFilter, calls.filter);
  } finally {
    Student.find = originalFind;
    Student.countDocuments = originalCountDocuments;
  }
});
