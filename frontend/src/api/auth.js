import { apiClient } from './client';

export const authApi = {
  register: async (payload) => {
    const { data } = await apiClient.post('/auth/register', payload);
    return data.data;
  },
  login: async (payload) => {
    const { data } = await apiClient.post('/auth/login', payload);
    return data.data;
  },
  logout: async () => {
    const { data } = await apiClient.post('/auth/logout');
    return data;
  },
  getMe: async () => {
    const { data } = await apiClient.get('/auth/me');
    return data.data.user;
  },
  updateProfile: async (payload) => {
    const { data } = await apiClient.patch('/auth/profile', payload);
    return data.data.user;
  },
};
