import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    githubDeliveryId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      index: true,
    },
    action: {
      type: String,
      default: null,
    },
    repositoryId: {
      type: String,
      required: true,
      index: true,
    },
    repositoryName: {
      type: String,
      default: null,
    },
    repositoryFullName: {
      type: String,
      required: true,
    },
    senderUsername: {
      type: String,
      default: null,
    },
    senderAvatar: {
      type: String,
      default: null,
    },
    issueNumber: {
      type: Number,
      default: null,
    },
    issueTitle: {
      type: String,
      default: null,
    },
    pullRequestNumber: {
      type: Number,
      default: null,
    },
    pullRequestTitle: {
      type: String,
      default: null,
    },
    merged: {
      type: Boolean,
      default: false,
    },
    draft: {
      type: Boolean,
      default: false,
    },
    labels: {
      type: [String],
      default: [],
    },
    branch: {
      type: String,
      default: null,
    },
    commitCount: {
      type: Number,
      default: null,
    },
    commitMessages: {
      type: [String],
      default: [],
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    processed: {
      type: Boolean,
      default: false,
    },
    processingStatus: {
      type: String,
      default: 'pending',
    },
    receivedAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Event = mongoose.model('Event', eventSchema);
