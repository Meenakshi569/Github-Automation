import mongoose from 'mongoose';
import { RuleExecution } from '../models/RuleExecution.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ERROR_CODES, HTTP_STATUS } from '../utils/constants.js';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildExecutionMatch({ repository, rule, status, search }, userId) {
  const match = {
    'rule.userId': new mongoose.Types.ObjectId(userId),
  };

  if (status) {
    match.status = status;
  }

  if (rule) {
    match['rule.name'] = {
      $regex: new RegExp(escapeRegExp(rule), 'i'),
    };
  }

  const searchValue = search?.trim();
  const repositoryValue = repository?.trim();

  if (repositoryValue) {
    const repositoryRegex = { $regex: new RegExp(escapeRegExp(repositoryValue), 'i') };
    match.$or = [
      { 'event.repositoryFullName': repositoryRegex },
      { 'rule.repositoryFullName': repositoryRegex },
    ];
  }

  if (searchValue) {
    const searchRegex = { $regex: new RegExp(escapeRegExp(searchValue), 'i') };
    match.$or = [
      { 'event.repositoryFullName': searchRegex },
      { 'rule.repositoryFullName': searchRegex },
      { 'rule.name': searchRegex },
      { 'event.eventType': searchRegex },
    ];
  }

  return match;
}

export async function listExecutions({ page = 1, limit = 20, repository, rule, status, search } = {}, userId) {
  const pageNumber = Math.max(1, Number(page) || 1);
  const limitNumber = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNumber - 1) * limitNumber;

  const match = buildExecutionMatch({ repository, rule, status, search }, userId);

  const pipeline = [
    {
      $lookup: {
        from: 'rules',
        localField: 'ruleId',
        foreignField: '_id',
        as: 'rule',
      },
    },
    {
      $unwind: {
        path: '$rule',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: 'events',
        localField: 'eventId',
        foreignField: '_id',
        as: 'event',
      },
    },
    {
      $unwind: {
        path: '$event',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $match: match,
    },
    {
      $facet: {
        items: [
          { $sort: { executedAt: -1 } },
          { $skip: skip },
          { $limit: limitNumber },
          {
            $project: {
              id: '$_id',
              ruleName: '$rule.name',
              repositoryFullName: {
                $ifNull: ['$event.repositoryFullName', '$rule.repositoryFullName'],
              },
              eventType: '$event.eventType',
              status: '$status',
              executedAt: '$executedAt',
              githubDeliveryId: '$event.githubDeliveryId',
              actionExecuted: {
                $ifNull: [
                  '$rule.actionType',
                  {
                    $arrayElemAt: ['$rule.actions.type', 0],
                  },
                ],
              },
            },
          },
        ],
        statusCounts: [
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
            },
          },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ];

  const [result] = await RuleExecution.aggregate(pipeline).exec();

  const total = result.total?.[0]?.count ?? 0;
  const statusCounts = result.statusCounts?.reduce((acc, current) => {
    acc[current._id] = current.count;
    return acc;
  }, {});

  return {
    executions: result.items.map((execution) => ({
      id: execution.id?.toString(),
      ruleName: execution.ruleName || 'Unknown rule',
      repositoryFullName: execution.repositoryFullName || 'Unknown repository',
      eventType: execution.eventType || 'Unknown',
      status: execution.status,
      executedAt: execution.executedAt,
      githubDeliveryId: execution.githubDeliveryId || null,
      actionExecuted: execution.actionExecuted || null,
    })),
    meta: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNumber)),
    },
    stats: {
      totalExecutions: total,
      successful: statusCounts.success || 0,
      failed: statusCounts.failed || 0,
      pending: statusCounts.pending || 0,
    },
  };
}

export async function getExecutionById(executionId, userId) {
  if (!mongoose.Types.ObjectId.isValid(executionId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Execution not found');
  }

  const execution = await RuleExecution.findById(executionId)
    .populate({
      path: 'ruleId',
      select: 'name actionType actionConfig actions repositoryFullName userId',
    })
    .populate({
      path: 'eventId',
      select: 'eventType repositoryFullName githubDeliveryId payload',
    });

  if (!execution || !execution.ruleId || String(execution.ruleId.userId) !== String(userId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND, 'Execution not found');
  }

  const rule = execution.ruleId;
  const event = execution.eventId;

  const actionExecuted = rule.actionType || (Array.isArray(rule.actions) && rule.actions[0]?.type) || null;

  return {
    id: execution._id.toString(),
    status: execution.status,
    error: execution.error || null,
    executedAt: execution.executedAt,
    githubDeliveryId: event?.githubDeliveryId || null,
    actionExecuted,
    rule: {
      id: rule._id.toString(),
      name: rule.name,
      repositoryFullName: rule.repositoryFullName,
      actionType: rule.actionType,
      actionConfig: rule.actionConfig,
    },
    event: {
      id: event?._id?.toString() || null,
      eventType: event?.eventType || null,
      repositoryFullName: event?.repositoryFullName || rule.repositoryFullName,
      payload: event?.payload || null,
    },
  };
}
