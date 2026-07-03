import { useRepositories } from '../hooks/useRepositories.js';
import RepoSection from '../components/features/repos/RepoSection.jsx';
import RepoGrid from '../components/features/repos/RepoGrid.jsx';
import ConnectedRepoCard from '../components/features/repos/ConnectedRepoCard.jsx';
import AvailableRepoCard from '../components/features/repos/AvailableRepoCard.jsx';
import RepoErrorState from '../components/features/repos/RepoErrorState.jsx';
import RepoSkeletonGrid from '../components/features/repos/RepoSkeletonGrid.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import NotificationToast from '../components/features/repos/NotificationToast.jsx';

function ConnectedSection({
  repos,
  loading,
  error,
  onRetry,
  onDisconnect,
  onConfigureWebhook,
  disconnectingId,
  configuringWebhookId,
}) {
  if (loading) {
    return <RepoSkeletonGrid count={3} />;
  }

  if (error) {
    return <RepoErrorState message={error} onRetry={onRetry} />;
  }

  if (repos.length === 0) {
    return (
      <EmptyState
        title="No repositories connected"
        description="Connect a repository from the list below to get started."
      />
    );
  }

  return (
    <RepoGrid>
      {repos.map((repo) => (
        <ConnectedRepoCard
          key={repo.id}
          repo={repo}
          onDisconnect={onDisconnect}
          onConfigureWebhook={onConfigureWebhook}
          disconnecting={disconnectingId === repo.id}
          configuringWebhook={configuringWebhookId === repo.id}
        />
      ))}
    </RepoGrid>
  );
}

function AvailableSection({
  repos,
  connectedIds,
  loading,
  error,
  onRetry,
  onConnect,
  connectingId,
}) {
  if (loading) {
    return <RepoSkeletonGrid count={6} />;
  }

  if (error) {
    return <RepoErrorState message={error} onRetry={onRetry} />;
  }

  if (repos.length === 0) {
    return (
      <EmptyState
        title="No repositories found"
        description="We couldn't find any GitHub repositories owned by your account."
      />
    );
  }

  return (
    <RepoGrid>
      {repos.map((repo) => (
        <AvailableRepoCard
          key={repo.id}
          repo={repo}
          isConnected={connectedIds.has(String(repo.id))}
          onConnect={onConnect}
          connecting={connectingId === repo.id}
        />
      ))}
    </RepoGrid>
  );
}

export default function ReposPage() {
  const {
    availableRepos,
    connectedRepos,
    connectedIds,
    availableLoading,
    connectedLoading,
    availableError,
    connectedError,
    connectingId,
    disconnectingId,
    configuringWebhookId,
    notification,
    notificationVariant,
    setNotification,
    fetchAvailable,
    fetchConnected,
    handleConnect,
    handleDisconnect,
    handleConfigureWebhook,
  } = useRepositories();

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Repositories</h1>
        <p className="mt-2 text-slate-600">
          Connect GitHub repositories to enable automation for your projects.
        </p>
      </div>

      <RepoSection
        title="Connected Repositories"
        description="Repositories currently linked to this application."
      >
        <ConnectedSection
          repos={connectedRepos}
          loading={connectedLoading}
          error={connectedError}
          onRetry={fetchConnected}
          onDisconnect={handleDisconnect}
          onConfigureWebhook={handleConfigureWebhook}
          disconnectingId={disconnectingId}
          configuringWebhookId={configuringWebhookId}
        />
      </RepoSection>

      <RepoSection
        title="Available GitHub Repositories"
        description="Repositories you own on GitHub. Connect one to begin."
      >
        <AvailableSection
          repos={availableRepos}
          connectedIds={connectedIds}
          loading={availableLoading}
          error={availableError}
          onRetry={fetchAvailable}
          onConnect={handleConnect}
          connectingId={connectingId}
        />
      </RepoSection>

      <NotificationToast
        message={notification}
        variant={notificationVariant}
        onClose={() => setNotification(null)}
      />
    </div>
  );
}
