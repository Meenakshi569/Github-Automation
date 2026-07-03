import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeEventForRules, ruleMatchesEvent } from '../ruleExecution.service.js';

test('normalizeEventForRules maps webhook event data into a rule-friendly shape', () => {
  const event = {
    eventType: 'issues',
    action: 'opened',
    repositoryId: '123',
    repositoryName: 'demo-repo',
    repositoryFullName: 'octo/demo-repo',
    senderUsername: 'octocat',
    issueNumber: 17,
    issueTitle: 'Needs triage',
    labels: ['bug'],
  };

  const normalized = normalizeEventForRules(event);

  assert.equal(normalized.event, 'issues');
  assert.equal(normalized.action, 'opened');
  assert.equal(normalized.repository.fullName, 'octo/demo-repo');
  assert.equal(normalized.issue.title, 'Needs triage');
  assert.deepEqual(normalized.issue.labels, ['bug']);
});

test('ruleMatchesEvent applies trigger and condition matching', () => {
  const event = normalizeEventForRules({
    eventType: 'pull_request',
    action: 'opened',
    repositoryId: '123',
    repositoryName: 'demo-repo',
    repositoryFullName: 'octo/demo-repo',
    senderUsername: 'octocat',
    pullRequestNumber: 9,
    pullRequestTitle: 'Add automation',
    merged: false,
    draft: false,
    labels: ['enhancement'],
  });

  const rule = {
    trigger: { event: 'pull_request', action: 'opened' },
    conditions: [
      { field: 'pull_request.title', operator: 'contains', value: 'automation' },
      { field: 'pull_request.merged', operator: 'equals', value: false },
    ],
  };

  assert.equal(ruleMatchesEvent(rule, event), true);
});
