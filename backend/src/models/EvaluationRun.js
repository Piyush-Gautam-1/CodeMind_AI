import mongoose from 'mongoose';

const evaluationRunSchema = new mongoose.Schema(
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
    precisionAt5: { type: Number, default: null },
    totalCases: { type: Number, default: 0 },
    cases: { type: [mongoose.Schema.Types.Mixed], default: [] },
    docCoverageRatio: { type: Number, default: null },
    eligibleSymbols: { type: Number, default: 0 },
    documentedSymbols: { type: Number, default: 0 },
    humanReview: {
      reviewed: { type: Boolean, default: false },
      answerCorrectness: { type: Number, default: null },
      citationAccuracy: { type: Number, default: null },
      hallucinationRate: { type: Number, default: null },
      notes: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

evaluationRunSchema.index({ userId: 1, createdAt: -1 });

export const EvaluationRun = mongoose.model('EvaluationRun', evaluationRunSchema);
