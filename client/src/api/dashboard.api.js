import api from './axios.js';

export async function fetchDashboardAnalytics() {
  const response = await api.get('/dashboard/analytics');
  return response.data.data;
}
