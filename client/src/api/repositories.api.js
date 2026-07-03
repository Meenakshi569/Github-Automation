import api from './axios.js';

export async function getRepositories() {
  const { data } = await api.get('/repositories');
  return data.data;
}

export async function getConnectedRepositories() {
  const { data } = await api.get('/repositories/connected');
  return data.data;
}

export async function connectRepository(repositoryId) {
  const { data } = await api.post('/repositories/connect', { repositoryId });
  return data.data;
}

export async function disconnectRepository(id) {
  const { data } = await api.delete(`/repositories/${id}`);
  return data.data;
}

export async function configureWebhook(id) {
  const { data } = await api.post(`/repositories/${id}/webhook`);
  return data.data;
}
