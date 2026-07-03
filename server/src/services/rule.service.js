import { Rule } from '../models/Rule.model.js';
import { Repository } from '../models/Repository.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';

function serializeRule(rule) {
  return {
    id: rule._id.toString(),
    name: rule.name,
    repositoryId: rule.repositoryId?.toString?.() || rule.repositoryId,
    repositoryFullName: rule.repositoryFullName,
    triggerEvent: rule.triggerEvent,
    actionType: rule.actionType,
    actionConfig: rule.actionConfig,
    enabled: rule.enabled,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
  };
}

function buildActionConfig(actionType, actionConfig) {
  if (actionType === 'add_label') {
    return { label: actionConfig?.label || '' };
  }

  if (actionType === 'post_comment') {
    return { comment: actionConfig?.comment || '' };
  }

  return actionConfig || {};
}

export function normalizeRulePayload(payload, repository) {
  const actionType = payload.actionType;
  const actionConfig = buildActionConfig(actionType, payload.actionConfig || {});

  return {
    name: payload.name?.trim(),
    repositoryId: payload.repositoryId,
    repositoryFullName: repository?.fullName || null,
    triggerEvent: payload.triggerEvent,
    actionType,
    actionConfig,
    enabled: payload.enabled !== false,
    trigger: {
      event: payload.triggerEvent,
    },
    actions: [
      {
        type: actionType,
        ...actionConfig,
      },
    ],
  };
}

export async function listRulesForUser(userId) {
  const rules = await Rule.find({ userId }).sort({ createdAt: -1 });
  return rules.map(serializeRule);
}

export async function getRuleForUser(userId, ruleId) {
  const rule = await Rule.findOne({ _id: ruleId, userId });

  if (!rule) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Rule not found');
  }

  return serializeRule(rule);
}

export async function createRuleForUser(userId, payload) {
  const repository = await Repository.findOne({ _id: payload.repositoryId, user: userId });

  if (!repository) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Connected repository not found');
  }

  const normalized = normalizeRulePayload(payload, repository);
  const existing = await Rule.findOne({
    userId,
    repositoryId: normalized.repositoryId,
    triggerEvent: normalized.triggerEvent,
    actionType: normalized.actionType,
    actionConfig: normalized.actionConfig,
  });

  if (existing) {
    throw new ApiError(HTTP_STATUS.CONFLICT, ERROR_CODES.CONFLICT, 'Rule already exists');
  }

  const rule = await Rule.create({
    ...normalized,
    userId,
  });

  return serializeRule(rule);
}

export async function updateRuleForUser(userId, ruleId, payload) {
  const rule = await Rule.findOne({ _id: ruleId, userId });

  if (!rule) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Rule not found');
  }

  const repository = payload.repositoryId
    ? await Repository.findOne({ _id: payload.repositoryId, user: userId })
    : null;

  if (payload.repositoryId && !repository) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Connected repository not found');
  }

  const normalized = normalizeRulePayload(
    {
      ...rule.toObject(),
      ...payload,
      actionConfig: payload.actionConfig || rule.actionConfig,
    },
    repository || { fullName: rule.repositoryFullName }
  );

  const existing = await Rule.findOne({
    _id: { $ne: ruleId },
    userId,
    repositoryId: normalized.repositoryId,
    triggerEvent: normalized.triggerEvent,
    actionType: normalized.actionType,
    actionConfig: normalized.actionConfig,
  });

  if (existing) {
    throw new ApiError(HTTP_STATUS.CONFLICT, ERROR_CODES.CONFLICT, 'Rule already exists');
  }

  Object.assign(rule, normalized);
  await rule.save();
  return serializeRule(rule);
}

export async function deleteRuleForUser(userId, ruleId) {
  const rule = await Rule.findOneAndDelete({ _id: ruleId, userId });

  if (!rule) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Rule not found');
  }

  return { id: rule._id.toString() };
}
