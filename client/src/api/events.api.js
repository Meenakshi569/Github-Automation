import api from './axios.js';

export async function fetchEvents({ page = 1, limit = 20, repository, eventType, search } = {}) {
  const params = {
    page,
    limit,
  };

  if (repository) params.repository = repository;
  if (eventType) params.eventType = eventType;
  if (search) params.search = search;

  const response = await api.get('/events', { params });
  return response.data.data;
}

export async function fetchEventById(id) {
  const response = await api.get(`/events/${id}`);
  return response.data.data;
}
