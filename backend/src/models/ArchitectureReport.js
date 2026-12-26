import mongoose from 'mongoose';

const architectureReportSchema = new mongoose.Schema(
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
    report: { type: mongoose.Schema.Types.Mixed, required: true },
    mermaidDiagram: { type: String, default: '' },
    sources: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

architectureReportSchema.index({ userId: 1, repositoryId: 1 }, { unique: true });

export const ArchitectureReport = mongoose.model(
  'ArchitectureReport',
  architectureReportSchema
);
