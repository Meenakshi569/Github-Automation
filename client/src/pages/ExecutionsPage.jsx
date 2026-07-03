import { useEffect, useMemo, useState } from 'react';
import { fetchExecutions, fetchExecutionById } from '../api/executions.api.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ExecutionDetailsModal from '../components/features/executions/ExecutionDetailsModal.jsx';

const STATUS_OPTIONS = ['', 'success', 'failed', 'pending'];

export default function ExecutionsPage() {
  const [executions, setExecutions] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, totalPages: 1, total: 0 });
  const [stats, setStats] = useState({ totalExecutions: 0, successful: 0, failed: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [repositoryFilter, setRepositoryFilter] = useState('');
  const [ruleFilter, setRuleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExecution, setSelectedExecution] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadExecutions = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchExecutions({
        page,
        limit: meta.limit,
        repository: repositoryFilter,
        rule: ruleFilter,
        status: statusFilter,
        search: searchQuery,
      });

      setExecutions(result.executions);
      setMeta(result.meta);
      setStats(result.stats || { totalExecutions: 0, successful: 0, failed: 0, pending: 0 });
    } catch (loadError) {
      setError(loadError.message || 'Failed to load execution history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExecutions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, repositoryFilter, ruleFilter, statusFilter, searchQuery, refreshKey]);

  useEffect(() => {
    setPage(1);
  }, [repositoryFilter, ruleFilter, statusFilter, searchQuery]);

  const statusVariant = (status) => {
    switch (status) {
      case 'success':
        return 'success';
      case 'failed':
        return 'danger';
      case 'pending':
        return 'warning';
      default:
        return 'default';
    }
  };

  const hasExecutions = !loading && executions.length > 0;

  const summaryCards = useMemo(
    () => [
      { label: 'Total executions', value: stats.totalExecutions },
      { label: 'Successful', value: stats.successful },
      { label: 'Failed', value: stats.failed },
      {
        label: 'Success rate',
        value:
          stats.totalExecutions > 0
            ? `${Math.round((stats.successful / stats.totalExecutions) * 100)}%`
            : '0%',
      },
    ],
    [stats]
  );

  const handleViewDetails = async (id) => {
    setLoading(true);
    setError(null);

    try {
      const execution = await fetchExecutionById(id);
      setSelectedExecution(execution);
    } catch (loadError) {
      setError(loadError.message || 'Failed to load execution details');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Execution History</h1>
          <p className="mt-2 text-sm text-slate-600">View all automation executions and their status.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setRefreshKey((value) => value + 1)}>
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <Card key={card.label} className="space-y-2">
            <p className="text-sm uppercase tracking-wide text-slate-500">{card.label}</p>
            <p className="text-3xl font-semibold text-slate-900">{card.value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="grid gap-4 xl:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="space-y-2 text-sm text-slate-700">
            <span>Repository</span>
            <input
              value={repositoryFilter}
              onChange={(event) => setRepositoryFilter(event.target.value)}
              placeholder="Search repository"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </label>
          <label className="space-y-2 text-sm text-slate-700">
            <span>Rule</span>
            <input
              value={ruleFilter}
              onChange={(event) => setRuleFilter(event.target.value)}
              placeholder="Search rule"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </label>
          <label className="space-y-2 text-sm text-slate-700">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status === '' ? 'All' : status}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm text-slate-700">
            <span>Search</span>
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Repository, rule, event"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </label>
        </div>
      </Card>

      {loading && (
        <Card>
          <p className="text-sm text-slate-600">Loading execution history…</p>
        </Card>
      )}

      {error && (
        <Card>
          <div className="space-y-3">
            <p className="text-sm font-medium text-red-700">{error}</p>
            <Button variant="secondary" onClick={loadExecutions}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {hasExecutions && (
        <Card>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead>
                <tr className="border-b border-slate-200 text-slate-900">
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold">Repository</th>
                  <th className="px-4 py-3 font-semibold">Rule</th>
                  <th className="px-4 py-3 font-semibold">Event</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Error</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {executions.map((execution) => (
                  <tr key={execution.id} className="border-b border-slate-200 last:border-none hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-900">{new Date(execution.executedAt).toLocaleString()}</td>
                    <td className="px-4 py-3">{execution.repositoryFullName}</td>
                    <td className="px-4 py-3">{execution.ruleName}</td>
                    <td className="px-4 py-3">{execution.eventType || 'N/A'}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(execution.status)}>{execution.status}</Badge>
                    </td>
                    <td className="px-4 py-3">{execution.actionExecuted || 'N/A'}</td>
                    <td className="px-4 py-3 text-sm text-red-700">{execution.status === 'failed' ? 'See details' : '—'}</td>
                    <td className="px-4 py-3">
                      <Button variant="secondary" onClick={() => handleViewDetails(execution.id)}>
                        View Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!loading && !error && !hasExecutions && (
        <EmptyState
          title="No executions yet"
          description="Your automation executions will appear here as rules run against GitHub events."
        />
      )}

      {meta.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-sm text-slate-600">
            Page {meta.page} of {meta.totalPages} · {meta.total} executions
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
              Previous
            </Button>
            <Button variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((value) => Math.min(meta.totalPages, value + 1))}>
              Next
            </Button>
          </div>
        </div>
      )}

      <ExecutionDetailsModal execution={selectedExecution} onClose={() => setSelectedExecution(null)} />
    </div>
  );
}
