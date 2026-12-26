import { Router } from 'express';
import {
  analyzeArchitecture,
  getArchitecture,
} from '../controllers/architectureController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.post('/:repositoryId/analyze', analyzeArchitecture);
router.get('/:repositoryId', getArchitecture);

export default router;
