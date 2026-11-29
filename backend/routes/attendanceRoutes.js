import { Router } from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { checkIn, checkOut, myAttendance, listAttendance } from '../controllers/attendanceController.js';

const router = Router();
router.use(authenticate);
router.post('/check-in', authorize('employee'), checkIn);
router.put('/check-out', authorize('employee'), checkOut);
router.get('/my', authorize('employee'), myAttendance);
router.get('/', authorize('admin'), listAttendance);
export default router;
