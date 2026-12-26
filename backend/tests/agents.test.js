import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('Agent endpoints reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const archRes = await fetch(`http://127.0.0.1:${port}/api/architecture/123`);
    assert.equal(archRes.status, 401);

    const issueRes = await fetch(`http://127.0.0.1:${port}/api/issues/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: '123', issueDescription: '500 error' }),
    });
    assert.equal(issueRes.status, 401);

    const docsRes = await fetch(`http://127.0.0.1:${port}/api/docs/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: '123', category: 'readme' }),
    });
    assert.equal(docsRes.status, 401);

    const revRes = await fetch(`http://127.0.0.1:${port}/api/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: '123', codeSnippet: 'const x = 1;' }),
    });
    assert.equal(revRes.status, 401);
  } finally {
    server.close();
  }
});
