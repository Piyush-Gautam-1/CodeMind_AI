import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('Evaluation endpoints reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const metricsRes = await fetch(`http://127.0.0.1:${port}/api/evaluation/metrics`);
    assert.equal(metricsRes.status, 401);

    const runRes = await fetch(`http://127.0.0.1:${port}/api/evaluation/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: '123', dataset: [] }),
    });
    assert.equal(runRes.status, 401);
  } finally {
    server.close();
  }
});
