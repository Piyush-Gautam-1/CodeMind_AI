import { apiClient } from './client';

export const chatApi = {
  ask: async (payload) => {
    const { data } = await apiClient.post('/chat', payload);
    return data.data;
  },
  getHistory: async (repositoryId) => {
    const { data } = await apiClient.get(`/chat/history/${repositoryId}`);
    return data.data.conversations;
  },
  deleteConversation: async (conversationId) => {
    const { data } = await apiClient.delete(`/chat/${conversationId}`);
    return data;
  },
  searchFunctions: async (payload) => {
    const { data } = await apiClient.post('/chat/search', payload);
    return data.data.results;
  },
};
