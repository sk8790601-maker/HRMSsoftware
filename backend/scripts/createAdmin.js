import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

async function createAdmin() {
  const { ADMIN_EMPLOYEE_ID, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMPLOYEE_ID?.trim() || !ADMIN_NAME?.trim() || !ADMIN_EMAIL?.trim() ||
      !ADMIN_PASSWORD || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') < 12 ||
      Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
    throw new Error('Set ADMIN_EMPLOYEE_ID, ADMIN_NAME, ADMIN_EMAIL and an ADMIN_PASSWORD of 12–72 UTF-8 bytes.');
  }
  await connectDB();
  await User.init();
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  const admin = new User({
    employeeId: ADMIN_EMPLOYEE_ID,
    fullName: ADMIN_NAME,
    email: ADMIN_EMAIL,
    passwordHash,
    role: 'admin',
    accountStatus: 'active',
  });
  await admin.save();
  console.log('Admin account created.');
}

try {
  await createAdmin();
} catch (error) {
  if (error.code === 11000) console.error('An account with that email or employee ID already exists.');
  else if (error.name === 'ValidationError') console.error('Invalid admin data. Check the email and field values.');
  else if (error.message.startsWith('Set ADMIN_')) console.error(error.message);
  else console.error('Admin creation failed. Check MongoDB connectivity and configuration.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
