import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeGitHubRepo,
  parseGitHubRepoUrl,
} from '../src/services/githubService.js';
import { createApp } from '../src/app.js';

test('parseGitHubRepoUrl extracts owner, repo, and fullName from valid URLs', () => {
  const parsed = parseGitHubRepoUrl('https://github.com/vercel/next.js.git/');
  assert.deepEqual(parsed, {
    owner: 'vercel',
    repo: 'next.js',
    fullName: 'vercel/next.js',
  });
});

test('parseGitHubRepoUrl throws 400 AppError on invalid URLs', () => {
  assert.throws(() => parseGitHubRepoUrl('https://gitlab.com/user/repo'), {
    statusCode: 400,
  });
});

test('normalizeGitHubRepo maps GitHub API response fields cleanly', () => {
  const normalized = normalizeGitHubRepo({
    id: 42,
    name: 'codemind',
    full_name: 'octocat/codemind',
    description: 'AI code assistant',
    html_url: 'https://github.com/octocat/codemind',
    default_branch: 'main',
    language: 'TypeScript',
    private: true,
    updated_at: '2026-01-01T00:00:00Z',
  });

  assert.equal(normalized.githubRepoId, '42');
  assert.equal(normalized.fullName, 'octocat/codemind');
  assert.equal(normalized.visibility, 'private');
  assert.equal(normalized.language, 'TypeScript');
});

test('Protected GitHub and repository endpoints reject unauthenticated requests', async () => {
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const ghRes = await fetch(`http://127.0.0.1:${port}/api/github/repositories`);
    assert.equal(ghRes.status, 401);

    const repoRes = await fetch(`http://127.0.0.1:${port}/api/repositories`);
    assert.equal(repoRes.status, 401);
  } finally {
    server.close();
  }
});
