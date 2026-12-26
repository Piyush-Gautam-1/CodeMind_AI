import { Router } from 'express';
import {
  askChat,
  deleteConversation,
  getChatHistory,
  searchFunctions,
} from '../controllers/chatController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.post('/', askChat);
router.post('/search', searchFunctions);
router.get('/history/:repositoryId', getChatHistory);
router.delete('/:conversationId', deleteConversation);

export default router;
