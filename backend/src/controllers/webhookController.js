import crypto from 'crypto';
import { env } from '../config/env.js';
import { Repository } from '../models/Repository.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { decryptText } from '../utils/crypto.js';
import { syncRepositoryInAI } from '../services/aiServiceClient.js';

export function verifyGitHubWebhookSignature(rawBody, signatureHeader, secret) {
  if (!secret || !signatureHeader || !rawBody) {
    return false;
  }
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  const sigBuf = Buffer.from(String(signatureHeader));
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function handleGitHubWebhook(req, res, next) {
  try {
    const signature = req.headers['x-hub-signature-256'];
    const event = req.headers['x-github-event'];

    if (!verifyGitHubWebhookSignature(req.rawBody, signature, env.githubWebhookSecret)) {
      throw new AppError('Invalid GitHub webhook signature.', 401);
    }

    if (event === 'ping') {
      return res.status(200).json({ success: true, message: 'pong' });
    }

    if (event !== 'push') {
      return res.status(200).json({ success: true, ignored: event });
    }

    const payload = req.body;
    const fullName = payload?.repository?.full_name;
    const commitSha = payload?.after;
    const ref = payload?.ref || '';

    if (!fullName || !commitSha) {
      return res.status(200).json({ success: true, ignored: 'missing_repo_or_sha' });
    }

    const addedSet = new Set();
    const modifiedSet = new Set();
    const removedSet = new Set();

    for (const commit of payload.commits || []) {
      for (const f of commit.added || []) addedSet.add(f);
      for (const f of commit.modified || []) modifiedSet.add(f);
      for (const f of commit.removed || []) removedSet.add(f);
    }

    const repos = await Repository.find({ fullName }).select('+fileTree');
    let syncedCount = 0;

    for (const repo of repos) {
      if (ref && ref !== `refs/heads/${repo.defaultBranch}`) {
        continue;
      }

      const userWithToken = await User.findById(repo.userId).select('+githubAccessToken');
      const token = userWithToken?.githubAccessToken
        ? decryptText(userWithToken.githubAccessToken)
        : null;

      await syncRepositoryInAI({
        repositoryId: repo._id,
        fullName: repo.fullName,
        commitSha,
        addedFiles: Array.from(addedSet),
        modifiedFiles: Array.from(modifiedSet),
        removedFiles: Array.from(removedSet),
        githubToken: token,
      });

      const currentTree = repo.fileTree || [];
      const filteredTree = currentTree.filter((f) => !removedSet.has(f.path));
      for (const addedPath of addedSet) {
        if (!filteredTree.some((f) => f.path === addedPath)) {
          filteredTree.push({ path: addedPath, language: 'unknown', size: 0 });
        }
      }

      repo.lastIndexedCommit = commitSha;
      repo.lastIndexedAt = new Date();
      repo.fileTree = filteredTree;
      await repo.save();
      syncedCount++;
    }

    return res.status(200).json({
      success: true,
      data: { syncedRepositories: syncedCount, commitSha },
    });
  } catch (err) {
    return next(err);
  }
}
