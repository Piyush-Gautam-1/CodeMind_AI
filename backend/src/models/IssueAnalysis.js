import mongoose from 'mongoose';

const issueAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    repositoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true,
    },
    issueUrl: { type: String, default: '' },
    issueTitle: { type: String, default: '' },
    issueDescription: { type: String, required: true },
    investigationReport: { type: mongoose.Schema.Types.Mixed, required: true },
    relevantFiles: { type: [String], default: [] },
    sources: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

issueAnalysisSchema.index({ userId: 1, repositoryId: 1, createdAt: -1 });

export const IssueAnalysis = mongoose.model('IssueAnalysis', issueAnalysisSchema);
