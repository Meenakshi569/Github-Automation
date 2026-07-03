import { useCallback, useEffect, useMemo, useState } from 'react';
import * as repositoriesApi from '../api/repositories.api.js';

export function useRepositories() {
  const [availableRepos, setAvailableRepos] = useState([]);
  const [connectedRepos, setConnectedRepos] = useState([]);

  const [availableLoading, setAvailableLoading] = useState(true);
  const [connectedLoading, setConnectedLoading] = useState(true);

  const [availableError, setAvailableError] = useState(null);
  const [connectedError, setConnectedError] = useState(null);

  const [connectingId, setConnectingId] = useState(null);
  const [disconnectingId, setDisconnectingId] = useState(null);
  const [configuringWebhookId, setConfiguringWebhookId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [notificationVariant, setNotificationVariant] = useState('success');

  const connectedIds = useMemo(
    () => new Set(connectedRepos.map((repo) => String(repo.githubRepoId))),
    [connectedRepos]
  );

  const fetchAvailable = useCallback(async () => {
    setAvailableLoading(true);
    setAvailableError(null);

    try {
      const repos = await repositoriesApi.getRepositories();
      setAvailableRepos(repos);
    } catch (error) {
      setAvailableError(error.message);
    } finally {
      setAvailableLoading(false);
    }
  }, []);

  const fetchConnected = useCallback(async () => {
    setConnectedLoading(true);
    setConnectedError(null);

    try {
      const repos = await repositoriesApi.getConnectedRepositories();
      setConnectedRepos(repos);
    } catch (error) {
      setConnectedError(error.message);
    } finally {
      setConnectedLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchAvailable(), fetchConnected()]);
  }, [fetchAvailable, fetchConnected]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const connectRepo = useCallback(
    async (repositoryId) => {
      setConnectingId(repositoryId);

      try {
        const connected = await repositoriesApi.connectRepository(repositoryId);
        setConnectedRepos((prev) => [connected, ...prev.filter((repo) => repo.id !== connected.id)]);
        setNotification(`${connected.repoName} connected successfully`);
        setNotificationVariant('success');
        await fetchAvailable();
      } catch (error) {
        setNotification(null);
        throw error;
      } finally {
        setConnectingId(null);
      }
    },
    [fetchAvailable]
  );

  const disconnectRepo = useCallback(async (id) => {
    setDisconnectingId(id);

    try {
      await repositoriesApi.disconnectRepository(id);
      setConnectedRepos((prev) => prev.filter((repo) => repo.id !== id));
      await fetchAvailable();
    } finally {
      setDisconnectingId(null);
    }
  }, [fetchAvailable]);

  const handleConnect = useCallback(
    async (repositoryId) => {
      try {
        await connectRepo(repositoryId);
      } catch (error) {
        setAvailableError(error.message);
      }
    },
    [connectRepo]
  );

  const handleDisconnect = useCallback(
    async (id) => {
      try {
        await disconnectRepo(id);
      } catch (error) {
        setConnectedError(error.message);
      }
    },
    [disconnectRepo]
  );

  const handleConfigureWebhook = useCallback(async (id) => {
    setConfiguringWebhookId(id);

    try {
      const updated = await repositoriesApi.configureWebhook(id);
      setConnectedRepos((prev) =>
        prev.map((repo) => (repo.id === updated.id ? updated : repo))
      );
      setNotificationVariant('success');
      setNotification(`Webhook connected for ${updated.repoName}`);
    } catch (error) {
      setNotificationVariant('error');
      setNotification(error.message);
    } finally {
      setConfiguringWebhookId(null);
    }
  }, []);

  return {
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
  };
}
