import { apiClient } from './client';

export const evaluationApi = {
  getMetrics: async () => {
    const { data } = await apiClient.get('/evaluation/metrics');
    return data.data;
  },
  runPrecisionEval: async (payload) => {
    const { data } = await apiClient.post('/evaluation/run', payload);
    return data.data.evaluationRun;
  },
  submitHumanReview: async (id, payload) => {
    const { data } = await apiClient.patch(`/evaluation/${id}/review`, payload);
    return data.data.evaluationRun;
  },
};
