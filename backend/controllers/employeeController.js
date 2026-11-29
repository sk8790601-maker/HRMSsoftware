import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Attendance from '../models/Attendance.js';
import Leave from '../models/Leave.js';
import { isValidDateString } from '../utils/dates.js';

const fields = ['employeeId', 'fullName', 'email', 'phone', 'department', 'designation', 'joiningDate', 'salary', 'accountStatus'];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const invalidId = (id) => !mongoose.isValidObjectId(id);

function validateEmployee(body, creating) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Invalid request body.';
  const allowed = creating ? [...fields, 'password'] : fields;
  if (Object.keys(body).some((key) => !allowed.includes(key))) return 'Unexpected field in request.';
  for (const key of ['employeeId', 'fullName', 'email', 'phone', 'department', 'designation', 'joiningDate', 'accountStatus']) {
    if (typeof body[key] !== 'string' || !body[key].trim()) return `${key} is required.`;
  }
  if (body.employeeId.trim().length > 40 || body.fullName.trim().length > 120 || body.email.trim().length > 254 || body.phone.trim().length > 30 || body.department.trim().length > 100 || body.designation.trim().length > 100) return 'One or more fields are too long.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) return 'Enter a valid email address.';
  if (!/^[+\d\s().-]{5,30}$/.test(body.phone.trim())) return 'Enter a valid phone number.';
  if (!isValidDateString(body.joiningDate)) return 'Enter a valid joining date.';
  if (typeof body.salary !== 'number' || !Number.isFinite(body.salary) || body.salary < 0 || body.salary > 1e12) return 'Enter a valid non-negative salary.';
  if (!['active', 'inactive'].includes(body.accountStatus)) return 'Invalid account status.';
  if (creating && (typeof body.password !== 'string' || Buffer.byteLength(body.password, 'utf8') < 12 || Buffer.byteLength(body.password, 'utf8') > 72)) return 'Password must be 12–72 UTF-8 bytes.';
  return null;
}
function duplicateMessage(error) {
  if (error.code !== 11000) return null;
  return error.keyPattern?.email ? 'Email address is already in use.' : 'Employee ID is already in use.';
}
function safeData(body) {
  return Object.fromEntries(fields.map((field) => [field, typeof body[field] === 'string' ? body[field].trim() : body[field]]));
}

export async function listEmployees(req, res) {
  const { search = '', department = '' } = req.query;
  if (typeof search !== 'string' || typeof department !== 'string' || search.length > 100 || department.length > 100) return res.status(400).json({ success: false, message: 'Invalid search or department filter.' });
  const filter = { role: 'employee' };
  if (search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }, { employeeId: regex }];
  }
  if (department.trim()) filter.department = new RegExp(`^${escapeRegex(department.trim())}$`, 'i');
  const [employees, departments] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }),
    User.distinct('department', { role: 'employee', department: { $nin: ['', null] } }),
  ]);
  return res.json({ success: true, data: { employees, departments: departments.sort((a, b) => a.localeCompare(b)) } });
}

export async function getEmployee(req, res) {
  if (invalidId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid employee ID.' });
  const employee = await User.findOne({ _id: req.params.id, role: 'employee' });
  if (!employee) return res.status(404).json({ success: false, message: 'Employee not found.' });
  return res.json({ success: true, data: { employee } });
}

export async function createEmployee(req, res) {
  const error = validateEmployee(req.body, true);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const employee = await User.create({ ...safeData(req.body), passwordHash, role: 'employee' });
    return res.status(201).json({ success: true, message: 'Employee added.', data: { employee } });
  } catch (err) {
    const message = duplicateMessage(err);
    if (message) return res.status(409).json({ success: false, message });
    if (err.name === 'ValidationError') return res.status(400).json({ success: false, message: 'Invalid employee details.' });
    throw err;
  }
}

export async function updateEmployee(req, res) {
  if (invalidId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid employee ID.' });
  const error = validateEmployee(req.body, false);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const employee = await User.findOneAndUpdate({ _id: req.params.id, role: 'employee' }, { $set: safeData(req.body) }, { new: true, runValidators: true });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found.' });
    return res.json({ success: true, message: 'Employee updated.', data: { employee } });
  } catch (err) {
    const message = duplicateMessage(err);
    if (message) return res.status(409).json({ success: false, message });
    if (err.name === 'ValidationError') return res.status(400).json({ success: false, message: 'Invalid employee details.' });
    throw err;
  }
}

export async function deleteEmployee(req, res) {
  if (invalidId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid employee ID.' });
  const session = await mongoose.startSession();
  let outcome = 'not-found';
  try {
    await session.withTransaction(async () => {
      // Delete first to lock the same user document that check-in writes.
      const employee = await User.findOneAndDelete({ _id: req.params.id, role: 'employee' }, { session });
      if (!employee) { outcome = 'not-found'; return; }
      const attendance = await Attendance.exists({ employee: employee._id }).session(session);
      const leave = await Leave.exists({ employee: employee._id }).session(session);
      if (attendance || leave) {
        const error = new Error('This employee has attendance or leave records. Set the account inactive instead.');
        error.status = 409;
        throw error;
      }
      outcome = 'deleted';
    });
  } catch (error) {
    if (error.status === 409) return res.status(409).json({ success: false, message: error.message });
    throw error;
  } finally { await session.endSession(); }
  if (outcome === 'not-found') return res.status(404).json({ success: false, message: 'Employee not found.' });
  return res.json({ success: true, message: 'Employee deleted.' });
}
