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

describe('ChatPage retry recovery', () => {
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

  it('automatically retries transient 500 errors and delivers the reply', async () => {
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
    await user.type(input, 'Hi Aria{Enter}');

    await waitFor(
      () => {
        expect(screen.getByText('Hello recovered!')).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    expect(streamSpy).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Message failed')).not.toBeInTheDocument();
    expect(screen.getAllByText('Hi Aria')).toHaveLength(1);
  });

  it('shows Retry message after exhausting auto-retries and recovers without duplicating user message', async () => {
    const user = userEvent.setup();
    const streamSpy = vi
      .spyOn(chatService, 'streamMessage')
      .mockRejectedValueOnce(makeServerError(500, 'Simulated server error, please retry'))
      .mockRejectedValueOnce(makeServerError(500, 'Simulated server error, please retry'))
      .mockRejectedValueOnce(makeServerError(500, 'Simulated server error, please retry'))
      .mockImplementationOnce(async (_msg: string, handlers: StreamHandlers) => {
        handlers.onToken('Manual retry worked');
        handlers.onDone?.('server-msg-2');
      });

    renderChatPage();

    const input = await screen.findByLabelText('Type your message');
    await user.type(input, 'Test retry{Enter}');

    await waitFor(
      () => {
        expect(screen.getByText('Message failed')).toBeInTheDocument();
      },
      { timeout: 4000 },
    );

    expect(screen.getByText('Simulated server error, please retry')).toBeInTheDocument();
    expect(streamSpy).toHaveBeenCalledTimes(3);

    await user.click(screen.getByRole('button', { name: 'Retry message' }));

    await waitFor(() => {
      expect(screen.getByText('Manual retry worked')).toBeInTheDocument();
    });

    expect(streamSpy).toHaveBeenCalledTimes(4);
    expect(screen.getAllByText('Test retry')).toHaveLength(1);
  });

  it('does not auto-retry 401 unauthorized errors', async () => {
    const user = userEvent.setup();
    const streamSpy = vi
      .spyOn(chatService, 'streamMessage')
      .mockRejectedValueOnce(makeServerError(401, 'Session expired'));

    renderChatPage();

    const input = await screen.findByLabelText('Type your message');
    await user.type(input, '5th message{Enter}');

    await waitFor(() => {
      expect(screen.getByText('Session expired')).toBeInTheDocument();
    });

    expect(streamSpy).toHaveBeenCalledTimes(1);
  });
});
