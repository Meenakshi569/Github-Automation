import { asyncHandler } from '../utils/asyncHandler.js';
import { HTTP_STATUS } from '../utils/constants.js';
import * as settingsService from '../services/settings.service.js';

export const getSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.getSettings(req.user._id);
  res.status(HTTP_STATUS.OK).json({ success: true, data: settings });
});

export const disconnectGitHub = asyncHandler(async (req, res) => {
  const result = await settingsService.disconnectGitHub(req.user._id);
  res.status(HTTP_STATUS.OK).json({ success: true, data: result });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  await settingsService.deleteAccount(req.user._id);
  res.status(HTTP_STATUS.OK).json({ success: true, data: { success: true } });
});
