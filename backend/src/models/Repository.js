import mongoose from 'mongoose';

const repositorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    githubRepoId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    htmlUrl: {
      type: String,
      required: true,
    },
    defaultBranch: {
      type: String,
      default: 'main',
    },
    language: {
      type: String,
      default: 'Unknown',
    },
    visibility: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
    },
    githubUpdatedAt: {
      type: Date,
      default: null,
    },
    lastIndexedCommit: {
      type: String,
      default: null,
    },
    indexingStatus: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'failed'],
      default: 'pending',
    },
    lastIndexedAt: {
      type: Date,
      default: null,
    },
    lastIndexingError: {
      type: String,
      default: null,
    },
    stats: {
      totalFiles: { type: Number, default: 0 },
      indexedFiles: { type: Number, default: 0 },
      skippedFiles: { type: Number, default: 0 },
      totalChunks: { type: Number, default: 0 },
      durationMs: { type: Number, default: 0 },
    },
    fileTree: {
      type: [
        {
          _id: false,
          path: String,
          language: String,
          size: Number,
        },
      ],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

repositorySchema.index({ userId: 1, fullName: 1 }, { unique: true });

export const Repository = mongoose.model('Repository', repositorySchema);
