import { apiClient } from './client';

export const agentsApi = {
  analyzeArchitecture: async (repositoryId) => {
    const { data } = await apiClient.post(`/architecture/${repositoryId}/analyze`);
    return data.data.architecture;
  },
  getArchitecture: async (repositoryId) => {
    const { data } = await apiClient.get(`/architecture/${repositoryId}`);
    return data.data.architecture;
  },

  analyzeIssue: async (payload) => {
    const { data } = await apiClient.post('/issues/analyze', payload);
    return data.data.analysis;
  },
  listIssues: async (repositoryId) => {
    const { data } = await apiClient.get(`/issues/repository/${repositoryId}`);
    return data.data.analyses;
  },

  generateDocs: async (payload) => {
    const { data } = await apiClient.post('/docs/generate', payload);
    return data.data.documentation;
  },
  getDocs: async (repositoryId) => {
    const { data } = await apiClient.get(`/docs/${repositoryId}`);
    return data.data.docs;
  },
  updateDoc: async (docId, content) => {
    const { data } = await apiClient.patch(`/docs/${docId}`, { content });
    return data.data.documentation;
  },
  exportDocUrl: (repositoryId, category) => {
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
    return `${base}/docs/${repositoryId}/export?category=${encodeURIComponent(category)}`;
  },

  reviewCode: async (payload) => {
    const { data } = await apiClient.post('/review', payload);
    return data.data.review;
  },
};
