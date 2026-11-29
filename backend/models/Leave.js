import mongoose from 'mongoose';
import { isValidDateString } from '../utils/dates.js';

const leaveSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  leaveType: { type: String, enum: ['Casual Leave', 'Sick Leave', 'Annual Leave'], required: true },
  startDate: { type: String, required: true, validate: {
    validator: isValidDateString, message: 'Start date must be a valid YYYY-MM-DD date.',
  } },
  endDate: { type: String, required: true, validate: {
    validator: isValidDateString, message: 'End date must be a valid YYYY-MM-DD date.',
  } },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
}, { timestamps: true });

leaveSchema.pre('validate', function () {
  if (isValidDateString(this.startDate) && isValidDateString(this.endDate) && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date cannot be before start date.');
  }
});

export default mongoose.model('Leave', leaveSchema);
