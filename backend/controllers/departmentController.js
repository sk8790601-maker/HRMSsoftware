import Department from '../models/Department.js';
import User from '../models/User.js';
import mongoose from 'mongoose';

function duplicateMessage(err) {
  if (err.code !== 11000) return null;
  return err.keyPattern?.name ? 'A department with that name already exists.' : null;
}

export async function listDepartments(req, res) {
  const departments = await Department.aggregate([
    // Lookup employee count for this department
    {
      $lookup: {
        from: 'users',
        let: { deptName: '$name' },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ['$department', '$$deptName'] }, { $eq: ['$role', 'employee'] }] } } },
          { $count: 'count' },
        ],
        as: 'emp',
      },
    },
    // Lookup the department head user document
    {
      $lookup: {
        from: 'users',
        localField: 'head',
        foreignField: '_id',
        as: 'headUser',
      },
    },
    {
      $addFields: {
        employeeCount: { $ifNull: [{ $arrayElemAt: ['$emp.count', 0] }, 0] },
        // Replace head ObjectId with an object containing _id and fullName
        head: {
          $cond: {
            if: { $gt: [{ $size: '$headUser' }, 0] },
            then: {
              _id: { $arrayElemAt: ['$headUser._id', 0] },
              fullName: { $arrayElemAt: ['$headUser.fullName', 0] },
              email: { $arrayElemAt: ['$headUser.email', 0] },
            },
            else: null,
          },
        },
      },
    },
    { $project: { emp: 0, headUser: 0 } },
    { $sort: { name: 1 } },
  ]);
  return res.json({ success: true, data: { departments } });
}

export async function getDepartment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Invalid department ID.' });

  const dept = await Department.findById(req.params.id).populate('head', 'fullName email');
  if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });

  const employeeCount = await User.countDocuments({ department: dept.name, role: 'employee' });
  const payload = { ...dept.toObject(), employeeCount };
  return res.json({ success: true, data: { department: payload } });
}

export async function createDepartment(req, res) {
  const { name, description = '', head = null } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim())
    return res.status(400).json({ success: false, message: 'Department name is required.' });
  if (typeof description !== 'string')
    return res.status(400).json({ success: false, message: 'Description must be a string.' });

  try {
    const dept = await Department.create({
      name: name.trim(),
      description: description.trim(),
      head: head ? new mongoose.Types.ObjectId(head) : null,
    });
    return res.status(201).json({ success: true, data: { department: dept } });
  } catch (err) {
    const msg = duplicateMessage(err);
    if (msg) return res.status(409).json({ success: false, message: msg });
    if (err.name === 'ValidationError')
      return res.status(400).json({ success: false, message: 'Invalid department data.' });
    throw err;
  }
}

export async function updateDepartment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Invalid department ID.' });

  const { name, description, head } = req.body ?? {};
  const update = {};
  if (typeof name === 'string') update.name = name.trim();
  if (typeof description === 'string') update.description = description.trim();
  if (head !== undefined) update.head = head ? new mongoose.Types.ObjectId(head) : null;

  try {
    const dept = await Department.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });
    return res.json({ success: true, data: { department: dept } });
  } catch (err) {
    const msg = duplicateMessage(err);
    if (msg) return res.status(409).json({ success: false, message: msg });
    if (err.name === 'ValidationError')
      return res.status(400).json({ success: false, message: 'Invalid department data.' });
    throw err;
  }
}

export async function deleteDepartment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Invalid department ID.' });

  const dept = await Department.findById(req.params.id);
  if (!dept) return res.status(404).json({ success: false, message: 'Department not found.' });

  const assigned = await User.exists({ department: dept.name, role: 'employee' });
  if (assigned) {
    return res
      .status(409)
      .json({ success: false, message: 'Cannot delete: employees are assigned to this department.' });
  }

  await Department.deleteOne({ _id: dept._id });
  return res.json({ success: true, message: 'Department deleted.' });
}
