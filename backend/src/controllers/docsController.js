import mongoose from 'mongoose';
import { Documentation } from '../models/Documentation.js';
import { Repository } from '../models/Repository.js';
import { AppError } from '../utils/AppError.js';
import { generateDocsInAI } from '../services/aiServiceClient.js';

export async function generateDocs(req, res, next) {
  try {
    const { repositoryId, category = 'readme' } = req.body;
    if (!repositoryId || !mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Valid repositoryId is required.', 400);
    }

    const repository = await Repository.findOne({
      _id: repositoryId,
      userId: req.user._id,
    }).select('+fileTree');
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }
    if (repository.indexingStatus !== 'completed') {
      throw new AppError('Repository must be indexed before generating docs.', 400);
    }

    const aiData = await generateDocsInAI({
      repositoryId: repository._id,
      fullName: repository.fullName,
      category,
      fileTree: repository.fileTree || [],
    });

    const doc = await Documentation.findOneAndUpdate(
      { userId: req.user._id, repositoryId: repository._id, category },
      {
        content: aiData.content || '',
        sources: aiData.sources || [],
      },
      { upsert: true, new: true }
    );

    res.status(200).json({
      success: true,
      data: { documentation: doc },
    });
  } catch (err) {
    if (err.response?.data?.detail) {
      return next(new AppError(err.response.data.detail, err.response.status || 502));
    }
    return next(err);
  }
}

export async function getDocs(req, res, next) {
  try {
    const { repositoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Invalid repositoryId.', 400);
    }

    const docs = await Documentation.find({
      userId: req.user._id,
      repositoryId,
    }).sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      data: { docs },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateDoc(req, res, next) {
  try {
    const { docId } = req.params;
    const { content } = req.body;
    if (!mongoose.Types.ObjectId.isValid(docId)) {
      throw new AppError('Invalid docId.', 400);
    }
    if (typeof content !== 'string') {
      throw new AppError('Document content is required.', 400);
    }

    const doc = await Documentation.findOneAndUpdate(
      { _id: docId, userId: req.user._id },
      { content },
      { new: true }
    );
    if (!doc) {
      throw new AppError('Documentation not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: { documentation: doc },
    });
  } catch (err) {
    next(err);
  }
}

export async function exportDocs(req, res, next) {
  try {
    const { repositoryId } = req.params;
    const category = req.query.category || 'readme';
    if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Invalid repositoryId.', 400);
    }

    const doc = await Documentation.findOne({
      userId: req.user._id,
      repositoryId,
      category,
    });
    if (!doc) {
      throw new AppError('Documentation not found for this category.', 404);
    }

    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${category}.md"`
    );
    res.status(200).send(doc.content);
  } catch (err) {
    next(err);
  }
}
