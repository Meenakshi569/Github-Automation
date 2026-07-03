import crypto from 'crypto';
import env from '../config/index.js';
import { Repository } from '../models/Repository.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';
import logger from '../utils/logger.js';
import * as encryptionService from './encryption.service.js';
import * as githubWebhook from './github/github.webhook.js';

const SIGNATURE_PREFIX = 'sha256=';

function generateWebhookSecret() {
  return crypto.randomBytes(32).toString('hex');
}

function getWebhookUrl() {
  const baseUrl = env.WEBHOOK_BASE_URL.replace(/\/$/, '');
  return `${baseUrl}/api/webhooks/github`;
}

async function getUserAccessToken(userId) {
  const user = await User.findById(userId).select('+githubAccessToken');

  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED, 'Authentication required');
  }

  try {
    return encryptionService.decrypt(user.githubAccessToken);
  } catch {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.UNAUTHORIZED,
      'GitHub access token unavailable. Please sign in again.'
    );
  }
}

export function verifySignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return false;
  }

  if (!signatureHeader.startsWith(SIGNATURE_PREFIX)) {
    return false;
  }

  const receivedSignature = signatureHeader.slice(SIGNATURE_PREFIX.length);
  const expectedSignature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  try {
    const receivedBuffer = Buffer.from(receivedSignature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (receivedBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

function parsePayload(rawBody) {
  try {
    const payload = JSON.parse(rawBody.toString('utf8'));

    if (!payload || typeof payload !== 'object') {
      throw new Error('Invalid payload');
    }

    return payload;
  } catch {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid webhook payload'
    );
  }
}

function getRepositoryFullName(payload) {
  const fullName = payload?.repository?.full_name;

  if (!fullName || typeof fullName !== 'string') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'Missing repository information in webhook payload'
    );
  }

  return fullName;
}

export async function registerWebhook(userId, repoId) {
  const repo = await Repository.findOne({ _id: repoId, user: userId });

  if (!repo) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ERROR_CODES.NOT_FOUND,
      'Connected repository not found'
    );
  }

  if (repo.webhookConfigured && repo.webhookId) {
    return {
      id: repo._id.toString(),
      githubRepoId: repo.githubRepoId,
      repoName: repo.repoName,
      fullName: repo.fullName,
      owner: repo.owner,
      defaultBranch: repo.defaultBranch,
      private: repo.private,
      description: repo.description,
      htmlUrl: repo.htmlUrl,
      webhookConfigured: repo.webhookConfigured,
      installationStatus: repo.installationStatus,
      lastWebhookReceived: repo.lastWebhookReceived,
      createdAt: repo.createdAt,
      updatedAt: repo.updatedAt,
    };
  }

  const accessToken = await getUserAccessToken(userId);
  const secret = generateWebhookSecret();
  const webhookUrl = getWebhookUrl();

  let githubHook;

  try {
    githubHook = await githubWebhook.createRepoWebhook(accessToken, repo.owner, repo.repoName, {
      url: webhookUrl,
      secret,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    logger.error('Failed to create GitHub webhook', {
      userId,
      repoId,
      fullName: repo.fullName,
      message: error.message,
    });

    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODES.GITHUB_API_ERROR,
      'Failed to create webhook on GitHub'
    );
  }

  repo.webhookId = String(githubHook.id);
  repo.webhookSecret = encryptionService.encrypt(secret);
  repo.webhookConfigured = true;
  await repo.save();

  logger.info('Webhook registered', {
    userId,
    repoId,
    fullName: repo.fullName,
    webhookId: repo.webhookId,
  });

  return {
    id: repo._id.toString(),
    githubRepoId: repo.githubRepoId,
    repoName: repo.repoName,
    fullName: repo.fullName,
    owner: repo.owner,
    defaultBranch: repo.defaultBranch,
    private: repo.private,
    description: repo.description,
    htmlUrl: repo.htmlUrl,
    webhookConfigured: repo.webhookConfigured,
    installationStatus: repo.installationStatus,
    lastWebhookReceived: repo.lastWebhookReceived,
    createdAt: repo.createdAt,
    updatedAt: repo.updatedAt,
  };
}

const SUPPORTED_EVENTS = ['issues', 'pull_request', 'push'];

export async function handleIncomingWebhook(rawBody, headers) {
  const signature = headers['x-hub-signature-256'];
  const event = headers['x-github-event'];
  const deliveryId = headers['x-github-delivery'];

  console.log('Webhook verification start', {
    event,
    deliveryId,
    signaturePresent: Boolean(signature),
  });

  if (!signature) {
    console.log('Missing webhook signature');
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.WEBHOOK_VERIFICATION_FAILED,
      'Missing webhook signature'
    );
  }

  if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'Empty webhook payload'
    );
  }

  if (!deliveryId || typeof deliveryId !== 'string') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'Missing webhook delivery id'
    );
  }

  const payload = parsePayload(rawBody);
  const fullName = getRepositoryFullName(payload);

  console.log('Webhook payload parsed', { fullName, event, deliveryId });

  const repo = await Repository.findOne({ fullName, webhookConfigured: true }).select(
    '+webhookSecret'
  );

  if (!repo || !repo.webhookSecret) {
    console.log('Repository secret missing for webhook', { fullName, event, deliveryId });
    return {
      deliveryId,
      event,
      supported: SUPPORTED_EVENTS.includes(event),
      payload,
      repositoryId: payload.repository?.id ? String(payload.repository.id) : fullName,
      repositoryName: payload.repository?.name ?? null,
      repositoryFullName: fullName,
      senderUsername: payload.sender?.login ?? null,
      senderAvatar: payload.sender?.avatar_url ?? null,
    };
  }

  let secret;

  try {
    secret = encryptionService.decrypt(repo.webhookSecret);
  } catch {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.WEBHOOK_VERIFICATION_FAILED,
      'Webhook verification failed'
    );
  }

  if (!verifySignature(rawBody, signature, secret)) {
    console.log('Invalid webhook signature', { fullName, deliveryId, event });
    logger.warn('Invalid webhook signature', { fullName, deliveryId, event });
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.WEBHOOK_VERIFICATION_FAILED,
      'Invalid webhook signature'
    );
  }

  console.log('Issue event received', { event, deliveryId, fullName });

  repo.lastWebhookReceived = new Date();
  await repo.save();

  const repositoryId = repo.githubRepoId ? String(repo.githubRepoId) : null;
  const senderUsername = payload.sender?.login ?? null;
  const senderAvatar = payload.sender?.avatar_url ?? null;

  logger.info('Webhook received', {
    fullName,
    event: event || 'unknown',
    deliveryId,
  });

  return {
    deliveryId,
    event: event || null,
    supported: SUPPORTED_EVENTS.includes(event),
    payload,
    repositoryId,
    repositoryName: payload.repository?.name ?? null,
    repositoryFullName: fullName,
    senderUsername,
    senderAvatar,
  };
}
