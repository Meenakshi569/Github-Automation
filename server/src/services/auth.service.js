import { User } from '../models/User.model.js';
import * as encryptionService from './encryption.service.js';

function extractProfileFields(profile) {
  const email = profile.emails?.find((entry) => entry.value)?.value ?? null;
  const avatarUrl =
    profile.photos?.[0]?.value ?? profile._json?.avatar_url ?? null;

  return {
    githubId: String(profile.id),
    username: profile.username,
    displayName: profile.displayName || profile._json?.name || null,
    email,
    avatarUrl,
  };
}

/**
 * Creates or updates a user from GitHub OAuth profile data.
 * Refreshes the encrypted access token on each login.
 */
export async function upsertUserFromGitHub(profile, accessToken) {
  const profileFields = extractProfileFields(profile);

  const user = await User.findOneAndUpdate(
    { githubId: profileFields.githubId },
    {
      $set: {
        ...profileFields,
        githubAccessToken: encryptionService.encrypt(accessToken),
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return user;
}

export async function findUserById(id) {
  return User.findById(id);
}

export async function findUserByIdWithSlackStatus(id) {
  return User.findById(id).select('+slackWebhookUrl');
}

export function sanitizeUserForClient(user) {
  return {
    id: user._id.toString(),
    githubId: user.githubId,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    avatarUrl: user.avatarUrl,
    hasSlackConfigured: Boolean(user.slackWebhookUrl),
    createdAt: user.createdAt,
  };
}
