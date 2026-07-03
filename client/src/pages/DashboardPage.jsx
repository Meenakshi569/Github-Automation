import { useEffect, useState } from 'react';
import { fetchDashboardAnalytics } from '../api/dashboard.api.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const STAT_CARDS = [
  { key: 'totalConnectedRepositories', label: 'Connected Repositories' },
  { key: 'totalRules', label: 'Automation Rules' },
  { key: 'totalEventsReceived', label: 'Events Received' },
  { key: 'totalRuleExecutions', label: 'Rule Executions' },
  { key: 'successfulExecutions', label: 'Successful Executions' },
  { key: 'failedExecutions', label: 'Failed Executions' },
];

const EVENT_TYPE_LABELS = {
  issues: 'Issues',
  pull_request: 'Pull Requests',
  push: 'Push Events',
};

export default function DashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadAnalytics = async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchDashboardAnalytics();
      setAnalytics(data);
    } catch (fetchError) {
      setError(fetchError.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [refreshKey]);

  const hasData = analytics && analytics.general && analytics.repositoryStats.length > 0;

  const formatDateTime = (value) => {
    if (!value) return 'N/A';
    return new Date(value).toLocaleString();
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Card key={index} className="h-32 rounded-3xl bg-slate-100 p-6 shadow-sm" />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <Card>
          <div className="space-y-3">
            <p className="text-sm font-medium text-red-700">{error}</p>
            <Button variant="secondary" onClick={loadAnalytics}>
              Retry
            </Button>
          </div>
        </Card>
      );
    }

    if (!hasData) {
      return (
        <EmptyState
          title="No analytics data yet"
          description="Connect repositories, create rules, and receive GitHub events to populate dashboard analytics."
          action={<Button variant="primary" onClick={loadAnalytics}>Refresh</Button>}
        />
      );
    }

    return (
      <div className="space-y-8">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {STAT_CARDS.map((card) => (
            <Card key={card.key} className="space-y-3">
              <p className="text-sm uppercase tracking-wide text-slate-500">{card.label}</p>
              <p className="text-3xl font-semibold text-slate-900">{analytics.general[card.key]}</p>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Events by Type</h2>
                <p className="mt-2 text-sm text-slate-600">Breakdown of incoming webhook event counts.</p>
              </div>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {Object.entries(analytics.eventsByType).map(([type, count]) => (
                <div key={type} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-slate-500">{EVENT_TYPE_LABELS[type]}</p>
                  <p className="mt-2 text-3xl font-semibold text-slate-900">{count}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Recent Activity</h2>
                <p className="mt-2 text-sm text-slate-600">Latest events and rule executions.</p>
              </div>
            </div>
            <div className="mt-6 space-y-3">
              {analytics.recentActivity.map((activity) => (
                <div key={`${activity.kind}-${activity.time}-${activity.repository}`} className="rounded-3xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{activity.repository}</p>
                      <p className="text-sm text-slate-600">{activity.type}{activity.rule ? ` · ${activity.rule}` : ''}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant={activity.status === 'success' ? 'success' : activity.status === 'failed' ? 'danger' : 'warning'}>
                        {activity.status}
                      </Badge>
                      <p className="mt-1 text-xs text-slate-500">{formatDateTime(activity.time)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Repository Overview</h2>
              <p className="mt-2 text-sm text-slate-600">Top repositories by event volume and activity.</p>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead>
                <tr className="border-b border-slate-200 text-slate-900">
                  <th className="px-4 py-3 font-semibold">Repository</th>
                  <th className="px-4 py-3 font-semibold">Total Events</th>
                  <th className="px-4 py-3 font-semibold">Total Rules</th>
                  <th className="px-4 py-3 font-semibold">Last Activity</th>
                </tr>
              </thead>
              <tbody>
                {analytics.repositoryStats.map((repo) => (
                  <tr key={repo.repository} className="border-b border-slate-200 last:border-none hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{repo.repository}</td>
                    <td className="px-4 py-3">{repo.totalEvents}</td>
                    <td className="px-4 py-3">{repo.totalRules}</td>
                    <td className="px-4 py-3">{formatDateTime(repo.lastActivity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    );
  };

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Dashboard</h2>
          <p className="mt-2 text-slate-600">Live analytics for your connected repositories and automation activity.</p>
        </div>
        <Button variant="secondary" onClick={() => setRefreshKey((value) => value + 1)}>
          Refresh
        </Button>
      </div>

      {renderContent()}
    </section>
  );
}
