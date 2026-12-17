import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Message } from '../types/api';

interface ChatMessageListProps {
  messages: Message[];
  isTyping: boolean;
  streamingMessageId?: string | null;
  username?: string | null;
  disabled?: boolean;
  onSelectPrompt?: (prompt: string) => void;
}

const STARTER_PROMPTS = [
  'What can you help me with today?',
  'Explain how SSE streaming works in simple terms.',
  'Help me outline a clean React component structure.',
  'Give me 3 productivity tips for focused coding.',
];

function formatMessageTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderInlineFormatting(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code key={idx} className="inline-code">
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return <strong key={idx}>{token.slice(2, -2)}</strong>;
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

function renderTextBlocks(text: string, keyPrefix: string): ReactNode[] {
  const lines = text.split('\n');
  const nodes: ReactNode[] = [];
  let listItems: string[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = (indexKey: number) => {
    if (paragraphLines.length === 0) {
      return;
    }
    const content = paragraphLines.join('\n');
    nodes.push(
      <p key={`${keyPrefix}-p-${indexKey}`} className="message-paragraph">
        {content.split('\n').map((line, i, arr) => (
          <Fragment key={i}>
            {renderInlineFormatting(line)}
            {i < arr.length - 1 ? <br /> : null}
          </Fragment>
        ))}
      </p>,
    );
    paragraphLines = [];
  };

  const flushList = (indexKey: number) => {
    if (listItems.length === 0) {
      return;
    }
    nodes.push(
      <ul key={`${keyPrefix}-ul-${indexKey}`} className="message-list">
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineFormatting(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((line, idx) => {
    const bulletMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph(idx);
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(idx);
    if (line.trim() === '') {
      flushParagraph(idx);
    } else {
      paragraphLines.push(line);
    }
  });

  flushList(lines.length);
  flushParagraph(lines.length + 1);
  return nodes;
}

function FormattedBotMessage({
  content,
  isStreaming,
}: {
  content: string;
  isStreaming: boolean;
}) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="message-content">
      {segments.map((segment, index) => {
        if (segment.startsWith('```') && segment.endsWith('```') && segment.length >= 6) {
          const inner = segment.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
          return (
            <pre key={index} className="message-code-block">
              <code>{inner}</code>
            </pre>
          );
        }
        if (!segment) {
          return null;
        }
        return <Fragment key={index}>{renderTextBlocks(segment, `seg-${index}`)}</Fragment>;
      })}
      {isStreaming ? <span className="streaming-cursor" aria-hidden="true" /> : null}
    </div>
  );
}

export function ChatMessageList({
  messages,
  isTyping,
  streamingMessageId = null,
  username,
  disabled = false,
  onSelectPrompt,
}: ChatMessageListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior });
    }
  }, []);

  const lastMessage = messages[messages.length - 1];
  const lastMessageRole = lastMessage?.role;

  useEffect(() => {
    if (lastMessageRole === 'user' || isTyping) {
      isNearBottomRef.current = true;
      scrollToBottom('smooth');
      return;
    }

    if (isNearBottomRef.current) {
      scrollToBottom('smooth');
    }
  }, [messages, isTyping, lastMessageRole, scrollToBottom]);

  function handleScroll() {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 96;
    isNearBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom && messages.length > 0);
  }

  async function handleCopy(messageId: string, content: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(messageId);
      window.setTimeout(() => {
        setCopiedId((current) => (current === messageId ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors silently
    }
  }

  const userInitial = username ? username.charAt(0).toUpperCase() : 'Y';

  return (
    <div className="chat-body-wrap">
      <div className="chat-body" ref={containerRef} onScroll={handleScroll}>
        {messages.length === 0 && !isTyping ? (
          <div className="chat-empty">
            <div className="chat-empty-icon" aria-hidden="true">
              A
            </div>
            <p className="chat-empty-title">Start a conversation with Aria</p>
            <p className="chat-empty-subtitle">
              Ask anything below or pick a quick prompt to test live streaming replies.
            </p>
            {onSelectPrompt ? (
              <div className="starter-chips">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="starter-chip"
                    disabled={disabled}
                    onClick={() => onSelectPrompt(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="chat-messages" role="log" aria-live="polite" aria-label="Chat messages">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isStreamingThis = !isUser && streamingMessageId === msg.id;
              const isCopied = copiedId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`message-row ${isUser ? 'message-row-user' : 'message-row-bot'}`}
                >
                  {!isUser && (
                    <div className="aria-avatar aria-avatar-sm" aria-hidden="true">
                      A
                    </div>
                  )}

                  <div className={`message-bubble ${isUser ? 'bubble-user' : 'bubble-bot'}`}>
                    <div className="message-meta">
                      <span className="message-author">{isUser ? 'You' : 'Aria'}</span>
                      <div className="message-meta-right">
                        <span className="message-time">{formatMessageTime(msg.timestamp)}</span>
                        {!isUser && !isStreamingThis && (
                          <button
                            type="button"
                            className={`copy-msg-btn ${isCopied ? 'copied' : ''}`}
                            onClick={() => void handleCopy(msg.id, msg.content)}
                            aria-label={isCopied ? 'Message copied' : 'Copy message'}
                          >
                            {isCopied ? (
                              <>
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                  aria-hidden="true"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M20 6L9 17l-5-5"
                                  />
                                </svg>
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  aria-hidden="true"
                                >
                                  <rect x="9" y="9" width="13" height="13" rx="2" />
                                  <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                                </svg>
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {isUser ? (
                      <div className="message-content">
                        <p className="message-text">{msg.content}</p>
                      </div>
                    ) : (
                      <FormattedBotMessage content={msg.content} isStreaming={isStreamingThis} />
                    )}
                  </div>

                  {isUser && (
                    <div className="user-msg-avatar" aria-hidden="true">
                      {userInitial}
                    </div>
                  )}
                </div>
              );
            })}

            {isTyping && (
              <div className="message-row message-row-bot" aria-label="Aria is typing">
                <div className="aria-avatar aria-avatar-sm" aria-hidden="true">
                  A
                </div>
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
        )}
      </div>

      {showScrollBottom && (
        <button
          type="button"
          className="scroll-bottom-btn"
          onClick={() => {
            isNearBottomRef.current = true;
            setShowScrollBottom(false);
            scrollToBottom('smooth');
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m0 0l-6-6m6 6l6-6" />
          </svg>
          <span>Jump to latest</span>
        </button>
      )}
    </div>
  );
}
