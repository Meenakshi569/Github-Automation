import { ApiError } from '../../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../../utils/constants.js';
import logger from '../../utils/logger.js';

const GITHUB_API_BASE = 'https://api.github.com';

function mapGitHubRepo(repo) {
  return {
    id: repo.id,
    name: repo.name,
    full_name: repo.full_name,
    owner: { login: repo.owner.login },
    private: repo.private,
    default_branch: repo.default_branch,
    html_url: repo.html_url,
    description: repo.description,
  };
}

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

  logger.error('GitHub API error', { status: response.status, message });

  throw new ApiError(HTTP_STATUS.BAD_GATEWAY, ERROR_CODES.GITHUB_API_ERROR, message);
}

async function githubRequest(path, accessToken, options = {}) {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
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
 * Fetches all repositories owned by the authenticated user, sorted alphabetically.
 */
export async function fetchOwnedRepositories(accessToken, username) {
  const repos = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const batch = await githubRequest(
      `/user/repos?affiliation=owner&sort=full_name&direction=asc&per_page=${perPage}&page=${page}`,
      accessToken
    );

    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }

    const owned = batch.filter((repo) => repo.owner?.login === username);
    repos.push(...owned.map(mapGitHubRepo));

    if (batch.length < perPage) {
      break;
    }

    page += 1;
  }

  return repos.sort((a, b) => a.full_name.localeCompare(b.full_name));
}

/**
 * Fetches a single repository by GitHub ID for ownership validation.
 */
export async function fetchRepositoryById(accessToken, repositoryId) {
  const repo = await githubRequest(`/repositories/${repositoryId}`, accessToken);
  return mapGitHubRepo(repo);
}
