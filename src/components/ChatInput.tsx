import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

interface ChatInputProps {
  disabled: boolean;
  onSend: (message: string) => void;
  focusTrigger?: number;
}

export function ChatInput({ disabled, onSend, focusTrigger = 0 }: ChatInputProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [focusTrigger]);

  const trimmed = text.trim();
  const canSend = !disabled && trimmed.length > 0;

  function submitMessage() {
    if (!canSend) {
      return;
    }
    onSend(trimmed);
    setText('');
    inputRef.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitMessage();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  }

  return (
    <form className="chat-input-form" onSubmit={handleSubmit}>
      <label htmlFor="chat-message-input" className="sr-only">
        Type your message
      </label>
      <textarea
        ref={inputRef}
        id="chat-message-input"
        className="chat-textarea"
        rows={1}
        placeholder="Ask Aria anything... (Enter to send, Shift+Enter for new line)"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
      />
      <button type="submit" className="btn btn-primary" disabled={!canSend}>
        {disabled ? 'Sending...' : 'Send'}
      </button>
    </form>
  );
}
