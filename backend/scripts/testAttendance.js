// Integration test using temporary uniquely named accounts in configured MongoDB.
// Start the backend before running. Test data is deleted in finally.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Attendance from '../models/Attendance.js';

const suffix = randomBytes(10).toString('hex');
const email = (kind) => `phase6-${kind}-${suffix}@example.com`;
const password = `Test-${randomBytes(16).toString('hex')}`;
const base = process.env.TEST_API_URL || 'http://localhost:5000/api';
let users = [];
async function call(path, method = 'GET', token, body) {
  const r = await fetch(base + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: r.status, body: await r.json() };
}
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const hash = await bcrypt.hash(password, 12);
  for (const [kind, role] of [['admin', 'admin'], ['employee', 'employee'], ['other', 'employee'], ['race', 'employee']]) {
    users.push(await User.create({ employeeId: `P6-${kind}-${suffix}`, fullName: `Temporary ${kind}`, email: email(kind), passwordHash: hash, role, joiningDate: '2020-01-01' }));
  }
  const login = async (kind) => { const r = await call('/auth/login', 'POST', null, { email: email(kind), password }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.data.token; };
  const admin = await login('admin'), employee = await login('employee'), other = await login('other'), race = await login('race');
  assert.equal((await call('/attendance')).status, 401);
  assert.equal((await call('/attendance', 'GET', employee)).status, 403);
  assert.equal((await call('/attendance/my', 'GET', admin)).status, 403);
  assert.equal((await call('/attendance/check-in', 'POST', admin)).status, 403);
  assert.equal((await call('/attendance/check-out', 'PUT', admin)).status, 403);
  assert.equal((await call('/attendance/check-out', 'PUT', employee)).status, 409);
  const checkins = await Promise.all([call('/attendance/check-in', 'POST', employee), call('/attendance/check-in', 'POST', employee)]);
  assert.deepEqual(checkins.map(x => x.status).sort(), [201, 409]);
  const record = checkins.find(x => x.status === 201).body.data.attendance;
  assert.equal(record.employee, String(users[1]._id));
  assert.equal((await call('/attendance/my', 'GET', other)).body.data.records.length, 0);
  assert.equal((await call('/attendance/my', 'GET', employee)).body.data.records.length, 1);
  const overview = await call(`/attendance?date=${record.date}`, 'GET', admin);
  assert.equal(overview.status, 200);
  assert.ok(overview.body.data.rows.find(row => row.employee._id === String(users[1]._id)).attendance);
  assert.equal(overview.body.data.rows.find(row => row.employee._id === String(users[2]._id)).attendance, null);
  assert.equal((await call('/attendance?date=2026-02-30', 'GET', admin)).status, 400);
  const checkouts = await Promise.all([call('/attendance/check-out', 'PUT', employee), call('/attendance/check-out', 'PUT', employee)]);
  assert.deepEqual(checkouts.map(x => x.status).sort(), [200, 409]);
  assert.equal((await call('/attendance/check-in', 'POST', employee)).status, 409);
  assert.equal((await call(`/employees/${users[1]._id}`, 'DELETE', admin)).status, 409);
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const oldDay = yesterday.toISOString().slice(0, 10);
  await Attendance.create({ employee: users[2]._id, date: oldDay, checkIn: new Date(`${oldDay}T23:00:00.000Z`) });
  assert.equal((await call('/attendance/check-in', 'POST', other)).status, 409);
  assert.equal((await call('/attendance/check-out', 'PUT', other)).status, 200);
  assert.equal((await call('/attendance/check-in', 'POST', other)).status, 201);
  // Whichever concurrent operation wins, no orphaned attendance may remain.
  const [raceIn, raceDelete] = await Promise.all([call('/attendance/check-in', 'POST', race), call(`/employees/${users[3]._id}`, 'DELETE', admin)]);
  assert.ok([201, 401].includes(raceIn.status), JSON.stringify(raceIn));
  assert.ok([200, 409].includes(raceDelete.status), JSON.stringify(raceDelete));
  assert.ok(!(await Attendance.exists({ employee: users[3]._id })) || await User.exists({ _id: users[3]._id }));
  console.log('PASS: permissions, check-in/out, concurrent duplicates, history privacy, date validation, overview and delete/check-in race.');
} finally {
  if (mongoose.connection.readyState === 1) {
    await Attendance.deleteMany({ employee: { $in: users.map(user => user._id) } });
    await User.deleteMany({ _id: { $in: users.map(user => user._id) }, email: { $in: ['admin','employee','other','race'].map(email) } });
    await mongoose.disconnect(); console.log('Temporary test data removed.');
  }
}
