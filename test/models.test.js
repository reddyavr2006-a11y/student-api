import assert from 'node:assert/strict';
import Student from '../models/Student.js';
import User from '../models/User.js';

test('student model applies defaults, normalization, and timestamps', async () => {
  const student = new Student({
    name: '  Alex Student  ',
    rollNumber: 'R-100',
    email: 'ALEX@EXAMPLE.COM ',
  });

  assert.equal(student.name, 'Alex Student');
  assert.equal(student.email, 'alex@example.com');
  assert.deepEqual(student.marks, []);
  assert.ok(student.enrolledAt instanceof Date);
  assert.equal(student.isActive, true);
  assert.equal(Student.schema.options.timestamps, true);
  await student.validate();
});

test('student model rejects scores outside the allowed range', async () => {
  const student = new Student({
    name: 'Alex Student',
    rollNumber: 'R-100',
    email: 'alex@example.com',
    marks: [{ subject: 'Math', score: 101 }],
  });

  await assert.rejects(student.validate(), (error) => {
    assert.ok(error.errors['marks.0.score']);
    return true;
  });
});

test('user model requires name and email and excludes password by default', async () => {
  const user = new User({
    name: '  Alex Student  ',
    email: 'ALEX@EXAMPLE.COM ',
    password: 'hashed-password',
  });

  assert.equal(user.name, 'Alex Student');
  assert.equal(user.email, 'alex@example.com');
  assert.equal(User.schema.path('password').options.select, false);
  await user.validate();

  const invalidUser = new User({ password: 'hashed-password' });
  await assert.rejects(invalidUser.validate(), (error) => {
    assert.ok(error.errors.name);
    assert.ok(error.errors.email);
    return true;
  });
});
