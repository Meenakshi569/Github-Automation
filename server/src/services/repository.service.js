import { Repository } from '../models/Repository.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';
import * as encryptionService from './encryption.service.js';
import * as githubApi from './github/github.api.js';
import * as webhookService from './webhook.service.js';
import logger from '../utils/logger.js';

async function getUserWithToken(userId) {
  const user = await User.findById(userId).select('+githubAccessToken');

  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED, 'Authentication required');
  }

  return user;
}

function decryptAccessToken(user) {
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

function formatRepository(repo) {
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
    lastWebhookReceived: repo.lastWebhookReceived,
    installationStatus: repo.installationStatus,
    createdAt: repo.createdAt,
    updatedAt: repo.updatedAt,
  };
}

export async function listGitHubRepositories(userId) {
  const user = await getUserWithToken(userId);
  const accessToken = decryptAccessToken(user);

  try {
    return await githubApi.fetchOwnedRepositories(accessToken, user.username);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    logger.error('Failed to fetch GitHub repositories', { userId, message: error.message });
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODES.GITHUB_API_ERROR,
      'Failed to fetch repositories from GitHub'
    );
  }
}

export async function listConnectedRepositories(userId) {
  try {
    const repos = await Repository.find({ user: userId }).sort({ createdAt: -1 });
    return repos.map(formatRepository);
  } catch (error) {
    logger.error('Failed to list connected repositories', { userId, message: error.message });
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
      'Failed to fetch connected repositories'
    );
  }
}

export async function connectRepository(userId, repositoryId) {
  const user = await getUserWithToken(userId);
  const accessToken = decryptAccessToken(user);
  const githubRepoId = String(repositoryId);

  const existing = await Repository.findOne({ user: userId, githubRepoId });

  if (existing) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.CONFLICT,
      'Repository is already connected'
    );
  }

  let githubRepo;

  try {
    githubRepo = await githubApi.fetchRepositoryById(accessToken, githubRepoId);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    logger.error('Failed to validate repository ownership', {
      userId,
      repositoryId: githubRepoId,
      message: error.message,
    });

    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODES.GITHUB_API_ERROR,
      'Failed to validate repository on GitHub'
    );
  }

  if (githubRepo.owner.login !== user.username) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODES.FORBIDDEN,
      'You do not own this repository'
    );
  }

  try {
    const repo = await Repository.create({
      user: userId,
      githubRepoId,
      repoName: githubRepo.name,
      fullName: githubRepo.full_name,
      owner: githubRepo.owner.login,
      defaultBranch: githubRepo.default_branch || 'main',
      private: githubRepo.private,
      description: githubRepo.description,
      htmlUrl: githubRepo.html_url,
      webhookConfigured: false,
      installationStatus: 'connected',
    });

    logger.info('Repository connected', {
      userId,
      githubRepoId,
      fullName: repo.fullName,
    });

    try {
      return await webhookService.registerWebhook(userId, repo._id.toString());
    } catch (error) {
      logger.warn('Webhook auto-registration failed after connect', {
        userId,
        githubRepoId,
        fullName: repo.fullName,
        message: error.message,
      });

      return formatRepository(repo);
    }
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.CONFLICT,
        'Repository is already connected'
      );
    }

    logger.error('Failed to save connected repository', {
      userId,
      repositoryId: githubRepoId,
      message: error.message,
    });

    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
      'Failed to connect repository'
    );
  }
}

export async function configureWebhook(userId, repoId) {
  return webhookService.registerWebhook(userId, repoId);
}

export async function disconnectRepository(userId, repoId) {
  try {
    const repo = await Repository.findOneAndDelete({ _id: repoId, user: userId });

    if (!repo) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND,
        'Connected repository not found'
      );
    }

    logger.info('Repository disconnected', {
      userId,
      repoId,
      fullName: repo.fullName,
    });

    return { id: repo._id.toString() };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    logger.error('Failed to disconnect repository', { userId, repoId, message: error.message });
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
      'Failed to disconnect repository'
    );
  }
}
