import type {
  ApiError,
  ChatRequest,
  ChatResponse,
  Message,
  StreamDonePayload,
  StreamTokenPayload,
} from '../types/api';
import { authStorage } from '../utils/authStorage';
import { API_BASE_URL, ApiClientError, apiClient, notifyUnauthorized } from './apiClient';

export interface StreamHandlers {
  onToken: (token: string) => void;
  onDone?: (messageId: string) => void;
  signal?: AbortSignal;
}

function parseSseBlock(block: string, handlers: StreamHandlers): void {
  const lines = block.split('\n');
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventName = line.slice('event:'.length).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trim());
    }
  }

  if (dataLines.length === 0) {
    return;
  }

  const rawData = dataLines.join('\n');

  if (eventName === 'token') {
    const parsed = JSON.parse(rawData) as StreamTokenPayload;
    handlers.onToken(parsed.token);
  } else if (eventName === 'done') {
    const parsed = JSON.parse(rawData) as StreamDonePayload;
    handlers.onDone?.(parsed.id);
  } else if (eventName === 'error') {
    let message = 'Streaming request failed. Please retry.';
    let status = 500;
    try {
      const parsed = JSON.parse(rawData) as Partial<ApiError>;
      if (typeof parsed.message === 'string' && parsed.message) {
        message = parsed.message;
      }
      if (typeof parsed.status === 'number') {
        status = parsed.status;
      }
    } catch {
      if (rawData) {
        message = rawData;
      }
    }
    throw new ApiClientError({
      status,
      error: 'Stream Error',
      message,
      timestamp: new Date().toISOString(),
    });
  }
}

export const chatService = {
  async getMessages(): Promise<Message[]> {
    const response = await apiClient.get<Message[]>('/api/messages');
    return response.data;
  },

  async sendMessage(message: string, signal?: AbortSignal): Promise<ChatResponse> {
    const payload: ChatRequest = { message };
    const response = await apiClient.post<ChatResponse>('/api/chat', payload, { signal });
    return response.data;
  },

  async streamMessage(message: string, handlers: StreamHandlers): Promise<void> {
    const token = authStorage.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ message } satisfies ChatRequest),
      signal: handlers.signal,
    });

    if (!response.ok) {
      let errorPayload: ApiError;
      try {
        errorPayload = (await response.json()) as ApiError;
      } catch {
        errorPayload = {
          status: response.status,
          error: response.statusText || `HTTP ${response.status}`,
          message: 'Request failed. Please try again.',
          timestamp: new Date().toISOString(),
        };
      }

      if (response.status === 401) {
        notifyUnauthorized();
      }

      throw new ApiClientError(errorPayload);
    }

    if (!response.body) {
      throw new ApiClientError({
        status: 500,
        error: 'Stream Error',
        message: 'Streaming response body is not available.',
        timestamp: new Date().toISOString(),
      });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() ?? '';

      for (const block of blocks) {
        if (block.trim()) {
          parseSseBlock(block, handlers);
        }
      }
    }

    if (buffer.trim()) {
      parseSseBlock(buffer, handlers);
    }
  },
};
