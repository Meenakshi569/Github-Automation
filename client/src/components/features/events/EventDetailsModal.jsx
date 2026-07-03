import Button from '../../ui/Button.jsx';
import Card from '../../ui/Card.jsx';

function renderIssueDetails(event) {
  if (!event.issueNumber && !event.issueTitle) {
    return null;
  }

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">Issue details</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <p className="font-medium text-slate-900">Issue number</p>
          <p>{event.issueNumber ?? '—'}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <p className="font-medium text-slate-900">Title</p>
          <p>{event.issueTitle ?? '—'}</p>
        </div>
      </div>
    </div>
  );
}

function renderPrDetails(event) {
  if (!event.pullRequestNumber && !event.pullRequestTitle) {
    return null;
  }

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">Pull request details</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <p className="font-medium text-slate-900">PR number</p>
          <p>{event.pullRequestNumber ?? '—'}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <p className="font-medium text-slate-900">Title</p>
          <p>{event.pullRequestTitle ?? '—'}</p>
        </div>
      </div>
    </div>
  );
}

function renderCommitMessages(commitMessages) {
  if (!Array.isArray(commitMessages) || commitMessages.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">Commit messages</h3>
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
        {commitMessages.map((message, index) => (
          <p key={`${message}-${index}`} className="whitespace-pre-line">
            • {message}
          </p>
        ))}
      </div>
    </div>
  );
}

function renderLabels(payload) {
  const labels = payload?.issue?.labels ?? payload?.pull_request?.labels ?? [];

  if (!Array.isArray(labels) || labels.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">Labels</h3>
      <div className="flex flex-wrap gap-2">
        {labels.map((label) => (
          <span
            key={label.id ?? label.name}
            className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
          >
            {label.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function EventDetailsModal({ event, onClose }) {
  if (!event) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="mx-auto max-h-full w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Event details</h2>
            <p className="mt-1 text-sm text-slate-600">
              {event.eventType} event from {event.repositoryFullName}
            </p>
          </div>
          <Button variant="secondary" onClick={onClose} className="self-start">
            Close
          </Button>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-4">
            <Card>
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-500">Type</p>
                    <p className="mt-1 text-sm text-slate-900">{event.eventType}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-500">Action</p>
                    <p className="mt-1 text-sm text-slate-900">{event.action ?? 'N/A'}</p>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-500">User</p>
                    <p className="mt-1 text-sm text-slate-900">{event.senderUsername ?? 'Unknown'}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-500">Received</p>
                    <p className="mt-1 text-sm text-slate-900">{new Date(event.receivedAt).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </Card>

            {renderIssueDetails(event)}
            {renderPrDetails(event)}
            {renderCommitMessages(event.commitMessages)}
            {renderLabels(event.payload)}

            <Card>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Raw payload</h3>
                <pre className="max-h-[360px] overflow-x-auto rounded-xl bg-slate-950/95 p-4 text-xs text-slate-100">
                  {JSON.stringify(event.payload, null, 2)}
                </pre>
              </div>
            </Card>
          </div>

          <div className="space-y-4">
            <Card>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Repository</h3>
                <p className="text-sm text-slate-700">{event.repositoryFullName}</p>
              </div>
            </Card>
            <Card>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Status</h3>
                <p className="text-sm text-slate-700">{event.processingStatus}</p>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
