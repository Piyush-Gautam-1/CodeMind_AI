import mongoose from 'mongoose';
import { IssueAnalysis } from '../models/IssueAnalysis.js';
import { Repository } from '../models/Repository.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { decryptText } from '../utils/crypto.js';
import { fetchGitHubIssue } from '../services/githubService.js';
import { analyzeIssueInAI } from '../services/aiServiceClient.js';

export async function analyzeIssue(req, res, next) {
  try {
    const { repositoryId, issueUrl, issueTitle, issueDescription } = req.body;

    if (!repositoryId || !mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Valid repositoryId is required.', 400);
    }

    const repository = await Repository.findOne({
      _id: repositoryId,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }
    if (repository.indexingStatus !== 'completed') {
      throw new AppError('Repository must be indexed before analyzing issues.', 400);
    }

    let resolvedTitle = issueTitle || '';
    let resolvedDesc = issueDescription || '';

    if (issueUrl && String(issueUrl).trim()) {
      const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
      const token = userWithToken?.githubAccessToken
        ? decryptText(userWithToken.githubAccessToken)
        : null;
      const ghIssue = await fetchGitHubIssue(issueUrl, token);
      resolvedTitle = resolvedTitle || ghIssue.issueTitle;
      resolvedDesc = resolvedDesc || ghIssue.issueDescription || ghIssue.issueTitle;
    }

    if (!resolvedDesc.trim()) {
      throw new AppError('Provide either a valid issueUrl or an issueDescription.', 400);
    }

    const aiData = await analyzeIssueInAI({
      repositoryId: repository._id,
      issueTitle: resolvedTitle || 'Issue Investigation',
      issueDescription: resolvedDesc,
    });

    const analysis = await IssueAnalysis.create({
      userId: req.user._id,
      repositoryId: repository._id,
      issueUrl: issueUrl || '',
      issueTitle: resolvedTitle || 'Issue Investigation',
      issueDescription: resolvedDesc,
      investigationReport: aiData.investigation_report || {},
      relevantFiles: aiData.relevant_files || [],
      sources: aiData.sources || [],
    });

    res.status(201).json({
      success: true,
      data: { analysis },
    });
  } catch (err) {
    if (err.response?.data?.detail) {
      return next(new AppError(err.response.data.detail, err.response.status || 502));
    }
    return next(err);
  }
}

export async function getIssueAnalysis(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid analysis ID.', 400);
    }

    const analysis = await IssueAnalysis.findOne({
      _id: id,
      userId: req.user._id,
    });
    if (!analysis) {
      throw new AppError('Issue analysis not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: { analysis },
    });
  } catch (err) {
    next(err);
  }
}

export async function listRepositoryIssues(req, res, next) {
  try {
    const { repositoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Invalid repositoryId.', 400);
    }

    const analyses = await IssueAnalysis.find({
      userId: req.user._id,
      repositoryId,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: { analyses },
    });
  } catch (err) {
    next(err);
  }
}
