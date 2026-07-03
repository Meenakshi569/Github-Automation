import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';

/**
 * Verifies an active Passport session and ensures req.user is available.
 */
export function authenticate(req, _res, next) {
  if (typeof req.isAuthenticated === 'function' && req.isAuthenticated() && req.user) {
    return next();
  }

  next(
    new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.UNAUTHORIZED,
      'Authentication required'
    )
  );
}
