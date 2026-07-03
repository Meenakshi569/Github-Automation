import api from './axios.js';

export async function fetchSettings() {
  const response = await api.get('/settings');
  return response.data.data;
}

export async function disconnectGitHub() {
  const response = await api.post('/settings/github/disconnect');
  return response.data.data;
}

export async function deleteAccount() {
  const response = await api.delete('/settings/account');
  return response.data.data;
}
