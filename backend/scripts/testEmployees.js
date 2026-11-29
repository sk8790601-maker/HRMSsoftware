// Integration test against the running API. Creates uniquely named temporary
// accounts and an attendance record in the configured DB; cleans them up.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Attendance from '../models/Attendance.js';

const suffix = randomBytes(10).toString('hex');
const adminEmail = `phase5-admin-${suffix}@example.com`;
const employeeEmail = `phase5-employee-${suffix}@example.com`;
const adminId = `P5-A-${suffix}`;
const employeeId = `P5-E-${suffix}`;
const password = `Test-${randomBytes(15).toString('hex')}`;
const base = process.env.TEST_API_URL || 'http://localhost:5000/api';
let employeeDbId;
async function call(path, method = 'GET', token, body) {
  const response = await fetch(base + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json() };
}
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const admin = await User.create({ employeeId: adminId, fullName: 'Temporary Test Admin', email: adminEmail, passwordHash: await bcrypt.hash(password, 12), role: 'admin' });
  const login = await call('/auth/login', 'POST', null, { email: adminEmail, password });
  assert.equal(login.status, 200); const token = login.body.data.token;
  assert.equal((await call('/employees')).status, 401);
  const values = { employeeId, fullName: 'Temporary Test Employee', email: employeeEmail, phone: '+91 98765 43210', department: `Test Dept ${suffix}`, designation: 'Tester', joiningDate: '2026-11-28', salary: 100, accountStatus: 'active', password };
  const created = await call('/employees', 'POST', token, values);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  employeeDbId = created.body.data.employee._id;
  assert.equal('passwordHash' in created.body.data.employee, false);
  const employeeLogin = await call('/auth/login', 'POST', null, { email: employeeEmail, password });
  assert.equal(employeeLogin.status, 200);
  const employeeToken = employeeLogin.body.data.token;
  for (const method of ['GET','POST','PUT','DELETE']) {
    const path = ['PUT','DELETE'].includes(method) ? `/employees/${employeeDbId}` : '/employees';
    assert.equal((await call(path, method, employeeToken, ['POST','PUT'].includes(method) ? values : undefined)).status, 403);
  }
  assert.equal((await call('/employees', 'POST', token, { ...values, employeeId: `NEW-${suffix}` })).status, 409);
  assert.equal((await call('/employees', 'POST', token, { ...values, email: `other-${suffix}@example.com` })).status, 409);
  assert.equal((await call('/employees', 'POST', token, { ...values, role: 'admin' })).status, 400);
  assert.equal((await call('/employees', 'POST', token, { ...values, joiningDate: '2026-02-30' })).status, 400);
  let result = await call(`/employees?search=${encodeURIComponent(employeeEmail)}&department=${encodeURIComponent(values.department)}`, 'GET', token);
  assert.equal(result.status, 200); assert.equal(result.body.data.employees.length, 1);
  assert.equal(result.body.data.employees[0]._id, employeeDbId);
  assert.ok(result.body.data.departments.includes(values.department));
  assert.equal((await call(`/employees/${employeeDbId}`, 'GET', token)).status, 200);
  assert.equal((await call(`/employees/${admin._id}`, 'DELETE', token)).status, 404);
  const { password: _, ...update } = values;
  result = await call(`/employees/${employeeDbId}`, 'PUT', token, { ...update, designation: 'Senior Tester', accountStatus: 'inactive' });
  assert.equal(result.status, 200); assert.equal(result.body.data.employee.designation, 'Senior Tester');
  assert.equal((await call('/auth/me', 'GET', employeeToken)).status, 401);
  const now = new Date();
  await Attendance.create({ employee: employeeDbId, date: now.toISOString().slice(0, 10), checkIn: now });
  assert.equal((await call(`/employees/${employeeDbId}`, 'DELETE', token)).status, 409);
  await Attendance.deleteMany({ employee: employeeDbId });
  assert.equal((await call(`/employees/${employeeDbId}`, 'DELETE', token)).status, 200);
  assert.equal((await call(`/employees/${employeeDbId}`, 'GET', token)).status, 404);
  console.log('PASS: create, list, search, filter, read, update, delete, validation, duplicates, admin-only access, deactivation and history protection.');
} finally {
  if (mongoose.connection.readyState === 1) {
    if (employeeDbId) await Attendance.deleteMany({ employee: employeeDbId });
    await User.deleteMany({ email: { $in: [adminEmail, employeeEmail] }, employeeId: { $in: [adminId, employeeId] } });
    await mongoose.disconnect();
    console.log('Temporary test data removed.');
  }
}
