import { apiClient } from './client';

export const githubApi = {
  getConnectUrl: async () => {
    const { data } = await apiClient.get('/github/connect');
    return data.data.url;
  },
  disconnect: async () => {
    const { data } = await apiClient.post('/github/disconnect');
    return data.data.user;
  },
  listRepositories: async () => {
    const { data } = await apiClient.get('/github/repositories');
    return data.data.repositories;
  },
};
