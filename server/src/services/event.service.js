import { Event } from '../models/Event.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';

const SUPPORTED_EVENTS = ['issues', 'pull_request', 'push'];

function getLabelNames(labelObjects) {
  if (!Array.isArray(labelObjects)) {
    return [];
  }

  return labelObjects
    .map((label) => {
      if (typeof label === 'string') {
        return label;
      }

      return label?.name ?? null;
    })
    .filter(Boolean);
}

function extractIssueFields(payload) {
  const issue = payload.issue;
  return {
    issueNumber: issue?.number ?? null,
    issueTitle: issue?.title ?? null,
    labels: getLabelNames(issue?.labels),
    action: payload.action ?? null,
  };
}

function extractPullRequestFields(payload) {
  const pullRequest = payload.pull_request;
  return {
    pullRequestNumber: pullRequest?.number ?? null,
    pullRequestTitle: pullRequest?.title ?? null,
    labels: getLabelNames(pullRequest?.labels),
    action: payload.action ?? null,
    merged: pullRequest?.merged ?? false,
    draft: pullRequest?.draft ?? false,
  };
}

function extractPushFields(payload) {
  const ref = payload.ref;
  const branch = typeof ref === 'string' ? ref.replace(/^refs\/heads\//, '') : null;
  const commits = Array.isArray(payload.commits) ? payload.commits : [];

  return {
    branch,
    commitCount: commits.length,
    commitMessages: commits.map((commit) => commit?.message).filter(Boolean),
    action: 'push',
  };
}

function buildEventDocument({ deliveryId, eventType, payload, repositoryId, repositoryName, repositoryFullName, senderUsername, senderAvatar }) {
  const base = {
    githubDeliveryId: deliveryId,
    eventType,
    repositoryId,
    repositoryName,
    repositoryFullName,
    senderUsername,
    senderAvatar,
    payload,
    processed: true,
    processingStatus: 'completed',
    receivedAt: new Date(),
  };

  if (eventType === 'issues') {
    return {
      ...base,
      ...extractIssueFields(payload),
    };
  }

  if (eventType === 'pull_request') {
    return {
      ...base,
      ...extractPullRequestFields(payload),
    };
  }

  if (eventType === 'push') {
    return {
      ...base,
      ...extractPushFields(payload),
    };
  }

  return base;
}

export async function createEvent(eventData) {
  if (!SUPPORTED_EVENTS.includes(eventData.eventType)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      `Unsupported event type: ${eventData.eventType}`
    );
  }

  try {
    const document = buildEventDocument(eventData);
    const event = new Event(document);
    return await event.save();
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.githubDeliveryId) {
      return null;
    }

    throw error;
  }
}

export async function listEvents({ page = 1, limit = 20, repository, eventType, search }) {
  const pageNumber = Math.max(1, Number(page) || 1);
  const limitNumber = Math.min(100, Math.max(1, Number(limit) || 20));
  const query = {};

  if (repository) {
    query.repositoryFullName = { $regex: new RegExp(repository, 'i') };
  }

  if (eventType) {
    query.eventType = eventType;
  }

  if (search) {
    const searchRegex = new RegExp(search, 'i');
    query.$or = [
      { repositoryFullName: searchRegex },
      { repositoryName: searchRegex },
      { senderUsername: searchRegex },
      { issueTitle: searchRegex },
      { pullRequestTitle: searchRegex },
    ];
  }

  const skip = (pageNumber - 1) * limitNumber;
  const events = await Event.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNumber);

  const total = await Event.countDocuments(query);

  return {
    events,
    meta: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages: Math.ceil(total / limitNumber),
    },
  };
}

export async function getEventById(id) {
  const event = await Event.findById(id);

  if (!event) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Event not found');
  }

  return event;
}
