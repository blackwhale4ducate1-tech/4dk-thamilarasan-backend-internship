import { Router } from 'express';
import analyticsController from '../controllers/analyticsController.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

// Detailed analytics per URL (optional auth to support both public anonymous stats and restricted user stats)
router.get('/:id', optionalAuth, analyticsController.getAnalytics);

export default router;
