import { useEffect, useMemo, useState } from 'react';
import { useRepositories } from '../hooks/useRepositories.js';
import * as rulesApi from '../api/rules.api.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';

const triggerOptions = [
  { value: 'push', label: 'Push' },
  { value: 'issues', label: 'Issues' },
  { value: 'pull_request', label: 'Pull Request' },
];

const actionOptions = [
  { value: 'add_label', label: 'Add Label' },
  { value: 'post_comment', label: 'Post Comment' },
];

const emptyForm = {
  name: '',
  repositoryId: '',
  triggerEvent: 'issues',
  actionType: 'add_label',
  actionConfig: { label: '' },
  enabled: true,
};

export default function RulesPage() {
  const { connectedRepos, connectedLoading } = useRepositories();
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const fetchRules = async () => {
    setLoading(true);
    setError('');

    try {
      const data = await rulesApi.getRules();
      setRules(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
  }, []);

  const openCreateModal = () => {
    setEditingRule(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEditModal = (rule) => {
    setEditingRule(rule);
    setForm({
      name: rule.name,
      repositoryId: rule.repositoryId,
      triggerEvent: rule.triggerEvent,
      actionType: rule.actionType,
      actionConfig: rule.actionConfig || {},
      enabled: rule.enabled,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRule(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      if (editingRule) {
        await rulesApi.updateRule(editingRule.id, form);
      } else {
        await rulesApi.createRule(form);
      }

      await fetchRules();
      closeModal();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rule) => {
    if (!window.confirm(`Delete rule "${rule.name}"?`)) {
      return;
    }

    try {
      await rulesApi.deleteRule(rule.id);
      await fetchRules();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleEnabled = async (rule) => {
    try {
      await rulesApi.updateRule(rule.id, { ...rule, enabled: !rule.enabled });
      await fetchRules();
    } catch (err) {
      setError(err.message);
    }
  };

  const actionConfigLabel = useMemo(() => {
    if (form.actionType === 'add_label') {
      return 'Label';
    }

    if (form.actionType === 'post_comment') {
      return 'Comment';
    }

    return 'Configuration';
  }, [form.actionType]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Automation Rules</h2>
          <p className="mt-2 text-slate-600">Create and manage repository automation rules.</p>
        </div>
        <Button onClick={openCreateModal}>Create Rule</Button>
      </div>

      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

      <Card>
        <div className="overflow-x-auto">
          {loading ? (
            <p className="text-sm text-slate-600">Loading rules…</p>
          ) : rules.length === 0 ? (
            <p className="text-sm text-slate-600">No rules yet. Create one to get started.</p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Name</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Repository</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Trigger</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Action</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Status</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="px-3 py-3 font-medium text-slate-900">{rule.name}</td>
                    <td className="px-3 py-3 text-slate-700">{rule.repositoryFullName}</td>
                    <td className="px-3 py-3 text-slate-700">{rule.triggerEvent}</td>
                    <td className="px-3 py-3 text-slate-700">{rule.actionType}</td>
                    <td className="px-3 py-3 text-slate-700">{rule.enabled ? 'Enabled' : 'Disabled'}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={() => openEditModal(rule)}>
                          Edit
                        </Button>
                        <Button variant="secondary" onClick={() => toggleEnabled(rule)}>
                          {rule.enabled ? 'Disable' : 'Enable'}
                        </Button>
                        <Button variant="danger" onClick={() => handleDelete(rule)}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{editingRule ? 'Edit Rule' : 'Create Rule'}</h3>
                <p className="mt-1 text-sm text-slate-600">Define when this rule should run and what action it should take.</p>
              </div>
              <button type="button" onClick={closeModal} className="text-sm text-slate-500 hover:text-slate-700">
                Close
              </button>
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Rule Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Repository</label>
                <select
                  required
                  value={form.repositoryId}
                  onChange={(event) => setForm((prev) => ({ ...prev, repositoryId: event.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  disabled={connectedLoading}
                >
                  <option value="">Select a repository</option>
                  {connectedRepos.map((repo) => (
                    <option key={repo.id} value={repo.id}>
                      {repo.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Trigger Event</label>
                <select
                  required
                  value={form.triggerEvent}
                  onChange={(event) => setForm((prev) => ({ ...prev, triggerEvent: event.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {triggerOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Action Type</label>
                <select
                  required
                  value={form.actionType}
                  onChange={(event) => {
                    const actionType = event.target.value;
                    const actionConfig = actionType === 'add_label' ? { label: '' } : { comment: '' };
                    setForm((prev) => ({ ...prev, actionType, actionConfig }));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {actionOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{actionConfigLabel}</label>
                <input
                  required
                  value={form.actionConfig[form.actionType === 'add_label' ? 'label' : 'comment'] || ''}
                  onChange={(event) => {
                    const field = form.actionType === 'add_label' ? 'label' : 'comment';
                    setForm((prev) => ({
                      ...prev,
                      actionConfig: {
                        ...prev.actionConfig,
                        [field]: event.target.value,
                      },
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(event) => setForm((prev) => ({ ...prev, enabled: event.target.checked }))}
                />
                Enable Rule
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={closeModal}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  {editingRule ? 'Save Changes' : 'Create Rule'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}

