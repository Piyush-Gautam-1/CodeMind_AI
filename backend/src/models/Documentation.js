import mongoose from 'mongoose';

const documentationSchema = new mongoose.Schema(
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
    category: {
      type: String,
      enum: [
        'readme',
        'architecture',
        'folders',
        'api',
        'functions',
        'classes',
        'setup',
        'database',
      ],
      required: true,
    },
    content: { type: String, required: true },
    sources: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

documentationSchema.index(
  { userId: 1, repositoryId: 1, category: 1 },
  { unique: true }
);

export const Documentation = mongoose.model('Documentation', documentationSchema);
