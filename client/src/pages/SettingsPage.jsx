import { useEffect, useState } from 'react';
import { redirectToGitHubLogin } from '../api/auth.api.js';
import { fetchSettings, disconnectGitHub, deleteAccount } from '../api/settings.api.js';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import NotificationToast from '../components/features/repos/NotificationToast.jsx';

function StatusBadge({ connected }) {
  return (
    <Badge variant={connected ? 'success' : 'danger'}>
      {connected ? 'Connected' : 'Disconnected'}
    </Badge>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  const loadSettings = async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchSettings();
      setSettings(data);
    } catch (fetchError) {
      setError(fetchError.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setError(null);

    try {
      await disconnectGitHub();
      setSuccessMessage('GitHub disconnected successfully.');
      await loadSettings();
    } catch (apiError) {
      setError(apiError.message || 'Failed to disconnect GitHub');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (confirmation !== 'DELETE') {
      setError('Please type DELETE to confirm account deletion.');
      return;
    }

    setDeleting(true);
    setError(null);

    try {
      await deleteAccount();
      setSuccessMessage('Account deleted successfully.');
      window.location.reload();
    } catch (apiError) {
      setError(apiError.message || 'Failed to delete account');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Card key={index} className="h-32 rounded-3xl bg-slate-100 p-6" />
          ))}
        </div>
        <Card className="h-80 rounded-3xl bg-slate-100 p-6" />
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <div className="space-y-3">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <Button variant="secondary" onClick={loadSettings}>
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  if (!settings) {
    return (
      <EmptyState
        title="Settings unavailable"
        description="Unable to load your settings at this time."
      />
    );
  }

  const { user, github, statistics, webhookStatus } = settings;

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Settings</h2>
          <p className="mt-2 text-slate-600">Manage your GitHub integration and account preferences.</p>
        </div>
        <Button variant="secondary" onClick={loadSettings}>
          Refresh
        </Button>
      </div>

      {successMessage && (
        <NotificationToast message={successMessage} variant="success" onClose={() => setSuccessMessage(null)} />
      )}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-4">
          <Card>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-center gap-4">
                <img
                  src={user.githubAvatar || '/placeholder-avatar.png'}
                  alt="Avatar"
                  className="h-20 w-20 rounded-full bg-slate-100 object-cover"
                />
                <div>
                  <p className="text-lg font-semibold text-slate-900">{user.name || user.githubUsername}</p>
                  <p className="text-sm text-slate-600">{user.email || 'No email available'}</p>
                </div>
              </div>
              <div className="grid gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">GitHub Username</p>
                  <p className="mt-1 text-sm text-slate-900">{user.githubUsername || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Account Created</p>
                  <p className="mt-1 text-sm text-slate-900">{new Date(user.accountCreatedAt).toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">GitHub Connection</h3>
                <p className="mt-2 text-sm text-slate-600">Manage your GitHub integration status.</p>
              </div>
              <StatusBadge connected={github.connected} />
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Connected Repositories</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{github.totalConnectedRepositories}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">Webhooks Configured</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{github.webhookConfiguredCount}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {github.connected ? (
                <Button variant="danger" onClick={handleDisconnect} loading={disconnecting}>
                  Disconnect GitHub
                </Button>
              ) : (
                <Button variant="primary" onClick={redirectToGitHubLogin}>
                  Connect GitHub
                </Button>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Danger Zone</h3>
                <p className="mt-2 text-sm text-slate-600">Delete your account and all associated data.</p>
              </div>
            </div>
            <div className="mt-6 space-y-3">
              <p className="text-sm text-slate-700">
                This action cannot be undone. Your user account, repositories, rules, events, and executions will be deleted.
              </p>
              <label className="block text-sm font-medium text-slate-700">
                Type <span className="font-semibold">DELETE</span> to confirm
                <input
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  placeholder="DELETE"
                />
              </label>
              <Button
                variant="danger"
                onClick={handleDeleteAccount}
                disabled={confirmation !== 'DELETE'}
                loading={deleting}
              >
                Delete Account
              </Button>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Webhook Status</h3>
                <p className="mt-2 text-sm text-slate-600">Repository webhook configuration details.</p>
              </div>
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full text-left text-sm text-slate-700">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-900">
                    <th className="px-4 py-3 font-semibold">Repository</th>
                    <th className="px-4 py-3 font-semibold">Webhook Configured</th>
                    <th className="px-4 py-3 font-semibold">Last Received</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {webhookStatus.map((item) => (
                    <tr key={item.repository} className="border-b border-slate-200 last:border-none hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{item.repository}</td>
                      <td className="px-4 py-3">{item.webhookConfigured ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-3">{item.lastWebhookReceived ? new Date(item.lastWebhookReceived).toLocaleString() : 'Never'}</td>
                      <td className="px-4 py-3"><Badge variant={item.webhookConfigured ? 'success' : 'danger'}>{item.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {webhookStatus.length === 0 && (
                <p className="mt-4 text-sm text-slate-600">No connected repositories available.</p>
              )}
            </div>
          </Card>

          <Card>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm uppercase tracking-wide text-slate-500">Total Rules</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{statistics.totalRules}</p>
              </div>
              <div>
                <p className="text-sm uppercase tracking-wide text-slate-500">Total Events</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{statistics.totalEvents}</p>
              </div>
              <div>
                <p className="text-sm uppercase tracking-wide text-slate-500">Total Executions</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{statistics.totalRuleExecutions}</p>
              </div>
              <div>
                <p className="text-sm uppercase tracking-wide text-slate-500">Connected Repos</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{github.totalConnectedRepositories}</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
