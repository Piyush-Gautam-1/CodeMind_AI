import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { getDBStatus } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import githubRoutes from './routes/githubRoutes.js';
import repositoryRoutes from './routes/repositoryRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import architectureRoutes from './routes/architectureRoutes.js';
import issueRoutes from './routes/issueRoutes.js';
import docsRoutes from './routes/docsRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import evaluationRoutes from './routes/evaluationRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = env.clientUrl
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests, please try again later.' },
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'codemind-backend',
      db: getDBStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/github', githubRoutes);
  app.use('/api/repositories', repositoryRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/architecture', architectureRoutes);
  app.use('/api/issues', issueRoutes);
  app.use('/api/docs', docsRoutes);
  app.use('/api/review', reviewRoutes);
  app.use('/api/webhooks', webhookRoutes);
  app.use('/api/evaluation', evaluationRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
