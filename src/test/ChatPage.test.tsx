import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../api/apiClient';
import { chatService, type StreamHandlers } from '../api/chatService';
import { AuthProvider } from '../context/AuthContext';
import { ChatPage } from '../pages/ChatPage';
import { authStorage } from '../utils/authStorage';

function makeServerError(status = 500, message = 'Simulated server error, please retry') {
  return new ApiClientError({
    status,
    error: status === 500 ? 'Internal Server Error' : 'Unauthorized',
    message,
    timestamp: '2026-12-17T12:00:00Z',
  });
}

function renderChatPage() {
  return render(
    <MemoryRouter initialEntries={['/chat']}>
      <AuthProvider>
        <ChatPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('ChatPage error handling and retry recovery', () => {
  beforeEach(() => {
    authStorage.setToken('valid-token');
    authStorage.setUsername('candidate-enam');
    vi.spyOn(chatService, 'getMessages').mockResolvedValue([]);
  });

  afterEach(() => {
    authStorage.clearAuth();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows clear error on 500 without extra requests and recovers on Retry without duplicating user bubble', async () => {
    const user = userEvent.setup();
    const streamSpy = vi
      .spyOn(chatService, 'streamMessage')
      .mockRejectedValueOnce(makeServerError(500, 'Simulated server error, please retry'))
      .mockImplementationOnce(async (_msg: string, handlers: StreamHandlers) => {
        handlers.onToken('Hello ');
        handlers.onToken('recovered!');
        handlers.onDone?.('server-msg-1');
      });

    renderChatPage();

    const input = await screen.findByLabelText('Type your message');
    await user.type(input, 'Test retry{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Message failed')).toBeInTheDocument();
    });

    expect(screen.getByText('Simulated server error, please retry')).toBeInTheDocument();
    expect(streamSpy).toHaveBeenCalledTimes(1);
    expect(authStorage.getCachedMessages('candidate-enam')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Retry message' }));

    await waitFor(() => {
      expect(screen.getByText('Hello recovered!')).toBeInTheDocument();
    });

    expect(streamSpy).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText('Test retry')).toHaveLength(1);
    expect(authStorage.getCachedMessages('candidate-enam')).toHaveLength(2);
  });

  it('supports standard non-streaming POST /api/chat mode', async () => {
    const user = userEvent.setup();
    const sendSpy = vi
      .spyOn(chatService, 'sendMessage')
      .mockResolvedValueOnce({ reply: 'Standard reply from Aria' });

    renderChatPage();

    const toggle = await screen.findByLabelText('Stream reply');
    await user.click(toggle);

    const input = screen.getByLabelText('Type your message');
    await user.type(input, 'Hello standard{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Standard reply from Aria')).toBeInTheDocument();
    });

    expect(sendSpy).toHaveBeenCalledWith('Hello standard', expect.any(AbortSignal));
  });

  it('does not repeat requests when 401 unauthorized occurs', async () => {
    const user = userEvent.setup();
    const streamSpy = vi
      .spyOn(chatService, 'streamMessage')
      .mockRejectedValueOnce(makeServerError(401, 'Token expired, please log in again'));

    renderChatPage();

    const input = await screen.findByLabelText('Type your message');
    await user.type(input, '5th message{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Token expired, please log in again')).toBeInTheDocument();
    });

    expect(streamSpy).toHaveBeenCalledTimes(1);
  });
});
