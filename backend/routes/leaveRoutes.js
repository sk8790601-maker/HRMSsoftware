import { Router } from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { applyLeave, myLeaves, listLeaves, updateLeaveStatus } from '../controllers/leaveController.js';

const router = Router();
router.use(authenticate);
router.post('/', authorize('employee'), applyLeave);
router.get('/my', authorize('employee'), myLeaves);
router.get('/', authorize('admin'), listLeaves);
router.put('/:id/status', authorize('admin'), updateLeaveStatus);
export default router;
