import { Router } from 'express';
import {
  connectGitHub,
  disconnectGitHub,
  githubCallback,
  listGitHubRepositories,
} from '../controllers/githubController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/connect', authenticate, connectGitHub);
router.get('/callback', githubCallback);
router.post('/disconnect', authenticate, disconnectGitHub);
router.get('/repositories', authenticate, listGitHubRepositories);

export default router;
