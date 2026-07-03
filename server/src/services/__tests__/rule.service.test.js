import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeRulePayload } from '../rule.service.js';

test('normalizeRulePayload maps create input into storage shape', () => {
  const payload = {
    name: 'Label new issues',
    repositoryId: 'repo-123',
    triggerEvent: 'issues',
    actionType: 'add_label',
    actionConfig: { label: 'bug' },
    enabled: true,
  };

  const normalized = normalizeRulePayload(payload, {
    _id: 'repo-123',
    fullName: 'octo/demo-repo',
  });

  assert.equal(normalized.name, 'Label new issues');
  assert.equal(normalized.repositoryId, 'repo-123');
  assert.equal(normalized.repositoryFullName, 'octo/demo-repo');
  assert.equal(normalized.triggerEvent, 'issues');
  assert.equal(normalized.actionType, 'add_label');
  assert.deepEqual(normalized.actionConfig, { label: 'bug' });
  assert.equal(normalized.enabled, true);
  assert.deepEqual(normalized.trigger, { event: 'issues' });
  assert.deepEqual(normalized.actions, [{ type: 'add_label', label: 'bug' }]);
});
