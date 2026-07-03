import mongoose from 'mongoose';

const ruleSchema = new mongoose.Schema(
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
    repositoryFullName: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: null,
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    priority: {
      type: Number,
      default: 100,
      index: true,
    },
    triggerEvent: {
      type: String,
      required: true,
      enum: ['push', 'issues', 'pull_request'],
    },
    actionType: {
      type: String,
      required: true,
    },
    actionConfig: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    trigger: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    conditions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    actions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export const Rule = mongoose.model('Rule', ruleSchema);
