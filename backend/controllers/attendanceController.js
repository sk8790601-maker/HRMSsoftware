import mongoose from 'mongoose';
import User from '../models/User.js';
import Attendance from '../models/Attendance.js';
import { isValidDateString } from '../utils/dates.js';

function conflict(message, status = 409) { const error = new Error(message); error.status = status; return error; }

export async function checkIn(req, res) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      // The same user write is used by deletion to serialize competing operations.
      const locked = await User.updateOne({ _id: req.user._id, role: 'employee', accountStatus: 'active' }, { $inc: { __v: 1 } }, { session });
      if (!locked.matchedCount) throw conflict('Account unavailable.', 401);
      const now = new Date();
      const date = now.toISOString().slice(0, 10);
      if (await Attendance.exists({ employee: req.user._id, date }).session(session)) throw conflict('You have already checked in today (UTC).');
      if (await Attendance.exists({ employee: req.user._id, checkOut: null }).session(session)) throw conflict('Check out of your previous shift before checking in again.');
      [result] = await Attendance.create([{ employee: req.user._id, date, checkIn: now }], { session });
    });
    return res.status(201).json({ success: true, message: 'Checked in successfully.', data: { attendance: result } });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ success: false, message: 'You have already checked in today (UTC).' });
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    throw err;
  } finally { await session.endSession(); }
}

export async function checkOut(req, res) {
  const now = new Date();
  // Atomic update ensures concurrent check-outs cannot both succeed.
  const attendance = await Attendance.findOneAndUpdate(
    { employee: req.user._id, checkOut: null, checkIn: { $lte: now } },
    { $set: { checkOut: now } }, { new: true, sort: { checkIn: -1 }, runValidators: true },
  );
  if (!attendance) return res.status(409).json({ success: false, message: 'No open check-in found. Check in before checking out.' });
  return res.json({ success: true, message: 'Checked out successfully.', data: { attendance } });
}

export async function myAttendance(req, res) {
  const records = await Attendance.find({ employee: req.user._id }).sort({ date: -1, checkIn: -1 });
  return res.json({ success: true, data: { date: new Date().toISOString().slice(0, 10), records } });
}

export async function listAttendance(req, res) {
  const date = req.query.date === undefined ? new Date().toISOString().slice(0, 10) : req.query.date;
  if (!isValidDateString(date)) return res.status(400).json({ success: false, message: 'Date must be a valid YYYY-MM-DD date.' });
  if (date > new Date().toISOString().slice(0, 10)) return res.status(400).json({ success: false, message: 'Future dates are not available.' });
  // This MVP uses currently active employees who had joined by the selected day.
  const employees = await User.find({ role: 'employee', accountStatus: 'active', $or: [{ joiningDate: { $lte: date } }, { joiningDate: null }] })
    .select('fullName employeeId department designation').sort({ fullName: 1 });
  const records = await Attendance.find({ date, employee: { $in: employees.map(e => e._id) } });
  const byEmployee = new Map(records.map(record => [String(record.employee), record]));
  const rows = employees.map(employee => ({ employee, attendance: byEmployee.get(String(employee._id)) || null }));
  const present = rows.filter(row => row.attendance).length;
  return res.json({ success: true, data: { date, rows, totals: { present, absent: rows.length - present } } });
}
