import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import employeeRoutes from './routes/employeeRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import leaveRoutes from './routes/leaveRoutes.js';


// Register models now so MongoDB can build their indexes on connection.
import './models/User.js';
import './models/Attendance.js';
import './models/Leave.js';

dotenv.config();
const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    success: connected,
    message: connected ? 'PeopleDesk API and database are running' : 'Database unavailable',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/departments', departmentRoutes);

// Other MVC routes and controllers will be registered in later phases.
app.use((_req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request body too large' });
  }
  console.error('Unhandled request error');
  return res.status(500).json({ success: false, message: 'Internal server error' });
});

async function start() {
  try {
    if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
      throw new Error('JWT_SECRET must contain at least 32 bytes.');
    }
    await connectDB();
    // Ensure unique indexes exist before accepting requests.
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    app.listen(port, '0.0.0.0', () => console.log(`PeopleDesk API listening on port ${port}`));
  } catch (error) {
    // Avoid logging connection strings or credentials from driver errors.
    console.error('Backend startup failed. Check MONGODB_URI, Atlas access and unique indexes.');
    if (!process.env.MONGODB_URI) console.error('MONGODB_URI is missing from backend/.env.');
    if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
      console.error('JWT_SECRET must contain at least 32 bytes.');
    }
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
  }
}

start();
