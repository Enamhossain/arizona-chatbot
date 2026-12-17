import type { Message } from '../types/api';

const TOKEN_KEY = 'chatbot_auth_token';
const USERNAME_KEY = 'chatbot_auth_username';
const CHAT_CACHE_PREFIX = 'chatbot_messages_';

function isMessage(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    (item.role === 'user' || item.role === 'bot') &&
    typeof item.content === 'string' &&
    typeof item.timestamp === 'string'
  );
}

export const authStorage = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  setToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  },

  getUsername(): string | null {
    return localStorage.getItem(USERNAME_KEY);
  },

  setUsername(username: string): void {
    localStorage.setItem(USERNAME_KEY, username);
  },

  clearAuth(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USERNAME_KEY);
  },

  getCachedMessages(username: string): Message[] {
    const raw = localStorage.getItem(`${CHAT_CACHE_PREFIX}${username}`);
    if (!raw) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(isMessage);
      }
      return [];
    } catch {
      return [];
    }
  },

  setCachedMessages(username: string, messages: Message[]): void {
    localStorage.setItem(`${CHAT_CACHE_PREFIX}${username}`, JSON.stringify(messages));
  },

  clearCachedMessages(username: string): void {
    localStorage.removeItem(`${CHAT_CACHE_PREFIX}${username}`);
  },
};
