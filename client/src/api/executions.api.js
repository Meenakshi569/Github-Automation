import api from './axios.js';

export async function fetchExecutions({ page = 1, limit = 20, repository, rule, status, search } = {}) {
  const params = { page, limit };

  if (repository) params.repository = repository;
  if (rule) params.rule = rule;
  if (status) params.status = status;
  if (search) params.search = search;

  const response = await api.get('/executions', { params });
  return response.data.data;
}

export async function fetchExecutionById(id) {
  const response = await api.get(`/executions/${id}`);
  return response.data.data;
}
