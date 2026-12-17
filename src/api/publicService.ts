import type { HomeResponse } from '../types/api';
import { apiClient } from './apiClient';

export const publicService = {
  async getHome(): Promise<HomeResponse> {
    const response = await apiClient.get<HomeResponse>('/api/public/home');
    return response.data;
  },
};
