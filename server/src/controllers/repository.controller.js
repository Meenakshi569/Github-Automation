import { body, param } from 'express-validator';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HTTP_STATUS } from '../utils/constants.js';
import * as repositoryService from '../services/repository.service.js';

export const connectValidation = [
  body('repositoryId')
    .notEmpty()
    .withMessage('repositoryId is required')
    .custom((value) => {
      if (Number.isNaN(Number(value))) {
        throw new Error('repositoryId must be a valid number');
      }
      return true;
    }),
];

export const disconnectValidation = [
  param('id').isMongoId().withMessage('Invalid repository id'),
];

export const configureWebhookValidation = [
  param('id').isMongoId().withMessage('Invalid repository id'),
];

export const listGitHubRepositories = asyncHandler(async (req, res) => {
  const repos = await repositoryService.listGitHubRepositories(req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: repos,
  });
});

export const listConnectedRepositories = asyncHandler(async (req, res) => {
  const repos = await repositoryService.listConnectedRepositories(req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: repos,
  });
});

export const connectRepository = asyncHandler(async (req, res) => {
  const repo = await repositoryService.connectRepository(req.user._id, req.body.repositoryId);

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    data: repo,
  });
});

export const disconnectRepository = asyncHandler(async (req, res) => {
  const result = await repositoryService.disconnectRepository(req.user._id, req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: result,
  });
});

export const configureWebhook = asyncHandler(async (req, res) => {
  const repo = await repositoryService.configureWebhook(req.user._id, req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: repo,
  });
});
