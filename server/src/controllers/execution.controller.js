import { asyncHandler } from '../utils/asyncHandler.js';
import { HTTP_STATUS } from '../utils/constants.js';
import * as executionService from '../services/execution.service.js';

export const listExecutions = asyncHandler(async (req, res) => {
  const { page, limit, repository, rule, status, search } = req.query;
  const result = await executionService.listExecutions(
    { page, limit, repository, rule, status, search },
    req.user._id
  );

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: result,
  });
});

export const getExecution = asyncHandler(async (req, res) => {
  const execution = await executionService.getExecutionById(req.params.id, req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: execution,
  });
});
