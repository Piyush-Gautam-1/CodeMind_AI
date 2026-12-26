import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('Chat endpoints reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const postRes = await fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: '123', message: 'hello' }),
    });
    assert.equal(postRes.status, 401);

    const histRes = await fetch(`http://127.0.0.1:${port}/api/chat/history/123`);
    assert.equal(histRes.status, 401);

    const searchRes = await fetch(`http://127.0.0.1:${port}/api/chat/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: '123', query: 'login' }),
    });
    assert.equal(searchRes.status, 401);
  } finally {
    server.close();
  }
});
