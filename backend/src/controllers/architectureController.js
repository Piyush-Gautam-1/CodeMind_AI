import mongoose from 'mongoose';
import { ArchitectureReport } from '../models/ArchitectureReport.js';
import { Repository } from '../models/Repository.js';
import { AppError } from '../utils/AppError.js';
import { analyzeArchitectureInAI } from '../services/aiServiceClient.js';

export async function analyzeArchitecture(req, res, next) {
  try {
    const { repositoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Invalid repositoryId.', 400);
    }

    const repository = await Repository.findOne({
      _id: repositoryId,
      userId: req.user._id,
    }).select('+fileTree');
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }
    if (repository.indexingStatus !== 'completed') {
      throw new AppError('Repository must be indexed before analyzing architecture.', 400);
    }

    const aiData = await analyzeArchitectureInAI({
      repositoryId: repository._id,
      fullName: repository.fullName,
      fileTree: repository.fileTree || [],
    });

    const reportDoc = await ArchitectureReport.findOneAndUpdate(
      { userId: req.user._id, repositoryId: repository._id },
      {
        report: aiData.report || {},
        mermaidDiagram: aiData.mermaid_diagram || '',
        sources: aiData.sources || [],
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      data: { architecture: reportDoc },
    });
  } catch (err) {
    if (err.response?.data?.detail) {
      return next(new AppError(err.response.data.detail, err.response.status || 502));
    }
    return next(err);
  }
}

export async function getArchitecture(req, res, next) {
  try {
    const { repositoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Invalid repositoryId.', 400);
    }

    const architecture = await ArchitectureReport.findOne({
      userId: req.user._id,
      repositoryId,
    });

    res.status(200).json({
      success: true,
      data: { architecture },
    });
  } catch (err) {
    next(err);
  }
}
