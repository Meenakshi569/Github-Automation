import { asyncHandler } from '../utils/asyncHandler.js';
import { HTTP_STATUS } from '../utils/constants.js';
import * as dashboardService from '../services/dashboard.service.js';

export const getAnalytics = asyncHandler(async (req, res) => {
  const analytics = await dashboardService.getDashboardAnalytics(req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: analytics,
  });
});
