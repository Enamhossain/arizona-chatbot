import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInput } from '../components/ChatInput';
import { ChatMessageList } from '../components/ChatMessageList';
import { Navbar } from '../components/Navbar';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { LoginPage } from '../pages/LoginPage';

describe('UI/UX enhancements', () => {
  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('toggles light and dark theme from Navbar', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <Navbar />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>,
    );

    const toggleBtn = screen.getByRole('button', { name: /switch to dark theme/i });
    await user.click(toggleBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /switch to light theme/i })).toBeInTheDocument();
  });

  it('supports password visibility toggle and demo fill on LoginPage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.type).toBe('text');

    await user.click(screen.getByRole('button', { name: 'Fill demo credentials' }));
    expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('candidate-demo');
    expect(passwordInput.value).toBe('password123');
  });

  it('renders starter prompts in empty ChatMessageList and handles selection', async () => {
    const user = userEvent.setup();
    const onSelectPrompt = vi.fn();

    render(
      <ChatMessageList
        messages={[]}
        isTyping={false}
        onSelectPrompt={onSelectPrompt}
      />,
    );

    const firstPrompt = screen.getByRole('button', {
      name: 'What can you help me with today?',
    });
    await user.click(firstPrompt);
    expect(onSelectPrompt).toHaveBeenCalledWith('What can you help me with today?');
  });

  it('renders formatted bot messages and copy button', () => {
    render(
      <ChatMessageList
        messages={[
          {
            id: 'bot-1',
            role: 'bot',
            content: 'Use **SSE** with `fetch()` for streaming.',
            timestamp: '2026-12-17T12:00:00Z',
          },
        ]}
        isTyping={false}
        username="candidate-enam"
      />,
    );

    expect(screen.getByText('SSE').tagName).toBe('STRONG');
    expect(screen.getByText('fetch()').tagName).toBe('CODE');
    expect(screen.getByRole('button', { name: 'Copy message' })).toBeInTheDocument();
  });

  it('supports Stop streaming button in ChatInput', async () => {
    const user = userEvent.setup();
    const onStop = vi.fn();

    render(
      <ChatInput
        disabled={true}
        onSend={vi.fn()}
        isStreaming={true}
        onStopStreaming={onStop}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Stop' }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('populates initialValue in ChatInput', () => {
    render(
      <ChatInput
        disabled={false}
        onSend={vi.fn()}
        initialValue="Prefilled starter prompt"
      />,
    );

    expect(screen.getByLabelText('Type your message')).toHaveValue('Prefilled starter prompt');
  });
});
