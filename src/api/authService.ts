import type { LoginRequest, LoginResponse } from '../types/api';
import { apiClient } from './apiClient';

export const authService = {
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>('/api/auth/login', credentials);
    return response.data;
  },
};
