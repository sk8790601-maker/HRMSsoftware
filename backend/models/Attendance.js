import mongoose from 'mongoose';
import { isValidDateString } from '../utils/dates.js';

const attendanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true, validate: {
    validator: isValidDateString,
    message: 'Date must be a valid YYYY-MM-DD date.',
  } },
  checkIn: { type: Date, required: true },
  checkOut: { type: Date, default: null },
}, { timestamps: true });

// MongoDB enforces one attendance record per employee per UTC calendar day.
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.pre('validate', function () {
  if (this.checkIn && this.date && !Number.isNaN(this.checkIn.valueOf()) &&
      this.checkIn.toISOString().slice(0, 10) !== this.date) {
    this.invalidate('date', 'Date must match the UTC check-in date.');
  }
  if (this.checkOut && this.checkIn && this.checkOut < this.checkIn) {
    this.invalidate('checkOut', 'Check-out cannot be before check-in.');
  }
});

export default mongoose.model('Attendance', attendanceSchema);
