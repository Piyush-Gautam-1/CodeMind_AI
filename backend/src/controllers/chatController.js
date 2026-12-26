import mongoose from 'mongoose';
import { Conversation } from '../models/Conversation.js';
import { Repository } from '../models/Repository.js';
import { AppError } from '../utils/AppError.js';
import {
  askCodebaseInAI,
  searchCodebaseInAI,
} from '../services/aiServiceClient.js';

export async function askChat(req, res, next) {
  try {
    const { repositoryId, conversationId, message, fileFilter } = req.body;

    if (!repositoryId || !mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Valid repositoryId is required.', 400);
    }
    if (!message || typeof message !== 'string' || !message.trim()) {
      throw new AppError('Message is required.', 400);
    }

    const repository = await Repository.findOne({
      _id: repositoryId,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }
    if (repository.indexingStatus !== 'completed') {
      throw new AppError(
        'Repository must be indexed before asking codebase questions.',
        400
      );
    }

    let conversation = null;
    if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        throw new AppError('Invalid conversationId.', 400);
      }
      conversation = await Conversation.findOne({
        _id: conversationId,
        userId: req.user._id,
        repositoryId: repository._id,
      });
      if (!conversation) {
        throw new AppError('Conversation not found.', 404);
      }
    } else {
      const cleanTitle = message.trim().slice(0, 60);
      conversation = await Conversation.create({
        userId: req.user._id,
        repositoryId: repository._id,
        title: cleanTitle,
        messages: [],
      });
    }

    const history = conversation.messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const aiResponse = await askCodebaseInAI({
      repositoryId: repository._id,
      query: message.trim(),
      history,
      fileFilter: fileFilter || null,
    });

    conversation.messages.push({
      role: 'user',
      content: message.trim(),
      sources: [],
    });

    const assistantMsg = {
      role: 'assistant',
      content: aiResponse.answer,
      sources: aiResponse.sources || [],
    };
    conversation.messages.push(assistantMsg);
    await conversation.save();

    res.status(200).json({
      success: true,
      data: {
        conversation,
        insufficientEvidence: Boolean(aiResponse.insufficient_evidence),
      },
    });
  } catch (err) {
    if (err.response?.data?.detail) {
      return next(new AppError(err.response.data.detail, err.response.status || 502));
    }
    return next(err);
  }
}

export async function getChatHistory(req, res, next) {
  try {
    const { repositoryId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Invalid repositoryId.', 400);
    }

    const repository = await Repository.findOne({
      _id: repositoryId,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }

    const conversations = await Conversation.find({
      userId: req.user._id,
      repositoryId: repository._id,
    }).sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      data: { conversations },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(req, res, next) {
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new AppError('Invalid conversationId.', 400);
    }

    const deleted = await Conversation.findOneAndDelete({
      _id: conversationId,
      userId: req.user._id,
    });
    if (!deleted) {
      throw new AppError('Conversation not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Conversation deleted.',
    });
  } catch (err) {
    next(err);
  }
}

export async function searchFunctions(req, res, next) {
  try {
    const { repositoryId, query, language, topK } = req.body;
    if (!repositoryId || !mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Valid repositoryId is required.', 400);
    }
    if (!query || typeof query !== 'string' || !query.trim()) {
      throw new AppError('Search query is required.', 400);
    }

    const repository = await Repository.findOne({
      _id: repositoryId,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }
    if (repository.indexingStatus !== 'completed') {
      throw new AppError('Repository must be indexed before searching.', 400);
    }

    const data = await searchCodebaseInAI({
      repositoryId: repository._id,
      query: query.trim(),
      language: language || null,
      topK: topK || 10,
    });

    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}
