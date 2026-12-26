import { Router } from 'express';
import {
  analyzeIssue,
  getIssueAnalysis,
  listRepositoryIssues,
} from '../controllers/issueController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.post('/analyze', analyzeIssue);
router.get('/repository/:repositoryId', listRepositoryIssues);
router.get('/:id', getIssueAnalysis);

export default router;
