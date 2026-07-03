import mongoose from 'mongoose';
import { User } from '../models/User.model.js';
import { Repository } from '../models/Repository.model.js';
import { Rule } from '../models/Rule.model.js';
import { Event } from '../models/Event.model.js';
import { RuleExecution } from '../models/RuleExecution.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';

function getObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null;
}

function mapStatus(webhookConfigured) {
  return webhookConfigured ? 'Configured' : 'Not configured';
}

export async function getSettings(userId) {
  const userObjectId = getObjectId(userId);

  const user = await User.findById(userObjectId)
    .select('displayName email username avatarUrl createdAt githubAccessToken')
    .lean();

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'User not found');
  }

  const connectedRepositories = await Repository.find({ user: userObjectId })
    .select('repoName fullName webhookConfigured lastWebhookReceived')
    .lean();

  const repositoryFullNames = connectedRepositories.map((repo) => repo.fullName);

  const [totalRules, enabledRules, totalEvents, totalExecutions] = await Promise.all([
    Rule.countDocuments({ userId: userObjectId }),
    Rule.countDocuments({ userId: userObjectId, enabled: true }),
    repositoryFullNames.length > 0
      ? Event.countDocuments({ repositoryFullName: { $in: repositoryFullNames } })
      : 0,
    RuleExecution.countDocuments({ ruleId: { $in: await Rule.find({ userId: userObjectId }).distinct('_id') } }),
  ]);

  const webhookConfiguredCount = connectedRepositories.filter((repo) => repo.webhookConfigured).length;

  return {
    user: {
      name: user.displayName || null,
      email: user.email || null,
      githubUsername: user.username || null,
      githubAvatar: user.avatarUrl || null,
      accountCreatedAt: user.createdAt,
    },
    github: {
      connected: Boolean(user.githubAccessToken),
      totalConnectedRepositories: connectedRepositories.length,
      webhookConfiguredCount,
    },
    statistics: {
      totalRules,
      enabledRules,
      totalEvents,
      totalRuleExecutions: totalExecutions,
    },
    webhookStatus: connectedRepositories.map((repo) => ({
      repository: repo.fullName,
      webhookConfigured: repo.webhookConfigured,
      lastWebhookReceived: repo.lastWebhookReceived,
      status: mapStatus(repo.webhookConfigured),
    })),
  };
}

export async function disconnectGitHub(userId) {
  const userObjectId = getObjectId(userId);

  const user = await User.findById(userObjectId).select('+githubAccessToken');

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'User not found');
  }

  await User.updateOne(
    { _id: userObjectId },
    { $unset: { githubAccessToken: '', githubRefreshToken: '' } }
  );

  return {
    connected: false,
  };
}

export async function deleteAccount(userId) {
  const userObjectId = getObjectId(userId);

  const user = await User.findById(userObjectId);

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'User not found');
  }

  const repositories = await Repository.find({ user: userObjectId }).select('fullName').lean();
  const repositoryFullNames = repositories.map((repo) => repo.fullName);

  const ruleIds = await Rule.find({ userId: userObjectId }).distinct('_id');

  await Promise.all([
    Repository.deleteMany({ user: userObjectId }),
    Rule.deleteMany({ userId: userObjectId }),
    Event.deleteMany({ repositoryFullName: { $in: repositoryFullNames } }),
    RuleExecution.deleteMany({ ruleId: { $in: ruleIds } }),
    User.deleteOne({ _id: userObjectId }),
  ]);

  return { success: true };
}
