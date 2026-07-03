import api from './axios.js';

export async function getRules() {
  const { data } = await api.get('/rules');
  return data.data;
}

export async function getRule(id) {
  const { data } = await api.get(`/rules/${id}`);
  return data.data;
}

export async function createRule(payload) {
  const { data } = await api.post('/rules', payload);
  return data.data;
}

export async function updateRule(id, payload) {
  const { data } = await api.patch(`/rules/${id}`, payload);
  return data.data;
}

export async function deleteRule(id) {
  const { data } = await api.delete(`/rules/${id}`);
  return data.data;
}
