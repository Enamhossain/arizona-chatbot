import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiError } from '../types/api';
import { authStorage } from '../utils/authStorage';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://mock-api-production-3d66e068.up.railway.app';

export class ApiClientError extends Error {
  readonly status: number;
  readonly error: string;
  readonly timestamp: string;

  constructor(payload: ApiError) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = payload.status;
    this.error = payload.error;
    this.timestamp = payload.timestamp;
  }
}

type UnauthorizedListener = () => void;

let unauthorizedListener: UnauthorizedListener | null = null;

export function setUnauthorizedListener(listener: UnauthorizedListener | null): void {
  unauthorizedListener = listener;
}

export function notifyUnauthorized(): void {
  authStorage.clearAuth();
  if (unauthorizedListener) {
    unauthorizedListener();
  }
}

export function isApiErrorPayload(data: unknown): data is ApiError {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const candidate = data as Record<string, unknown>;
  return (
    typeof candidate.status === 'number' &&
    typeof candidate.error === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.timestamp === 'string'
  );
}

export function toApiClientError(err: unknown): ApiClientError {
  if (err instanceof ApiClientError) {
    return err;
  }

  if (err instanceof AxiosError) {
    const responseData: unknown = err.response?.data;
    if (isApiErrorPayload(responseData)) {
      return new ApiClientError(responseData);
    }

    const status = err.response?.status ?? 0;
    return new ApiClientError({
      status,
      error: status ? `HTTP ${status}` : 'Network Error',
      message: err.message || 'Unable to reach the server. Please try again.',
      timestamp: new Date().toISOString(),
    });
  }

  if (err instanceof Error) {
    const friendlyMessage =
      err.message === 'Failed to fetch'
        ? 'Unable to reach the server. Please check your connection and try again.'
        : err.message;
    return new ApiClientError({
      status: 0,
      error: 'Client Error',
      message: friendlyMessage,
      timestamp: new Date().toISOString(),
    });
  }

  return new ApiClientError({
    status: 0,
    error: 'Unknown Error',
    message: 'An unexpected error occurred. Please try again.',
    timestamp: new Date().toISOString(),
  });
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = authStorage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const apiError = toApiClientError(error);
    const requestUrl = error.config?.url ?? '';
    const isLoginRequest = requestUrl.includes('/api/auth/login');

    // Protected endpoints return 401 when the token is missing, invalid, or expired.
    if (apiError.status === 401 && !isLoginRequest) {
      notifyUnauthorized();
    }

    return Promise.reject(apiError);
  },
);
