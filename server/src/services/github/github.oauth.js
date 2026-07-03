import passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github2';
import env from '../../config/index.js';
import * as authService from '../auth.service.js';
import logger from '../../utils/logger.js';

export function configurePassport() {
  passport.serializeUser((user, done) => {
    done(null, user._id.toString());
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await authService.findUserById(id);

      if (!user) {
        return done(null, false);
      }

      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  passport.use(
    new GitHubStrategy(
      {
        clientID: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        callbackURL: env.GITHUB_CALLBACK_URL,
        scope: ['read:user', 'repo'],
        state: true,
      },
      async (accessToken, _refreshToken, profile, done) => {
        try {
          const user = await authService.upsertUserFromGitHub(profile, accessToken);

          logger.info('GitHub OAuth login successful', {
            userId: user._id.toString(),
            username: user.username,
          });

          done(null, user);
        } catch (error) {
          logger.error('GitHub OAuth verification failed', {
            message: error.message,
            githubId: profile?.id,
          });
          done(error);
        }
      }
    )
  );
}

export default passport;
