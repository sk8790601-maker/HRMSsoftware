// Integration test: creates uniquely named temporary users, then removes them.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import authRoutes from '../routes/authRoutes.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) throw new Error('Set JWT_SECRET in backend/.env.');
const suffix = randomBytes(12).toString('hex');
const adminEmail = `phase3-admin-${suffix}@example.com`;
const employeeEmail = `phase3-employee-${suffix}@example.com`;
const password = `Test-${randomBytes(15).toString('hex')}`;
const adminId = `TEST-A-${suffix}`;
const employeeId = `TEST-E-${suffix}`;
let server;
try {
  await connectDB();
  await User.init();
  const env = { ...process.env, ADMIN_EMPLOYEE_ID: adminId, ADMIN_NAME: 'Temporary Admin', ADMIN_EMAIL: adminEmail, ADMIN_PASSWORD: password };
  const seed = spawnSync(process.execPath, ['scripts/createAdmin.js'], { cwd: process.cwd(), encoding: 'utf8', env });
  assert.equal(seed.status, 0, `Admin seed failed: ${seed.stderr}`);
  const admin = await User.findOne({ email: adminEmail }).select('+passwordHash');
  assert.equal(admin.role, 'admin');
  assert.notEqual(admin.passwordHash, password);
  assert.equal(await bcrypt.compare(password, admin.passwordHash), true);
  const duplicate = spawnSync(process.execPath, ['scripts/createAdmin.js'], { cwd: process.cwd(), encoding: 'utf8', env });
  assert.notEqual(duplicate.status, 0, 'Duplicate seed must fail');
  const employee = await User.create({ employeeId, fullName: 'Temporary Employee', email: employeeEmail, passwordHash: await bcrypt.hash(password, 12), role: 'employee' });
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  // Test-only endpoint exercises the actual role middleware, not a production API.
  app.get('/test/admin', authenticate, authorize('admin'), (_req, res) => res.json({ success: true }));
  app.use((_err, _req, res, _next) => res.status(500).json({ success: false }));
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(path, { token, body } = {}) {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: await response.json() };
  }
  const adminLogin = await request('/api/auth/login', { body: { email: adminEmail, password } });
  const employeeLogin = await request('/api/auth/login', { body: { email: employeeEmail, password } });
  assert.equal(adminLogin.status, 200); assert.equal(employeeLogin.status, 200);
  assert.equal(adminLogin.body.data.user.role, 'admin'); assert.equal(employeeLogin.body.data.user.role, 'employee');
  assert.equal('passwordHash' in adminLogin.body.data.user, false);
  assert.equal((await request('/api/auth/login', { body: { email: adminEmail, password: 'wrong-password' } })).status, 401);
  assert.equal((await request('/api/auth/login', { body: { email: 'nobody@example.com', password } })).status, 401);
  assert.equal((await request('/api/auth/me')).status, 401);
  assert.equal((await request('/api/auth/me', { token: 'invalid' })).status, 401);
  const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: employee.id, expiresIn: -1, algorithm: 'HS256' });
  assert.equal((await request('/api/auth/me', { token: expired })).status, 401);
  const adminToken = adminLogin.body.data.token; const employeeToken = employeeLogin.body.data.token;
  const me = await request('/api/auth/me', { token: employeeToken });
  assert.equal(me.status, 200); assert.equal(me.body.data.user.email, employeeEmail);
  assert.equal('passwordHash' in me.body.data.user, false);
  assert.equal((await request('/test/admin', { token: adminToken })).status, 200);
  assert.equal((await request('/test/admin', { token: employeeToken })).status, 403);
  await User.updateOne({ _id: employee._id }, { accountStatus: 'inactive' });
  assert.equal((await request('/api/auth/me', { token: employeeToken })).status, 401);
  assert.equal((await request('/api/auth/login', { body: { email: employeeEmail, password } })).status, 401);
  console.log('PASS: seed, duplicates, login, invalid credentials/tokens, me, roles and inactive account.');
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1) {
    await User.deleteMany({ email: { $in: [adminEmail, employeeEmail] }, employeeId: { $in: [adminId, employeeId] } });
    await mongoose.disconnect();
    console.log('Temporary test accounts removed.');
  }
}
