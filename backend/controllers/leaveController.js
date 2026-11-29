import mongoose from 'mongoose';
import User from '../models/User.js';
import Leave from '../models/Leave.js';
import { isValidDateString } from '../utils/dates.js';

const leaveTypes = ['Casual Leave', 'Sick Leave', 'Annual Leave'];
const statuses = ['Pending', 'Approved', 'Rejected'];

function validateApplication(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Invalid request body.';
  const allowed = ['leaveType', 'startDate', 'endDate', 'reason'];
  if (Object.keys(body).some(key => !allowed.includes(key))) return 'Unexpected field in request.';
  if (!leaveTypes.includes(body.leaveType)) return 'Select a valid leave type.';
  if (!isValidDateString(body.startDate) || !isValidDateString(body.endDate)) return 'Enter valid dates in YYYY-MM-DD format.';
  if (body.endDate < body.startDate) return 'End date cannot be before start date.';
  if (typeof body.reason !== 'string' || !body.reason.trim() || body.reason.trim().length > 1000) return 'Reason must be between 1 and 1000 characters.';
  return null;
}

export async function applyLeave(req, res) {
  const error = validateApplication(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  const session = await mongoose.startSession();
  try {
    let leave;
    await session.withTransaction(async () => {
      // Coordinate with employee deletion and check-in on the same user document.
      const locked = await User.updateOne({ _id: req.user._id, role: 'employee', accountStatus: 'active' }, { $inc: { __v: 1 } }, { session });
      if (!locked.matchedCount) { const err = new Error('Account unavailable.'); err.status = 401; throw err; }
      [leave] = await Leave.create([{ employee: req.user._id, leaveType: req.body.leaveType, startDate: req.body.startDate, endDate: req.body.endDate, reason: req.body.reason.trim(), status: 'Pending' }], { session });
    });
    return res.status(201).json({ success: true, message: 'Leave request submitted.', data: { leave } });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    if (err.name === 'ValidationError') return res.status(400).json({ success: false, message: 'Invalid leave request.' });
    throw err;
  } finally { await session.endSession(); }
}

export async function myLeaves(req, res) {
  const leaves = await Leave.find({ employee: req.user._id }).sort({ createdAt: -1, _id: -1 });
  return res.json({ success: true, data: { leaves } });
}

export async function listLeaves(req, res) {
  const status = req.query.status;
  if (status !== undefined && (typeof status !== 'string' || !statuses.includes(status))) return res.status(400).json({ success: false, message: 'Invalid status filter.' });
  const leaves = await Leave.find(status ? { status } : {})
    .populate('employee', 'fullName employeeId department')
    .sort({ createdAt: -1, _id: -1 });
  return res.json({ success: true, data: { leaves } });
}

export async function updateLeaveStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid leave request ID.' });
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => key !== 'status') || !['Approved', 'Rejected'].includes(body.status)) {
    return res.status(400).json({ success: false, message: 'Status must be Approved or Rejected.' });
  }
  // A conditional update ensures only the first admin decision succeeds.
  const leave = await Leave.findOneAndUpdate({ _id: req.params.id, status: 'Pending' }, { $set: { status: body.status } }, { new: true, runValidators: true });
  if (!leave) {
    if (!(await Leave.exists({ _id: req.params.id }))) return res.status(404).json({ success: false, message: 'Leave request not found.' });
    return res.status(409).json({ success: false, message: 'This leave request has already been reviewed.' });
  }
  return res.json({ success: true, message: `Leave request ${body.status.toLowerCase()}.`, data: { leave } });
}
