import { Rule } from '../models/Rule.model.js';
import { RuleExecution } from '../models/RuleExecution.model.js';
import { Repository } from '../models/Repository.model.js';
import { User } from '../models/User.model.js';
import * as encryptionService from './encryption.service.js';
import logger from '../utils/logger.js';

const GITHUB_API_BASE = 'https://api.github.com';

function getValueAtPath(source, path) {
  if (!source || !path) {
    return undefined;
  }

  return path.split('.').reduce((current, segment) => {
    if (current == null) {
      return undefined;
    }

    return current[segment];
  }, source);
}

function compareValues(actual, operator, expected) {
  switch (operator) {
    case 'equals':
      return actual === expected;
    case 'not_equals':
      return actual !== expected;
    case 'contains':
      return String(actual).includes(String(expected));
    case 'is_empty':
      return actual === undefined || actual === null || actual === '';
    case 'matches':
      if (typeof expected !== 'string' || typeof actual !== 'string') {
        return false;
      }
      return new RegExp(expected).test(actual);
    default:
      return false;
  }
}

function parseRepositoryFullName(fullName) {
  if (!fullName || typeof fullName !== 'string') {
    return null;
  }

  const parts = fullName.split('/');
  if (parts.length !== 2) {
    return null;
  }

  return {
    owner: parts[0],
    repo: parts[1],
  };
}

async function githubRequest(path, accessToken, options = {}) {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let body;

  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const message = body?.message || `GitHub API request failed with status ${response.status}`;
    throw new Error(message);
  }

  return body;
}

async function getRepositoryAccessToken(repositoryFullName) {
  if (!repositoryFullName) {
    throw new Error('Repository full name is missing');
  }

  const repository = await Repository.findOne({ fullName: repositoryFullName });

  if (!repository) {
    throw new Error(`Connected repository not found: ${repositoryFullName}`);
  }

  const user = await User.findById(repository.user).select('+githubAccessToken');

  if (!user || !user.githubAccessToken) {
    throw new Error('GitHub access token unavailable for repository owner');
  }

  return encryptionService.decrypt(user.githubAccessToken);
}

async function executeAction(action, normalizedEvent, accessToken, ruleName) {
  if (!action || typeof action !== 'object') {
    return { status: 'success' };
  }

  const actionType = action.type;
  const repositoryFullName = normalizedEvent.repository?.fullName;
  const issueNumber = normalizedEvent.issue?.number;
  const repoParts = parseRepositoryFullName(repositoryFullName);

  logger.info(`Executing rule: ${ruleName}`, {
    ruleName,
    repository: repositoryFullName,
    issueNumber,
    actionType,
    action,
  });

  if (!repoParts) {
    throw new Error(`Invalid repository full name: ${repositoryFullName}`);
  }

  if (!issueNumber) {
    throw new Error('Issue number is missing from event payload');
  }

  if (actionType === 'add_label') {
    const label = action.label;

    if (!label) {
      throw new Error('Label is required for add_label action');
    }

    logger.info(`Adding label "${label}" to issue #${issueNumber}`, {
      repository: repositoryFullName,
      issueNumber,
      label,
    });

    await githubRequest(
      `/repos/${repoParts.owner}/${repoParts.repo}/issues/${issueNumber}/labels`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ labels: [label] }),
      }
    );

    logger.info('Label added successfully', {
      repository: repositoryFullName,
      issueNumber,
      label,
    });

    return { status: 'success', actionType };
  }

  if (actionType === 'post_comment') {
    const comment = action.comment;

    if (!comment) {
      throw new Error('Comment body is required for post_comment action');
    }

    logger.info(`Posting comment to issue #${issueNumber}`, {
      repository: repositoryFullName,
      issueNumber,
      commentPreview: comment.slice(0, 120),
    });

    await githubRequest(
      `/repos/${repoParts.owner}/${repoParts.repo}/issues/${issueNumber}/comments`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ body: comment }),
      }
    );

    logger.info('Comment posted successfully', {
      repository: repositoryFullName,
      issueNumber,
    });

    return { status: 'success', actionType };
  }

  if (actionType === 'slack_notify') {
    return { status: 'success', actionType };
  }

  return { status: 'success', actionType };
}

export function normalizeEventForRules(event) {
  const repositoryFullName = event.repositoryFullName || event.repository?.fullName || null;
  const repositoryName = event.repositoryName || event.repository?.name || null;
  const repositoryOwner = event.repository?.owner || null;

  return {
    event: event.eventType || event.event || null,
    action: event.action || null,
    repository: {
      id: event.repositoryId || event.repository?.id || null,
      name: repositoryName,
      fullName: repositoryFullName,
      owner: repositoryOwner,
    },
    sender: {
      login: event.senderUsername || event.sender?.login || null,
    },
    issue: {
      number: event.issueNumber ?? null,
      title: event.issueTitle ?? null,
      labels: Array.isArray(event.labels) ? event.labels : [],
    },
    pull_request: {
      number: event.pullRequestNumber ?? null,
      title: event.pullRequestTitle ?? null,
      merged: event.merged ?? false,
      draft: event.draft ?? false,
      labels: Array.isArray(event.labels) ? event.labels : [],
    },
    ref: event.branch || event.ref || null,
    commits: Array.isArray(event.commitMessages)
      ? event.commitMessages.map((message) => ({ message }))
      : [],
  };
}

export function ruleMatchesEvent(rule, normalizedEvent) {
  if (!rule || !normalizedEvent) {
    return false;
  }

  const trigger = rule.trigger || {};

  if (trigger.event && normalizedEvent.event !== trigger.event) {
    return false;
  }

  if (trigger.action && trigger.action !== normalizedEvent.action) {
    return false;
  }

  if (!Array.isArray(rule.conditions)) {
    return true;
  }

  return rule.conditions.every((condition) => {
    const actualValue = getValueAtPath(normalizedEvent, condition.field);
    return compareValues(actualValue, condition.operator, condition.value);
  });
}

export async function executeRulesForEvent(event) {
  if (!event || !event._id) {
    return [];
  }

  const normalizedEvent = normalizeEventForRules(event);
  const rules = await Rule.find({
    repositoryFullName: normalizedEvent.repository.fullName,
    enabled: true,
  }).sort({ priority: 1, createdAt: 1 });

  const results = [];
  let accessToken = null;

  try {
    accessToken = await getRepositoryAccessToken(normalizedEvent.repository.fullName);
  } catch (error) {
    logger.error('Failed to retrieve GitHub access token for rule execution', {
      eventId: event._id,
      repository: normalizedEvent.repository.fullName,
      error: error.message,
    });
  }

  for (const rule of rules) {
    if (!ruleMatchesEvent(rule, normalizedEvent)) {
      continue;
    }

    try {
      const actions = Array.isArray(rule.actions) ? rule.actions : [];
      for (const action of actions) {
        await executeAction(action, normalizedEvent, accessToken, rule.name);
      }

      await RuleExecution.create({
        eventId: event._id,
        ruleId: rule._id,
        status: 'success',
        executedAt: new Date(),
      });

      results.push({ ruleId: rule._id, status: 'success' });
    } catch (error) {
      logger.error('Rule execution failed', {
        ruleId: rule._id,
        eventId: event._id,
        error: error.message,
      });

      await RuleExecution.create({
        eventId: event._id,
        ruleId: rule._id,
        status: 'failed',
        executedAt: new Date(),
        error: error.message,
      });

      results.push({ ruleId: rule._id, status: 'failed', error: error.message });
    }
  }

  return results;
}
