import { asyncHandler } from '../utils/asyncHandler.js';
import * as healthService from '../services/health.service.js';

export const getHealth = asyncHandler(async (_req, res) => {
  const data = await healthService.getHealthStatus();

  res.status(200).json({
    success: true,
    data,
  });
});
