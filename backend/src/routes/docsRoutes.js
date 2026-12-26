import { Router } from 'express';
import {
  exportDocs,
  generateDocs,
  getDocs,
  updateDoc,
} from '../controllers/docsController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.post('/generate', generateDocs);
router.get('/:repositoryId/export', exportDocs);
router.get('/:repositoryId', getDocs);
router.patch('/:docId', updateDoc);

export default router;
