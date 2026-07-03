import Button from '../../ui/Button.jsx';
import Card from '../../ui/Card.jsx';
import Badge from '../../ui/Badge.jsx';

export default function ExecutionDetailsModal({ execution, onClose }) {
  if (!execution) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="mx-auto w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Execution details</h2>
            <p className="mt-1 text-sm text-slate-600">Inspect the automation execution and related event payload.</p>
          </div>
          <Button variant="secondary" onClick={onClose} className="self-start">
            Close
          </Button>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card>
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">Rule</p>
                <p className="mt-1 text-sm text-slate-900">{execution.rule.name}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">Repository</p>
                <p className="mt-1 text-sm text-slate-900">{execution.rule.repositoryFullName}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">Event type</p>
                <p className="mt-1 text-sm text-slate-900">{execution.event.eventType}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">Action executed</p>
                <p className="mt-1 text-sm text-slate-900">{execution.actionExecuted || 'Unknown'}</p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">Status</p>
                <Badge variant={execution.status === 'success' ? 'success' : execution.status === 'failed' ? 'danger' : 'warning'}>
                  {execution.status}
                </Badge>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">Executed at</p>
                <p className="mt-1 text-sm text-slate-900">{new Date(execution.executedAt).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">GitHub delivery ID</p>
                <p className="mt-1 break-all text-sm text-slate-900">{execution.githubDeliveryId || 'N/A'}</p>
              </div>
              {execution.error && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-500">Error message</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-red-700">{execution.error}</p>
                </div>
              )}
            </div>
          </Card>
        </div>

        {execution.event.payload && (
          <Card className="mt-4">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Event payload</h3>
              <pre className="max-h-[340px] overflow-x-auto rounded-xl bg-slate-950/95 p-4 text-xs text-slate-100">
                {JSON.stringify(execution.event.payload, null, 2)}
              </pre>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
