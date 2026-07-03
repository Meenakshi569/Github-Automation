import { validationResult } from 'express-validator';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';

export function validate(req, _res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return next(
      new ApiError(HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'Validation failed', errors.array())
    );
  }

  next();
}
