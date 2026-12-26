import { apiClient } from './client';

export const repositoriesApi = {
  list: async () => {
    const { data } = await apiClient.get('/repositories');
    return data.data.repositories;
  },
  getById: async (id) => {
    const { data } = await apiClient.get(`/repositories/${id}`);
    return data.data.repository;
  },
  connect: async (payload) => {
    const { data } = await apiClient.post('/repositories/connect', payload);
    return data.data.repository;
  },
  remove: async (id) => {
    const { data } = await apiClient.delete(`/repositories/${id}`);
    return data;
  },
  startIndex: async (id) => {
    const { data } = await apiClient.post(`/repositories/${id}/index`);
    return data.data;
  },
  sync: async (id) => {
    const { data } = await apiClient.post(`/repositories/${id}/sync`);
    return data.data;
  },
  getStatus: async (id) => {
    const { data } = await apiClient.get(`/repositories/${id}/status`);
    return data.data;
  },
  getTree: async (id) => {
    const { data } = await apiClient.get(`/repositories/${id}/tree`);
    return data.data;
  },
  getFile: async (id, path) => {
    const { data } = await apiClient.get(`/repositories/${id}/file`, {
      params: { path },
    });
    return data.data;
  },
  getActivitySummary: async () => {
    const { data } = await apiClient.get('/repositories/activity/summary');
    return data.data;
  },
};
