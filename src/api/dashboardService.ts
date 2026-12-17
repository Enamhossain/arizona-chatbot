import type { DashboardResponse } from '../types/api';
import { apiClient } from './apiClient';

export const dashboardService = {
  async getDashboard(): Promise<DashboardResponse> {
    const response = await apiClient.get<DashboardResponse>('/api/dashboard');
    return response.data;
  },
};
