import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { setUnauthorizedListener } from '../api/apiClient';
import { authService } from '../api/authService';
import type { LoginRequest } from '../types/api';
import { authStorage } from '../utils/authStorage';

export interface AuthContextValue {
  token: string | null;
  username: string | null;
  isAuthenticated: boolean;
  sessionExpiredMessage: string | null;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => void;
  clearSessionExpiredMessage: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => authStorage.getToken());
  const [username, setUsername] = useState<string | null>(() => authStorage.getUsername());
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedListener(() => {
      setToken(null);
      setUsername(null);
      setSessionExpiredMessage('Your session has expired. Please log in again.');
    });

    return () => {
      setUnauthorizedListener(null);
    };
  }, []);

  const login = useCallback(async (credentials: LoginRequest) => {
    const trimmedUsername = credentials.username.trim();
    const response = await authService.login({
      username: trimmedUsername,
      password: credentials.password,
    });

    authStorage.setToken(response.token);
    authStorage.setUsername(trimmedUsername);
    setToken(response.token);
    setUsername(trimmedUsername);
    setSessionExpiredMessage(null);
  }, []);

  const logout = useCallback(() => {
    const currentUsername = authStorage.getUsername();
    if (currentUsername) {
      authStorage.clearCachedMessages(currentUsername);
    }
    authStorage.clearAuth();
    setToken(null);
    setUsername(null);
    setSessionExpiredMessage(null);
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      username,
      isAuthenticated: Boolean(token),
      sessionExpiredMessage,
      login,
      logout,
      clearSessionExpiredMessage,
    }),
    [token, username, sessionExpiredMessage, login, logout, clearSessionExpiredMessage],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
