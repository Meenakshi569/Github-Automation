import { body, param } from 'express-validator';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HTTP_STATUS } from '../utils/constants.js';
import * as ruleService from '../services/rule.service.js';

export const ruleValidation = [
  body('name').trim().notEmpty().withMessage('Rule name is required'),
  body('repositoryId').notEmpty().withMessage('Repository is required'),
  body('triggerEvent').notEmpty().withMessage('Trigger is required'),
  body('actionType').notEmpty().withMessage('Action is required'),
];

export const ruleIdValidation = [
  param('id').isMongoId().withMessage('Invalid rule id'),
];

export const listRules = asyncHandler(async (req, res) => {
  const rules = await ruleService.listRulesForUser(req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: rules,
  });
});

export const getRule = asyncHandler(async (req, res) => {
  const rule = await ruleService.getRuleForUser(req.user._id, req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: rule,
  });
});

export const createRule = asyncHandler(async (req, res) => {
  const rule = await ruleService.createRuleForUser(req.user._id, req.body);

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    data: rule,
  });
});

export const updateRule = asyncHandler(async (req, res) => {
  const rule = await ruleService.updateRuleForUser(req.user._id, req.params.id, req.body);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: rule,
  });
});

export const deleteRule = asyncHandler(async (req, res) => {
  const result = await ruleService.deleteRuleForUser(req.user._id, req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    data: result,
  });
});
