import axios from 'axios';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const GITHUB_API_BASE = 'https://api.github.com';

export function parseGitHubRepoUrl(url) {
  if (!url || typeof url !== 'string') {
    throw new AppError('Repository URL is required.', 400);
  }
  const trimmed = url.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  const match = trimmed.match(/^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (!match) {
    throw new AppError(
      'Invalid GitHub repository URL. Expected format: https://github.com/owner/repo',
      400
    );
  }
  return {
    owner: match[1],
    repo: match[2],
    fullName: `${match[1]}/${match[2]}`,
  };
}

export function buildGitHubOAuthUrl(stateToken) {
  if (!env.githubClientId) {
    throw new AppError(
      'GitHub OAuth is not configured on the server (missing GITHUB_CLIENT_ID).',
      503
    );
  }
  const params = new URLSearchParams({
    client_id: env.githubClientId,
    redirect_uri: env.githubCallbackUrl,
    scope: 'repo read:user',
    state: stateToken,
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeCodeForToken(code) {
  if (!env.githubClientId || !env.githubClientSecret) {
    throw new AppError('GitHub OAuth credentials are not configured.', 503);
  }

  const { data } = await axios.post(
    'https://github.com/login/oauth/access_token',
    {
      client_id: env.githubClientId,
      client_secret: env.githubClientSecret,
      code,
      redirect_uri: env.githubCallbackUrl,
    },
    {
      headers: { Accept: 'application/json' },
      timeout: 15000,
    }
  );

  if (data.error || !data.access_token) {
    throw new AppError(
      data.error_description || 'Failed to exchange GitHub OAuth code for access token.',
      400
    );
  }

  return data.access_token;
}

function githubHeaders(accessToken) {
  const token = accessToken || env.githubFallbackToken || null;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'CodeMind-AI',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchGitHubUser(accessToken) {
  const { data } = await axios.get(`${GITHUB_API_BASE}/user`, {
    headers: githubHeaders(accessToken),
    timeout: 15000,
  });
  return {
    githubId: String(data.id),
    githubUsername: data.login,
  };
}

export function normalizeGitHubRepo(repo) {
  return {
    githubRepoId: String(repo.id),
    name: repo.name,
    fullName: repo.full_name,
    description: repo.description || '',
    htmlUrl: repo.html_url,
    defaultBranch: repo.default_branch || 'main',
    language: repo.language || 'Unknown',
    visibility: repo.private ? 'private' : 'public',
    githubUpdatedAt: repo.updated_at ? new Date(repo.updated_at) : null,
  };
}

export async function fetchUserRepositories(accessToken) {
  if (!accessToken) {
    throw new AppError('GitHub account is not connected.', 400);
  }
  const { data } = await axios.get(`${GITHUB_API_BASE}/user/repos`, {
    headers: githubHeaders(accessToken),
    params: {
      sort: 'updated',
      per_page: 100,
      affiliation: 'owner,collaborator,organization_member',
    },
    timeout: 15000,
  });
  return data.map(normalizeGitHubRepo);
}

export async function fetchRepositoryMetadata(fullName, accessToken = null) {
  try {
    const { data } = await axios.get(`${GITHUB_API_BASE}/repos/${fullName}`, {
      headers: githubHeaders(accessToken),
      timeout: 15000,
    });
    return normalizeGitHubRepo(data);
  } catch (err) {
    if (err.response?.status === 404) {
      throw new AppError(
        `Repository "${fullName}" was not found or requires GitHub authorization.`,
        404
      );
    }
    if (err.response?.status === 403) {
      throw new AppError(
        'GitHub API rate limit reached or access denied. Connect your GitHub account to continue.',
        403
      );
    }
    throw new AppError('Failed to fetch repository metadata from GitHub.', 502);
  }
}

export async function fetchRawFileFromGitHub(
  fullName,
  filePath,
  ref = 'main',
  accessToken = null
) {
  try {
    const { data } = await axios.get(
      `${GITHUB_API_BASE}/repos/${fullName}/contents/${filePath}`,
      {
        headers: githubHeaders(accessToken),
        params: { ref },
        timeout: 15000,
      }
    );
    if (Array.isArray(data) || data.encoding !== 'base64') {
      throw new AppError('Requested path is not a readable text file.', 400);
    }
    return Buffer.from(data.content, 'base64').toString('utf8');
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err.response?.status === 404) {
      throw new AppError(`File "${filePath}" not found in repository.`, 404);
    }
    throw new AppError('Failed to fetch file content from GitHub.', 502);
  }
}

export async function fetchGitHubIssue(issueUrl, accessToken = null) {
  const match = String(issueUrl || '')
    .trim()
    .match(/^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/issues\/(\d+)/);
  if (!match) {
    throw new AppError(
      'Invalid GitHub issue URL. Expected: https://github.com/owner/repo/issues/123',
      400
    );
  }
  const [, owner, repo, issueNumber] = match;
  try {
    const { data } = await axios.get(
      `${GITHUB_API_BASE}/repos/${owner}/${repo}/issues/${issueNumber}`,
      {
        headers: githubHeaders(accessToken),
        timeout: 15000,
      }
    );
    return {
      issueTitle: data.title || '',
      issueDescription: data.body || '',
    };
  } catch (err) {
    if (err.response?.status === 404) {
      throw new AppError('GitHub issue not found or requires authorization.', 404);
    }
    throw new AppError('Failed to fetch GitHub issue details.', 502);
  }
}

export async function fetchBranchHeadCommit(
  fullName,
  branch = 'main',
  accessToken = null
) {
  const { data } = await axios.get(
    `${GITHUB_API_BASE}/repos/${fullName}/branches/${branch}`,
    { headers: githubHeaders(accessToken), timeout: 15000 }
  );
  return data.commit?.sha || null;
}

export async function fetchCommitCompare(
  fullName,
  baseCommit,
  headCommit,
  accessToken = null
) {
  const { data } = await axios.get(
    `${GITHUB_API_BASE}/repos/${fullName}/compare/${baseCommit}...${headCommit}`,
    { headers: githubHeaders(accessToken), timeout: 15000 }
  );

  const added = [];
  const modified = [];
  const removed = [];

  for (const file of data.files || []) {
    if (file.status === 'added') {
      added.push(file.filename);
    } else if (file.status === 'modified') {
      modified.push(file.filename);
    } else if (file.status === 'removed') {
      removed.push(file.filename);
    } else if (file.status === 'renamed') {
      if (file.previous_filename) removed.push(file.previous_filename);
      added.push(file.filename);
    }
  }

  return { added, modified, removed };
}
