import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';
import env from '../config/index.js';
import logger from '../utils/logger.js';

export function notFoundHandler(_req, _res, next) {
  next(new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Route not found'));
}

export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
  const code = err.code || ERROR_CODES.INTERNAL_ERROR;
  const message = err.message || 'Internal server error';

  if (statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    logger.error('Unhandled error', {
      message: err.message,
      stack: err.stack,
    });
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details: err.details || [],
      ...(env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
}
