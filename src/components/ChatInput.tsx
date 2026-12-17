import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

interface ChatInputProps {
  disabled: boolean;
  onSend: (message: string) => void;
  focusTrigger?: number;
  initialValue?: string;
  isStreaming?: boolean;
  onStopStreaming?: () => void;
}

export function ChatInput({
  disabled,
  onSend,
  focusTrigger = 0,
  initialValue = '',
  isStreaming = false,
  onStopStreaming,
}: ChatInputProps) {
  const [text, setText] = useState(initialValue);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  function resizeTextarea(el: HTMLTextAreaElement | null) {
    if (!el) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }

  useEffect(() => {
    inputRef.current?.focus();
    resizeTextarea(inputRef.current);
  }, [focusTrigger]);

  const trimmed = text.trim();
  const canSend = !disabled && trimmed.length > 0;

  function submitMessage() {
    if (!canSend) {
      return;
    }
    onSend(trimmed);
    setText('');
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.focus();
    }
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

  function handleChange(value: string) {
    setText(value);
    resizeTextarea(inputRef.current);
  }

  return (
    <div className="chat-composer">
      <form className="chat-input-form" onSubmit={handleSubmit}>
        <label htmlFor="chat-message-input" className="sr-only">
          Type your message
        </label>
        <textarea
          ref={inputRef}
          id="chat-message-input"
          className="chat-textarea"
          rows={1}
          placeholder="Ask Aria anything..."
          value={text}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
        />
        {isStreaming && onStopStreaming ? (
          <button
            type="button"
            className="btn btn-danger-soft btn-sm chat-send-btn"
            onClick={onStopStreaming}
          >
            Stop
          </button>
        ) : null}
        <button type="submit" className="btn btn-primary chat-send-btn" disabled={!canSend}>
          <span>{disabled ? 'Sending...' : 'Send'}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
          </svg>
        </button>
      </form>
      <div className="chat-composer-meta">
        <span className="chat-composer-hint">
          Press <kbd>Enter</kbd> to send &middot; <kbd>Shift</kbd> + <kbd>Enter</kbd> for new line
        </span>
        {text.length > 0 ? <span>{text.length} chars</span> : null}
      </div>
    </div>
  );
}
