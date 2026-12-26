import { Router } from 'express';
import { runCodeReview } from '../controllers/reviewController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.post('/', runCodeReview);

export default router;
