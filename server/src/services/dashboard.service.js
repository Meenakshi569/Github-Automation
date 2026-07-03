import mongoose from 'mongoose';
import { Repository } from '../models/Repository.model.js';
import { Rule } from '../models/Rule.model.js';
import { Event } from '../models/Event.model.js';
import { RuleExecution } from '../models/RuleExecution.model.js';

function getObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null;
}

function getLatestTimestamp(...timestamps) {
  return timestamps.filter(Boolean).reduce((latest, current) => {
    if (!latest) return current;
    return current > latest ? current : latest;
  }, null);
}

export async function getDashboardAnalytics(userId) {
  const userObjectId = getObjectId(userId);

  const repositories = await Repository.find({ user: userObjectId }).select('fullName repoName').lean();
  const repositoryFullNames = repositories.map((repo) => repo.fullName);

  const [totalRules, enabledRules, disabledRules] = await Promise.all([
    Rule.countDocuments({ userId: userObjectId }),
    Rule.countDocuments({ userId: userObjectId, enabled: true }),
    Rule.countDocuments({ userId: userObjectId, enabled: false }),
  ]);

  const [totalEventsReceived, eventCounts, ruleIds] = await Promise.all([
    Event.countDocuments({ repositoryFullName: { $in: repositoryFullNames } }),
    Event.aggregate([
      { $match: { repositoryFullName: { $in: repositoryFullNames } } },
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
    ]),
    Rule.find({ userId: userObjectId }).select('_id repositoryFullName').lean(),
  ]);

  const ruleIdList = ruleIds.map((rule) => rule._id);

  const executionCounts = await RuleExecution.aggregate([
    { $match: { ruleId: { $in: ruleIdList } } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]);

  const totalRuleExecutions = executionCounts.reduce((sum, item) => sum + item.count, 0);
  const successfulExecutions = executionCounts.find((item) => item._id === 'success')?.count || 0;
  const failedExecutions = executionCounts.find((item) => item._id === 'failed')?.count || 0;

  const eventTypeMap = eventCounts.reduce((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});

  const recentEvents = await Event.find({ repositoryFullName: { $in: repositoryFullNames } })
    .sort({ receivedAt: -1 })
    .limit(10)
    .select('eventType repositoryFullName senderUsername processingStatus receivedAt')
    .lean();

  const recentExecutions = await RuleExecution.find({ ruleId: { $in: ruleIdList } })
    .sort({ executedAt: -1 })
    .limit(10)
    .populate({ path: 'ruleId', select: 'name repositoryFullName' })
    .populate({ path: 'eventId', select: 'eventType repositoryFullName senderUsername' })
    .lean();

  const activityItems = [
    ...recentEvents.map((event) => ({
      kind: 'event',
      type: event.eventType || 'event',
      repository: event.repositoryFullName,
      user: event.senderUsername || 'Unknown',
      status: event.processingStatus || 'completed',
      time: event.receivedAt,
      rule: null,
    })),
    ...recentExecutions.map((execution) => ({
      kind: 'execution',
      type: execution.eventId?.eventType || 'rule_execution',
      repository: execution.ruleId?.repositoryFullName || execution.eventId?.repositoryFullName || 'Unknown',
      user: execution.eventId?.senderUsername || 'System',
      status: execution.status,
      time: execution.executedAt,
      rule: execution.ruleId?.name || null,
    })),
  ]
    .sort((a, b) => new Date(b.time) - new Date(a.time))
    .slice(0, 10);

  const ruleCountsByRepository = await Rule.aggregate([
    { $match: { userId: userObjectId } },
    { $group: { _id: '$repositoryFullName', count: { $sum: 1 } } },
  ]);

  const eventCountsByRepository = await Event.aggregate([
    { $match: { repositoryFullName: { $in: repositoryFullNames } } },
    { $group: { _id: '$repositoryFullName', count: { $sum: 1 }, lastActivityAt: { $max: '$receivedAt' } } },
  ]);

  const executionCountsByRepository = await RuleExecution.aggregate([
    { $match: { ruleId: { $in: ruleIdList } } },
    {
      $lookup: {
        from: 'rules',
        localField: 'ruleId',
        foreignField: '_id',
        as: 'rule',
      },
    },
    { $unwind: '$rule' },
    {
      $group: {
        _id: '$rule.repositoryFullName',
        lastExecutionAt: { $max: '$executedAt' },
      },
    },
  ]);

  const ruleCountMap = ruleCountsByRepository.reduce((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});

  const eventCountMap = eventCountsByRepository.reduce((acc, item) => {
    acc[item._id] = { count: item.count, lastEventAt: item.lastActivityAt };
    return acc;
  }, {});

  const executionLastActivityMap = executionCountsByRepository.reduce((acc, item) => {
    acc[item._id] = item.lastExecutionAt;
    return acc;
  }, {});

  const repositoryStats = repositories
    .map((repo) => {
      const eventData = eventCountMap[repo.fullName] || { count: 0, lastEventAt: null };
      const ruleCount = ruleCountMap[repo.fullName] || 0;
      const lastActivity = getLatestTimestamp(eventData.lastEventAt, executionLastActivityMap[repo.fullName]);

      return {
        repository: repo.fullName,
        totalEvents: eventData.count,
        totalRules: ruleCount,
        lastActivity,
      };
    })
    .sort((a, b) => b.totalEvents - a.totalEvents)
    .slice(0, 10);

  return {
    general: {
      totalConnectedRepositories: repositories.length,
      totalRules,
      enabledRules,
      disabledRules,
      totalEventsReceived,
      totalRuleExecutions,
      successfulExecutions,
      failedExecutions,
    },
    eventsByType: {
      issues: eventTypeMap.issues || 0,
      pull_request: eventTypeMap.pull_request || 0,
      push: eventTypeMap.push || 0,
    },
    recentActivity: activityItems,
    repositoryStats,
  };
}
