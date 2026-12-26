import mongoose from 'mongoose';
import { Repository } from '../models/Repository.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { decryptText } from '../utils/crypto.js';
import { fetchRawFileFromGitHub } from '../services/githubService.js';
import { reviewCodeInAI } from '../services/aiServiceClient.js';

export async function runCodeReview(req, res, next) {
  try {
    const { repositoryId, filePath, codeSnippet } = req.body;
    let repository = null;

    if (repositoryId) {
      if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
        throw new AppError('Valid repositoryId is required.', 400);
      }
      repository = await Repository.findOne({
        _id: repositoryId,
        userId: req.user._id,
      });
      if (!repository) {
        throw new AppError('Repository not found.', 404);
      }
    }

    let targetCode = codeSnippet ? String(codeSnippet) : '';
    if (!targetCode.trim() && filePath) {
      if (!repository) {
        throw new AppError('Selecting a file requires a repositoryId.', 400);
      }
      const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
      const token = userWithToken?.githubAccessToken
        ? decryptText(userWithToken.githubAccessToken)
        : null;
      const ref = repository.lastIndexedCommit || repository.defaultBranch || 'main';
      targetCode = await fetchRawFileFromGitHub(
        repository.fullName,
        filePath,
        ref,
        token
      );
    }

    if (!targetCode.trim()) {
      throw new AppError('Provide either a filePath or a codeSnippet to review.', 400);
    }

    const review = await reviewCodeInAI({
      repositoryId: repository ? repository._id : '',
      filePath: filePath || null,
      codeSnippet: targetCode,
    });

    res.status(200).json({
      success: true,
      data: { review },
    });
  } catch (err) {
    if (err.response?.data?.detail) {
      return next(new AppError(err.response.data.detail, err.response.status || 502));
    }
    return next(err);
  }
}
