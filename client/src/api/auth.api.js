import api from './axios.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export async function getMe() {
  const { data } = await api.get('/auth/me');
  return data.data;
}

export async function logout() {
  await api.post('/auth/logout');
}

export function redirectToGitHubLogin() {
  window.location.href = `${API_URL}/auth/github`;
}
