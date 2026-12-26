import mongoose from 'mongoose';

const indexingJobSchema = new mongoose.Schema(
  {
    repositoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'failed'],
      default: 'pending',
    },
    totalFiles: { type: Number, default: 0 },
    processedFiles: { type: Number, default: 0 },
    skippedFiles: { type: Number, default: 0 },
    totalChunks: { type: Number, default: 0 },
    commitSha: { type: String, default: null },
    durationMs: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    errorMessage: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

indexingJobSchema.index({ repositoryId: 1, createdAt: -1 });

export const IndexingJob = mongoose.model('IndexingJob', indexingJobSchema);
