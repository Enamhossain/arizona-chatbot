import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChatInput } from '../components/ChatInput';

describe('ChatInput', () => {
  it('disables Send button when input is empty or whitespace only', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<ChatInput disabled={false} onSend={onSend} />);

    const sendButton = screen.getByRole('button', { name: 'Send' });
    const textarea = screen.getByLabelText('Type your message');

    expect(sendButton).toBeDisabled();

    await user.type(textarea, '   ');
    expect(sendButton).toBeDisabled();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('sends trimmed message on Enter and clears input', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<ChatInput disabled={false} onSend={onSend} />);

    const textarea = screen.getByLabelText('Type your message');
    await user.type(textarea, '  Hello Aria!  {Enter}');

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith('Hello Aria!');
    expect(textarea).toHaveValue('');
  });

  it('disables input and button while loading', () => {
    render(<ChatInput disabled={true} onSend={vi.fn()} />);

    expect(screen.getByLabelText('Type your message')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sending...' })).toBeDisabled();
  });
});
