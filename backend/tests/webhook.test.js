import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { verifyGitHubWebhookSignature } from '../src/controllers/webhookController.js';
import { createApp } from '../src/app.js';

test('verifyGitHubWebhookSignature validates HMAC-SHA256 signatures accurately', () => {
  const secret = 'test_webhook_secret';
  const payload = Buffer.from(JSON.stringify({ ref: 'refs/heads/main' }));
  const validSig =
    'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');

  assert.equal(verifyGitHubWebhookSignature(payload, validSig, secret), true);
  assert.equal(verifyGitHubWebhookSignature(payload, 'sha256=bad', secret), false);
  assert.equal(verifyGitHubWebhookSignature(payload, validSig, 'wrong_secret'), false);
});

test('POST /api/repositories/:id/sync requires authentication', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/repositories/123/sync`, {
      method: 'POST',
    });
    assert.equal(res.status, 401);
  } finally {
    server.close();
  }
});
