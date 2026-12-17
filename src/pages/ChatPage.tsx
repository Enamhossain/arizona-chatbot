import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiClientError, toApiClientError } from '../api/apiClient';
import { chatService } from '../api/chatService';
import { ChatInput } from '../components/ChatInput';
import { ChatMessageList } from '../components/ChatMessageList';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useAuth } from '../context/AuthContext';
import type { Message } from '../types/api';
import { authStorage } from '../utils/authStorage';

interface ChatLocationState {
  starterPrompt?: string;
}

const MAX_AUTO_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 450;

function createLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isRetryableServerError(err: ApiClientError): boolean {
  return err.status >= 500 || err.status === 0;
}

function waitWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    function onAbort() {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function ChatPage() {
  const { username } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [messages, setMessages] = useState<Message[]>(() =>
    username ? authStorage.getCachedMessages(username) : [],
  );
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [isSending, setIsSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const [useStreaming, setUseStreaming] = useState(true);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [initialPrompt] = useState<string>(() => {
    const state = location.state as ChatLocationState | null;
    return state?.starterPrompt ?? '';
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<Message[]>(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    const state = location.state as ChatLocationState | null;
    if (state?.starterPrompt) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const persistMessages = useCallback(
    (nextMessages: Message[]) => {
      if (username) {
        authStorage.setCachedMessages(username, nextMessages);
      }
    },
    [username],
  );

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const serverMessages = await chatService.getMessages();
      setMessages(serverMessages);
      persistMessages(serverMessages);
    } catch (err) {
      setHistoryError(toApiClientError(err).message);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [persistMessages]);

  useEffect(() => {
    let cancelled = false;

    chatService
      .getMessages()
      .then((serverMessages) => {
        if (!cancelled) {
          setMessages(serverMessages);
          persistMessages(serverMessages);
          setHistoryError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setHistoryError(toApiClientError(err).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingHistory(false);
        }
      });

    return () => {
      cancelled = true;
      abortControllerRef.current?.abort();
    };
  }, [persistMessages]);

  async function sendChatMessage(text: string, isRetry: boolean) {
    setSendError(null);
    setFailedMessage(null);
    setRetryAttempt(0);
    setIsSending(true);
    setIsTyping(true);

    if (!isRetry) {
      const userMessage: Message = {
        id: createLocalId(),
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => {
        const next = [...prev, userMessage];
        persistMessages(next);
        return next;
      });
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      for (let attempt = 0; attempt <= MAX_AUTO_RETRIES; attempt += 1) {
        if (attempt > 0) {
          setRetryAttempt(attempt);
          setIsTyping(true);
          await waitWithSignal(RETRY_BASE_DELAY_MS * attempt, controller.signal);
        }

        if (useStreaming) {
          const streamingBotId = createLocalId();
          let hasStartedBotBubble = false;

          try {
            await chatService.streamMessage(text, {
              signal: controller.signal,
              onToken: (token) => {
                if (!hasStartedBotBubble) {
                  hasStartedBotBubble = true;
                  setIsTyping(false);
                  setStreamingMessageId(streamingBotId);
                  const initialBotMsg: Message = {
                    id: streamingBotId,
                    role: 'bot',
                    content: token,
                    timestamp: new Date().toISOString(),
                  };
                  setMessages((prev) => [...prev, initialBotMsg]);
                } else {
                  setMessages((prev) =>
                    prev.map((msg) =>
                      msg.id === streamingBotId ? { ...msg, content: msg.content + token } : msg,
                    ),
                  );
                }
              },
              onDone: (serverId) => {
                setStreamingMessageId(null);
                setMessages((prev) => {
                  const updated = prev.map((msg) =>
                    msg.id === streamingBotId ? { ...msg, id: serverId } : msg,
                  );
                  persistMessages(updated);
                  return updated;
                });
              },
            });
            return;
          } catch (err) {
            if (controller.signal.aborted) {
              persistMessages(messagesRef.current);
              return;
            }

            if (hasStartedBotBubble) {
              setStreamingMessageId(null);
              setMessages((prev) => prev.filter((msg) => msg.id !== streamingBotId));
            }

            const apiError = toApiClientError(err);
            if (attempt < MAX_AUTO_RETRIES && isRetryableServerError(apiError)) {
              continue;
            }
            throw apiError;
          }
        } else {
          try {
            const response = await chatService.sendMessage(text, controller.signal);
            const botMessage: Message = {
              id: createLocalId(),
              role: 'bot',
              content: response.reply,
              timestamp: new Date().toISOString(),
            };
            setMessages((prev) => {
              const updated = [...prev, botMessage];
              persistMessages(updated);
              return updated;
            });
            return;
          } catch (err) {
            if (controller.signal.aborted) {
              return;
            }
            const apiError = toApiClientError(err);
            if (attempt < MAX_AUTO_RETRIES && isRetryableServerError(apiError)) {
              continue;
            }
            throw apiError;
          }
        }
      }
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      setSendError(toApiClientError(err).message);
      setFailedMessage(text);
    } finally {
      abortControllerRef.current = null;
      setStreamingMessageId(null);
      setRetryAttempt(0);
      setIsTyping(false);
      setIsSending(false);
      setFocusTrigger((count) => count + 1);
    }
  }

  function handleSend(text: string) {
    void sendChatMessage(text, false);
  }

  function handleRetry() {
    if (!failedMessage || isSending) {
      return;
    }
    void sendChatMessage(failedMessage, true);
  }

  function handleStopStreaming() {
    abortControllerRef.current?.abort();
  }

  const statusText =
    retryAttempt > 0
      ? `Reconnecting (retry ${retryAttempt}/${MAX_AUTO_RETRIES})...`
      : isTyping
        ? 'Aria is thinking...'
        : streamingMessageId
          ? 'Streaming live response...'
          : `${messages.length} ${messages.length === 1 ? 'message' : 'messages'} in session`;

  return (
    <main className="page container chat-page">
      <section className="chat-shell" aria-label="Chat with Aria">
        <header className="chat-header">
          <div className="chat-identity">
            <div className="aria-avatar" aria-hidden="true">
              A
              <span className="aria-status-dot" />
            </div>
            <div>
              <div className="chat-title-row">
                <h1 className="chat-title">Aria Assistant</h1>
                <span className="chat-mode-badge">
                  {useStreaming ? 'SSE Streaming' : 'Standard'}
                </span>
              </div>
              <p className="chat-subtitle">{statusText}</p>
            </div>
          </div>

          <div className="chat-header-controls">
            <label className="stream-toggle">
              <input
                type="checkbox"
                checked={useStreaming}
                onChange={(event) => setUseStreaming(event.target.checked)}
                disabled={isSending}
              />
              <span className="toggle-track" aria-hidden="true">
                <span className="toggle-thumb" />
              </span>
              <span>Stream reply</span>
            </label>

            <button
              type="button"
              className="icon-btn"
              onClick={() => void loadHistory()}
              disabled={isLoadingHistory || isSending}
              aria-label="Sync chat history"
              title="Sync chat history"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"
                />
              </svg>
            </button>
          </div>
        </header>

        {isLoadingHistory && messages.length === 0 ? (
          <div className="chat-body">
            <LoadingSkeleton variant="chat" label="Loading chat history..." />
          </div>
        ) : historyError && messages.length === 0 ? (
          <div className="chat-body">
            <div className="chat-error-pad">
              <ErrorState
                title="Could not load chat history"
                message={historyError}
                onRetry={() => void loadHistory()}
              />
            </div>
          </div>
        ) : (
          <ChatMessageList
            messages={messages}
            isTyping={isTyping}
            streamingMessageId={streamingMessageId}
            username={username}
            disabled={isSending}
            onSelectPrompt={handleSend}
          />
        )}

        {sendError && (
          <div className="chat-send-error">
            <ErrorState
              title="Message failed"
              message={sendError}
              onRetry={failedMessage ? handleRetry : undefined}
              retryLabel="Retry message"
              onDismiss={() => {
                setSendError(null);
                setFailedMessage(null);
              }}
            />
          </div>
        )}

        <footer className="chat-footer">
          <ChatInput
            disabled={isSending}
            onSend={handleSend}
            focusTrigger={focusTrigger}
            initialValue={initialPrompt}
            isStreaming={isSending && useStreaming}
            onStopStreaming={handleStopStreaming}
          />
        </footer>
      </section>
    </main>
  );
}
