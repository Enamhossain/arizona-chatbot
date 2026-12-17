import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, setUnauthorizedListener } from '../api/apiClient';
import { authStorage } from '../utils/authStorage';

describe('apiClient interceptors', () => {
  afterEach(() => {
    authStorage.clearAuth();
    setUnauthorizedListener(null);
    vi.restoreAllMocks();
  });

  it('attaches Bearer token to outgoing requests when stored', async () => {
    authStorage.setToken('test-token-123');

    const adapterSpy = vi.fn(async (config: InternalAxiosRequestConfig) => ({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));

    await apiClient.get('/api/dashboard', { adapter: adapterSpy });

    expect(adapterSpy).toHaveBeenCalledTimes(1);
    const passedConfig = adapterSpy.mock.calls[0][0];
    expect(passedConfig.headers.Authorization).toBe('Bearer test-token-123');
  });

  it('clears token and notifies listener on 401 from protected endpoint', async () => {
    authStorage.setToken('expired-token');
    authStorage.setUsername('candidate-test');
    const onUnauthorized = vi.fn();
    setUnauthorizedListener(onUnauthorized);

    const failingAdapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        config,
        null,
        {
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
          data: {
            status: 401,
            error: 'Unauthorized',
            message: 'Token expired',
            timestamp: '2026-12-17T12:00:00Z',
          },
        },
      );
    });

    await expect(apiClient.get('/api/messages', { adapter: failingAdapter })).rejects.toThrow(
      'Token expired',
    );

    expect(authStorage.getToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not trigger unauthorized listener on 401 from login endpoint', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedListener(onUnauthorized);

    const failingAdapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        config,
        null,
        {
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
          data: {
            status: 401,
            error: 'Unauthorized',
            message: 'Invalid credentials',
            timestamp: '2026-12-17T12:00:00Z',
          },
        },
      );
    });

    await expect(
      apiClient.post('/api/auth/login', { username: 'a', password: 'b' }, { adapter: failingAdapter }),
    ).rejects.toThrow('Invalid credentials');

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
