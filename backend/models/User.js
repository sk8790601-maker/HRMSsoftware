import mongoose from 'mongoose';
import { isValidDateString } from '../utils/dates.js';

const userSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, trim: true, uppercase: true, unique: true },
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: {
    type: String, required: true, trim: true, lowercase: true, unique: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  // Store a bcrypt hash only; never save a plaintext password.
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'employee'], default: 'employee', required: true },
  phone: { type: String, trim: true, default: '' },
  department: { type: String, trim: true, default: '' },
  designation: { type: String, trim: true, default: '' },
  joiningDate: { type: String, default: null, validate: {
    validator: (value) => value == null || isValidDateString(value),
    message: 'Joining date must be a valid YYYY-MM-DD date.',
  } },
  salary: { type: Number, min: 0, default: 0 },
  accountStatus: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true });

// Never include credential hashes in JSON responses, even if explicitly selected.
userSchema.set('toJSON', { transform: (_doc, ret) => { delete ret.passwordHash; return ret; } });

export default mongoose.model('User', userSchema);
