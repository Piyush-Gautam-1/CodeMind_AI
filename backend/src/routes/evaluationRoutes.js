import { Router } from 'express';
import {
  getEvaluationMetrics,
  runEvaluation,
  submitHumanReview,
} from '../controllers/evaluationController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/metrics', getEvaluationMetrics);
router.post('/run', runEvaluation);
router.patch('/:id/review', submitHumanReview);

export default router;
