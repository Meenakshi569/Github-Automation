import passport from 'passport';
import env from '../config/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';
import * as authService from '../services/auth.service.js';

export function initiateGitHubAuth(req, res, next) {
  passport.authenticate('github')(req, res, next);
}

export function handleGitHubCallback(req, res, next) {
  passport.authenticate('github', (error, user) => {
    if (error) {
      return next(
        new ApiError(
          HTTP_STATUS.INTERNAL_SERVER_ERROR,
          ERROR_CODES.GITHUB_API_ERROR,
          'GitHub authentication failed'
        )
      );
    }

    if (!user) {
      return res.redirect(`${env.FRONTEND_URL}/login?error=auth_failed`);
    }

    req.logIn(user, (loginError) => {
      if (loginError) {
        return next(loginError);
      }

      return res.redirect(env.FRONTEND_URL);
    });
  })(req, res, next);
}

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.findUserByIdWithSlackStatus(req.user._id);

  if (!user) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.UNAUTHORIZED,
      'Authentication required'
    );
  }

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: authService.sanitizeUserForClient(user),
  });
});

export const logout = asyncHandler(async (req, res, next) => {
  const cookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
  };

  req.logout((logoutError) => {
    if (logoutError) {
      return next(logoutError);
    }

    req.session.destroy((destroyError) => {
      if (destroyError) {
        return next(destroyError);
      }

      res.clearCookie('connect.sid', cookieOptions);
      res.status(HTTP_STATUS.NO_CONTENT).send();
    });
  });
});
