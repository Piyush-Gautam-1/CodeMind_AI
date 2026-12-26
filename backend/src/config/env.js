import dotenv from 'dotenv';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

if (!process.env.JWT_SECRET && !isTest) {
  console.warn('[WARN] JWT_SECRET is not set. Using insecure fallback for local development only.');
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/codemind_ai',
  jwtSecret: process.env.JWT_SECRET || 'dev_only_fallback_jwt_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  tokenEncryptionKey:
    process.env.TOKEN_ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  githubClientId: process.env.GITHUB_CLIENT_ID || '',
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET || '',
  githubCallbackUrl:
    process.env.GITHUB_CALLBACK_URL || 'http://localhost:5000/api/github/callback',
  githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET || '',
  githubFallbackToken: process.env.GITHUB_TOKEN || '',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  aiServiceApiKey: process.env.AI_SERVICE_API_KEY || 'dev_internal_ai_key',
  aiServiceTimeoutMs: Number(process.env.AI_SERVICE_TIMEOUT_MS) || 60000,
};
