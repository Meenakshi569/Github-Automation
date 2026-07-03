import { useEffect, useMemo, useState } from 'react';
import { fetchEvents } from '../api/events.api.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import EventDetailsModal from '../components/features/events/EventDetailsModal.jsx';

const EVENT_TYPES = ['', 'issues', 'pull_request', 'push'];

function formatStatus(status) {
  if (!status) {
    return 'unknown';
  }
  return status;
}

function statusVariant(status) {
  switch (status) {
    case 'completed':
      return 'success';
    case 'pending':
      return 'warning';
    default:
      return 'default';
  }
}

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [repositoryFilter, setRepositoryFilter] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadEvents = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchEvents({
        page,
        limit: meta.limit,
        repository: repositoryFilter,
        eventType: eventTypeFilter,
        search: searchQuery,
      });

      setEvents(result.events);
      setMeta(result.meta);
    } catch (loadError) {
      setError(loadError.message || 'Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, repositoryFilter, eventTypeFilter, searchQuery, refreshKey]);

  useEffect(() => {
    setPage(1);
  }, [repositoryFilter, eventTypeFilter, searchQuery]);

  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshKey((value) => value + 1);
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  const hasEvents = !loading && events.length > 0;

  const header = useMemo(
    () => (
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Events</h1>
          <p className="mt-2 text-sm text-slate-600">
            View recent GitHub webhook events and inspect delivered payloads.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium uppercase tracking-wide text-slate-700">
            Auto-refresh every 15s
          </span>
        </div>
      </div>
    ),
    []
  );

  return (
    <div className="space-y-8">
      {header}

      <Card>
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="grid gap-4 sm:grid-cols-3">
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
              <span>Event type</span>
              <select
                value={eventTypeFilter}
                onChange={(event) => setEventTypeFilter(event.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {EVENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type === '' ? 'All' : type}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm text-slate-700">
              <span>Search</span>
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Repository, user, title"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </label>
          </div>
          <div className="flex items-end justify-end">
            <Button variant="secondary" onClick={() => setPage(1)}>
              Refresh now
            </Button>
          </div>
        </div>
      </Card>

      {loading && (
        <Card>
          <p className="text-sm text-slate-600">Loading events…</p>
        </Card>
      )}

      {error && (
        <Card>
          <div className="space-y-3">
            <p className="text-sm font-medium text-red-700">{error}</p>
            <Button variant="secondary" onClick={loadEvents}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {hasEvents && (
        <Card>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead>
                <tr className="border-b border-slate-200 text-slate-900">
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Repository</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event._id} className="border-b border-slate-200 last:border-none hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-900">{event.eventType}</td>
                    <td className="px-4 py-3">{event.repositoryFullName}</td>
                    <td className="px-4 py-3">{event.action ?? 'N/A'}</td>
                    <td className="px-4 py-3">{event.senderUsername ?? 'Unknown'}</td>
                    <td className="px-4 py-3">{new Date(event.receivedAt).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(event.processingStatus)}>{formatStatus(event.processingStatus)}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Button variant="secondary" onClick={() => setSelectedEvent(event)}>
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!loading && !error && events.length === 0 && (
        <EmptyState
          title="No events yet"
          description="Supported webhook events will appear here after GitHub delivers them."
        />
      )}

      {meta.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-sm text-slate-600">
            Page {meta.page} of {meta.totalPages} · {meta.total} events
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

      <EventDetailsModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}
