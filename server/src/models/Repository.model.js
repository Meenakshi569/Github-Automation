import mongoose from 'mongoose';

const repositorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    githubRepoId: {
      type: String,
      required: true,
    },
    repoName: {
      type: String,
      required: true,
    },
    fullName: {
      type: String,
      required: true,
    },
    owner: {
      type: String,
      required: true,
    },
    defaultBranch: {
      type: String,
      default: 'main',
    },
    private: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      default: null,
    },
    htmlUrl: {
      type: String,
      required: true,
    },
    webhookConfigured: {
      type: Boolean,
      default: false,
    },
    webhookSecret: {
      type: String,
      default: null,
      select: false,
    },
    webhookId: {
      type: String,
      default: null,
    },
    lastWebhookReceived: {
      type: Date,
      default: null,
    },
    installationStatus: {
      type: String,
      enum: ['connected', 'pending', 'failed'],
      default: 'connected',
    },
  },
  {
    timestamps: true,
  }
);

repositorySchema.index({ user: 1, githubRepoId: 1 }, { unique: true });
repositorySchema.index({ user: 1, createdAt: -1 });
repositorySchema.index({ fullName: 1 });

export const Repository = mongoose.model('Repository', repositorySchema);
