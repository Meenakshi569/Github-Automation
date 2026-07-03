import { ApiError } from '../../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../../utils/constants.js';
import logger from '../../utils/logger.js';

const GITHUB_API_BASE = 'https://api.github.com';

function handleGitHubResponseError(response, body) {
  const message = body?.message || `GitHub API request failed with status ${response.status}`;

  if (response.status === 401) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.UNAUTHORIZED,
      'GitHub access token expired or invalid. Please sign in again.'
    );
  }

  if (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') {
    const resetAt = response.headers.get('x-ratelimit-reset');
    throw new ApiError(
      HTTP_STATUS.TOO_MANY_REQUESTS,
      ERROR_CODES.GITHUB_API_ERROR,
      `GitHub API rate limit exceeded. Resets at ${resetAt ? new Date(Number(resetAt) * 1000).toISOString() : 'unknown'}.`
    );
  }

  if (response.status === 404) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Repository not found on GitHub');
  }

  if (response.status === 422) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      ERROR_CODES.GITHUB_API_ERROR,
      body?.errors?.[0]?.message || message
    );
  }

  logger.error('GitHub webhook API error', { status: response.status, message });

  throw new ApiError(HTTP_STATUS.BAD_GATEWAY, ERROR_CODES.GITHUB_API_ERROR, message);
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

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    handleGitHubResponseError(response, body);
  }

  return body;
}

/**
 * Creates a repository webhook on GitHub.
 */
export async function createRepoWebhook(accessToken, owner, repo, { url, secret }) {
  return githubRequest(`/repos/${owner}/${repo}/hooks`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      name: 'web',
      active: true,
      events: ['issues', 'pull_request', 'push'],
      config: {
        url,
        content_type: 'json',
        secret,
        insecure_ssl: '0',
      },
    }),
  });
}

/**
 * Deletes a repository webhook from GitHub.
 */
export async function deleteRepoWebhook(accessToken, owner, repo, hookId) {
  return githubRequest(`/repos/${owner}/${repo}/hooks/${hookId}`, accessToken, {
    method: 'DELETE',
  });
}
