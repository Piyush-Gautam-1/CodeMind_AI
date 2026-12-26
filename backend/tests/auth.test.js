import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptText, decryptText } from '../src/utils/crypto.js';
import { createApp } from '../src/app.js';

test('encryptText and decryptText round-trip sensitive tokens', () => {
  const original = 'gho_sample_github_access_token_12345';
  const encrypted = encryptText(original);
  assert.notEqual(encrypted, original);
  assert.equal(encrypted.split(':').length, 3);
  const decrypted = decryptText(encrypted);
  assert.equal(decrypted, original);
});

test('GET /api/health returns 200 and service metadata', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.service, 'codemind-backend');
  } finally {
    server.close();
  }
});

test('GET /api/auth/me rejects unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/me`);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.success, false);
  } finally {
    server.close();
  }
});
