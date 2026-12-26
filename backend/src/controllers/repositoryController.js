import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Repository } from '../models/Repository.js';
import { IndexingJob } from '../models/IndexingJob.js';
import { Conversation } from '../models/Conversation.js';
import { IssueAnalysis } from '../models/IssueAnalysis.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { decryptText } from '../utils/crypto.js';
import {
  fetchBranchHeadCommit,
  fetchCommitCompare,
  fetchRawFileFromGitHub,
  fetchRepositoryMetadata,
  parseGitHubRepoUrl,
} from '../services/githubService.js';
import {
  deleteRepositoryVectorsInAI,
  indexRepositoryInAI,
  syncRepositoryInAI,
} from '../services/aiServiceClient.js';

export async function connectRepository(req, res, next) {
  try {
    const { repoUrl, fullName: rawFullName } = req.body;

    let targetFullName = null;
    if (repoUrl) {
      targetFullName = parseGitHubRepoUrl(repoUrl).fullName;
    } else if (rawFullName && typeof rawFullName === 'string') {
      const cleaned = rawFullName.trim();
      if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleaned)) {
        throw new AppError('Invalid repository fullName. Expected "owner/repo".', 400);
      }
      targetFullName = cleaned;
    } else {
      throw new AppError('Provide either repoUrl or fullName to connect a repository.', 400);
    }

    const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
    const accessToken = userWithToken?.githubAccessToken
      ? decryptText(userWithToken.githubAccessToken)
      : null;

    const metadata = await fetchRepositoryMetadata(targetFullName, accessToken);

    if (metadata.visibility === 'private' && !accessToken) {
      throw new AppError(
        'Private repositories require a connected GitHub account.',
        403
      );
    }

    const existing = await Repository.findOne({
      userId: req.user._id,
      fullName: metadata.fullName,
    });
    if (existing) {
      throw new AppError(
        `Repository "${metadata.fullName}" is already connected.`,
        409
      );
    }

    const repository = await Repository.create({
      userId: req.user._id,
      ...metadata,
    });

    res.status(201).json({
      success: true,
      data: { repository },
    });
  } catch (err) {
    next(err);
  }
}

export async function listRepositories(req, res, next) {
  try {
    const repositories = await Repository.find({ userId: req.user._id }).sort({
      updatedAt: -1,
    });

    res.status(200).json({
      success: true,
      data: { repositories },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRepositoryById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid repository ID.', 400);
    }

    const repository = await Repository.findOne({
      _id: id,
      userId: req.user._id,
    });

    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: { repository },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteRepository(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid repository ID.', 400);
    }

    const repository = await Repository.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    await IndexingJob.deleteMany({ repositoryId: repository._id });
    deleteRepositoryVectorsInAI(repository._id).catch((err) => {
      console.warn('[WARN] Failed to delete repository vectors:', err.message);
    });

    res.status(200).json({
      success: true,
      message: 'Repository disconnected successfully.',
    });
  } catch (err) {
    next(err);
  }
}

async function runIndexingBackground(repository, job, githubToken) {
  try {
    const result = await indexRepositoryInAI({
      repositoryId: repository._id,
      fullName: repository.fullName,
      defaultBranch: repository.defaultBranch,
      githubToken,
    });

    job.status = 'completed';
    job.totalFiles = result.total_files;
    job.processedFiles = result.indexed_files;
    job.skippedFiles = result.skipped_files;
    job.totalChunks = result.total_chunks;
    job.commitSha = result.commit_sha;
    job.durationMs = result.duration_ms;
    job.completedAt = new Date();
    await job.save();

    await Repository.findByIdAndUpdate(repository._id, {
      indexingStatus: 'completed',
      lastIndexedCommit: result.commit_sha,
      lastIndexedAt: new Date(),
      lastIndexingError: null,
      stats: {
        totalFiles: result.total_files,
        indexedFiles: result.indexed_files,
        skippedFiles: result.skipped_files,
        totalChunks: result.total_chunks,
        durationMs: result.duration_ms,
      },
      fileTree: result.file_tree || [],
    });
  } catch (err) {
    const errMsg =
      err.response?.data?.detail || err.message || 'Repository indexing failed.';
    job.status = 'failed';
    job.errorMessage = errMsg;
    job.completedAt = new Date();
    await job.save();

    await Repository.findByIdAndUpdate(repository._id, {
      indexingStatus: 'failed',
      lastIndexingError: errMsg,
    });
  }
}

export async function startIndexing(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid repository ID.', 400);
    }

    const repository = await Repository.findOne({
      _id: id,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    if (repository.indexingStatus === 'in_progress') {
      throw new AppError('Indexing is already in progress for this repository.', 409);
    }

    const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
    const githubToken =
      (userWithToken?.githubAccessToken
        ? decryptText(userWithToken.githubAccessToken)
        : null) ||
      env.githubFallbackToken ||
      null;

    repository.indexingStatus = 'in_progress';
    repository.lastIndexingError = null;
    await repository.save();

    const job = await IndexingJob.create({
      repositoryId: repository._id,
      status: 'in_progress',
      startedAt: new Date(),
    });

    // Run indexing asynchronously so the HTTP request returns immediately
    setImmediate(() => {
      runIndexingBackground(repository, job, githubToken);
    });

    res.status(202).json({
      success: true,
      data: {
        job,
        repository,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getIndexingStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid repository ID.', 400);
    }

    const repository = await Repository.findOne({
      _id: id,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    const latestJob = await IndexingJob.findOne({
      repositoryId: repository._id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: {
        indexingStatus: repository.indexingStatus,
        lastIndexingError: repository.lastIndexingError || latestJob?.errorMessage || null,
        stats: repository.stats,
        lastIndexedCommit: repository.lastIndexedCommit,
        lastIndexedAt: repository.lastIndexedAt,
        latestJob,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRepositoryTree(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid repository ID.', 400);
    }

    const repository = await Repository.findOne({
      _id: id,
      userId: req.user._id,
    }).select('+fileTree');

    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: {
        repositoryId: repository._id,
        fullName: repository.fullName,
        defaultBranch: repository.defaultBranch,
        fileTree: repository.fileTree || [],
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRepositoryFile(req, res, next) {
  try {
    const { id } = req.params;
    const filePath = req.query.path;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid repository ID.', 400);
    }
    if (!filePath || typeof filePath !== 'string') {
      throw new AppError('Query parameter "path" is required.', 400);
    }

    const repository = await Repository.findOne({
      _id: id,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
    const githubToken = userWithToken?.githubAccessToken
      ? decryptText(userWithToken.githubAccessToken)
      : null;

    const ref = repository.lastIndexedCommit || repository.defaultBranch || 'main';
    const content = await fetchRawFileFromGitHub(
      repository.fullName,
      filePath,
      ref,
      githubToken
    );

    res.status(200).json({
      success: true,
      data: {
        path: filePath,
        ref,
        content,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function syncRepository(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid repository ID.', 400);
    }

    const repository = await Repository.findOne({
      _id: id,
      userId: req.user._id,
    }).select('+fileTree');
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    if (!repository.lastIndexedCommit) {
      return startIndexing(req, res, next);
    }

    const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
    const token = userWithToken?.githubAccessToken
      ? decryptText(userWithToken.githubAccessToken)
      : null;

    const headCommit = await fetchBranchHeadCommit(
      repository.fullName,
      repository.defaultBranch,
      token
    );

    if (!headCommit || headCommit === repository.lastIndexedCommit) {
      return res.status(200).json({
        success: true,
        data: {
          upToDate: true,
          commitSha: repository.lastIndexedCommit,
        },
      });
    }

    const diff = await fetchCommitCompare(
      repository.fullName,
      repository.lastIndexedCommit,
      headCommit,
      token
    );

    const syncResult = await syncRepositoryInAI({
      repositoryId: repository._id,
      fullName: repository.fullName,
      commitSha: headCommit,
      addedFiles: diff.added,
      modifiedFiles: diff.modified,
      removedFiles: diff.removed,
      githubToken: token,
    });

    const removedSet = new Set(diff.removed);
    const updatedTree = (repository.fileTree || []).filter(
      (f) => !removedSet.has(f.path)
    );
    for (const addedPath of diff.added) {
      if (!updatedTree.some((f) => f.path === addedPath)) {
        updatedTree.push({ path: addedPath, language: 'unknown', size: 0 });
      }
    }

    repository.lastIndexedCommit = headCommit;
    repository.lastIndexedAt = new Date();
    repository.fileTree = updatedTree;
    await repository.save();

    return res.status(200).json({
      success: true,
      data: {
        upToDate: false,
        commitSha: headCommit,
        syncResult,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDashboardActivity(req, res, next) {
  try {
    const [recentConversations, recentIssues] = await Promise.all([
      Conversation.find({ userId: req.user._id })
        .select('repositoryId title updatedAt')
        .sort({ updatedAt: -1 })
        .limit(5),
      IssueAnalysis.find({ userId: req.user._id })
        .select('repositoryId issueTitle createdAt')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    res.status(200).json({
      success: true,
      data: {
        recentConversations,
        recentIssues,
      },
    });
  } catch (err) {
    next(err);
  }
}
