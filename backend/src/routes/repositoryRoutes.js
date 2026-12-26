import { Router } from 'express';
import {
  connectRepository,
  deleteRepository,
  getIndexingStatus,
  getRepositoryById,
  getRepositoryFile,
  getRepositoryTree,
  listRepositories,
  startIndexing,
  syncRepository,
} from '../controllers/repositoryController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.post('/connect', connectRepository);
router.get('/', listRepositories);
router.get('/:id', getRepositoryById);
router.delete('/:id', deleteRepository);
router.post('/:id/index', startIndexing);
router.post('/:id/sync', syncRepository);
router.get('/:id/status', getIndexingStatus);
router.get('/:id/tree', getRepositoryTree);
router.get('/:id/file', getRepositoryFile);

export default router;
