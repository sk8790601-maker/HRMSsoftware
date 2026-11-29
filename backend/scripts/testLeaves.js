// Integration test against the running API, using temporary uniquely named users.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Leave from '../models/Leave.js';

const suffix = randomBytes(10).toString('hex');
const email = kind => `phase7-${kind}-${suffix}@example.com`;
const password = `Test-${randomBytes(16).toString('hex')}`;
const base = process.env.TEST_API_URL || 'http://localhost:5000/api';
const users = [];
async function call(path, method = 'GET', token, body) {
  const r = await fetch(base + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: r.status, body: await r.json() };
}
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const hash = await bcrypt.hash(password, 12);
  for (const [kind, role] of [['admin','admin'], ['employee','employee'], ['other','employee'], ['race','employee']]) {
    users.push(await User.create({ employeeId: `P7-${kind}-${suffix}`, fullName: `Temporary ${kind}`, email: email(kind), passwordHash: hash, role, joiningDate: '2020-01-01' }));
  }
  const login = async kind => { const r = await call('/auth/login', 'POST', null, { email: email(kind), password }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.data.token; };
  const admin = await login('admin'), employee = await login('employee'), other = await login('other'), race = await login('race');
  const values = { leaveType: 'Sick Leave', startDate: '2026-05-10', endDate: '2026-05-11', reason: 'Temporary test request' };
  assert.equal((await call('/leaves', 'GET')).status, 401);
  assert.equal((await call('/leaves', 'GET', employee)).status, 403);
  assert.equal((await call('/leaves/my', 'GET', admin)).status, 403);
  assert.equal((await call('/leaves', 'POST', admin, values)).status, 403);
  assert.equal((await call('/leaves', 'POST', employee, { ...values, employee: String(users[2]._id) })).status, 400);
  assert.equal((await call('/leaves', 'POST', employee, { ...values, status: 'Approved' })).status, 400);
  for (const invalid of [{ ...values, endDate: '2026-05-09' }, { ...values, startDate: '2026-02-30' }, { ...values, reason: '  ' }, { ...values, leaveType: 'Other' }]) {
    assert.equal((await call('/leaves', 'POST', employee, invalid)).status, 400);
  }
  const created = await call('/leaves', 'POST', employee, values);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.data.leave.employee, String(users[1]._id));
  assert.equal(created.body.data.leave.status, 'Pending');
  const id = created.body.data.leave._id;
  const second = await call('/leaves', 'POST', employee, { ...values, leaveType: 'Annual Leave' });
  assert.equal(second.status, 201);
  const third = await call('/leaves', 'POST', employee, { ...values, leaveType: 'Casual Leave' });
  assert.equal(third.status, 201);
  assert.equal((await call('/leaves/my', 'GET', other)).body.data.leaves.length, 0);
  assert.equal((await call('/leaves/my', 'GET', employee)).body.data.leaves.length, 3);
  assert.equal((await call(`/leaves/${id}/status`, 'PUT', other, { status: 'Approved' })).status, 403);
  assert.equal((await call(`/leaves/${id}/status`, 'PUT', employee, { status: 'Approved' })).status, 403);
  assert.equal((await call(`/leaves/${id}/status`, 'PUT', admin, { status: 'Pending' })).status, 400);
  assert.equal((await call('/leaves?status=Wrong', 'GET', admin)).status, 400);
  let filtered = await call('/leaves?status=Pending', 'GET', admin);
  assert.ok(filtered.body.data.leaves.some(l => l._id === id && l.employee._id === String(users[1]._id)));
  const decisions = await Promise.all([call(`/leaves/${id}/status`, 'PUT', admin, { status: 'Approved' }), call(`/leaves/${id}/status`, 'PUT', admin, { status: 'Rejected' })]);
  assert.deepEqual(decisions.map(r => r.status).sort(), [200, 409]);
  const finalStatus = decisions.find(r => r.status === 200).body.data.leave.status;
  filtered = await call(`/leaves?status=${finalStatus}`, 'GET', admin);
  assert.ok(filtered.body.data.leaves.some(l => l._id === id));
  const approved = await call(`/leaves/${third.body.data.leave._id}/status`, 'PUT', admin, { status: 'Approved' });
  assert.equal(approved.status, 200); assert.equal(approved.body.data.leave.status, 'Approved');
  const rejected = await call(`/leaves/${second.body.data.leave._id}/status`, 'PUT', admin, { status: 'Rejected' });
  assert.equal(rejected.status, 200); assert.equal(rejected.body.data.leave.status, 'Rejected');
  assert.equal((await call(`/leaves/${id}/status`, 'PUT', admin, { status: 'Approved' })).status, 409);
  assert.equal((await call(`/employees/${users[1]._id}`, 'DELETE', admin)).status, 409);
  const [applyRace, deleteRace] = await Promise.all([call('/leaves', 'POST', race, values), call(`/employees/${users[3]._id}`, 'DELETE', admin)]);
  assert.ok([201, 401].includes(applyRace.status), JSON.stringify(applyRace));
  assert.ok([200, 409].includes(deleteRace.status), JSON.stringify(deleteRace));
  assert.ok(!(await Leave.exists({ employee: users[3]._id })) || await User.exists({ _id: users[3]._id }));
  console.log('PASS: application, dates, privacy, authorization, filters, approve/reject, concurrent decisions and deletion race.');
} finally {
  if (mongoose.connection.readyState === 1) {
    await Leave.deleteMany({ employee: { $in: users.map(user => user._id) } });
    await User.deleteMany({ _id: { $in: users.map(user => user._id) }, email: { $in: ['admin','employee','other','race'].map(email) } });
    await mongoose.disconnect(); console.log('Temporary test data removed.');
  }
}
