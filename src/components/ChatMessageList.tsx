import { useEffect, useRef } from 'react';
import type { Message } from '../types/api';

interface ChatMessageListProps {
  messages: Message[];
  isTyping: boolean;
}

function formatMessageTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatMessageList({ messages, isTyping }: ChatMessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  if (messages.length === 0 && !isTyping) {
    return (
      <div className="chat-empty">
        <p className="chat-empty-title">No messages yet</p>
        <p className="chat-empty-subtitle">Ask Aria a question below to start the conversation.</p>
      </div>
    );
  }

  return (
    <div className="chat-messages" role="log" aria-live="polite" aria-label="Chat messages">
      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        return (
          <div
            key={msg.id}
            className={`message-row ${isUser ? 'message-row-user' : 'message-row-bot'}`}
          >
            <div className={`message-bubble ${isUser ? 'bubble-user' : 'bubble-bot'}`}>
              <div className="message-meta">
                <span className="message-author">{isUser ? 'You' : 'Aria'}</span>
                <span className="message-time">{formatMessageTime(msg.timestamp)}</span>
              </div>
              <p className="message-text">{msg.content}</p>
            </div>
          </div>
        );
      })}

      {isTyping && (
        <div className="message-row message-row-bot" aria-label="Aria is typing">
          <div className="message-bubble bubble-bot typing-bubble">
            <span className="typing-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="sr-only">Aria is typing...</span>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
