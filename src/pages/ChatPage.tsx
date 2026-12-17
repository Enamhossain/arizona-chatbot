import { useCallback, useEffect, useRef, useState } from 'react';
import { toApiClientError } from '../api/apiClient';
import { chatService } from '../api/chatService';
import { ChatInput } from '../components/ChatInput';
import { ChatMessageList } from '../components/ChatMessageList';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useAuth } from '../context/AuthContext';
import type { Message } from '../types/api';
import { authStorage } from '../utils/authStorage';

function createLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function ChatPage() {
  const { username } = useAuth();
  const [messages, setMessages] = useState<Message[]>(() =>
    username ? authStorage.getCachedMessages(username) : [],
  );
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [isSending, setIsSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const [useStreaming, setUseStreaming] = useState(true);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);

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
        const updated = [...prev, userMessage];
        persistMessages(updated);
        return updated;
      });
    }

    if (useStreaming) {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const streamingBotId = createLocalId();
      let hasStartedBotBubble = false;

      try {
        await chatService.streamMessage(text, {
          signal: controller.signal,
          onToken: (token) => {
            if (!hasStartedBotBubble) {
              hasStartedBotBubble = true;
              setIsTyping(false);
              const initialBotMsg: Message = {
                id: streamingBotId,
                role: 'bot',
                content: token,
                timestamp: new Date().toISOString(),
              };
              setMessages((prev) => {
                const updated = [...prev, initialBotMsg];
                persistMessages(updated);
                return updated;
              });
            } else {
              setMessages((prev) => {
                const updated = prev.map((msg) =>
                  msg.id === streamingBotId ? { ...msg, content: msg.content + token } : msg,
                );
                persistMessages(updated);
                return updated;
              });
            }
          },
          onDone: (serverId) => {
            setMessages((prev) => {
              const updated = prev.map((msg) =>
                msg.id === streamingBotId ? { ...msg, id: serverId } : msg,
              );
              persistMessages(updated);
              return updated;
            });
          },
        });
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        setSendError(toApiClientError(err).message);
        setFailedMessage(text);
      } finally {
        setIsTyping(false);
        setIsSending(false);
        setFocusTrigger((count) => count + 1);
      }
      return;
    }

    try {
      const response = await chatService.sendMessage(text);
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
    } catch (err) {
      setSendError(toApiClientError(err).message);
      setFailedMessage(text);
    } finally {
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

  return (
    <main className="page container chat-page">
      <section className="chat-shell" aria-label="Chat with Aria">
        <header className="chat-header">
          <div>
            <h1 className="chat-title">Chat with Aria</h1>
            <p className="chat-subtitle">
              Replies take 1–3s. Simulated 500s can be retried; your 5th message tests session
              expiry.
            </p>
          </div>

          <label className="stream-toggle">
            <input
              type="checkbox"
              checked={useStreaming}
              onChange={(event) => setUseStreaming(event.target.checked)}
              disabled={isSending}
            />
            <span>Stream reply</span>
          </label>
        </header>

        <div className="chat-body">
          {isLoadingHistory && messages.length === 0 ? (
            <LoadingSkeleton cards={2} label="Loading chat history..." />
          ) : historyError && messages.length === 0 ? (
            <div className="chat-error-pad">
              <ErrorState
                title="Could not load chat history"
                message={historyError}
                onRetry={() => void loadHistory()}
              />
            </div>
          ) : (
            <ChatMessageList messages={messages} isTyping={isTyping} />
          )}
        </div>

        {sendError && (
          <div className="chat-send-error">
            <ErrorState
              title="Message failed"
              message={sendError}
              onRetry={failedMessage ? handleRetry : undefined}
              retryLabel="Retry message"
            />
          </div>
        )}

        <footer className="chat-footer">
          <ChatInput disabled={isSending} onSend={handleSend} focusTrigger={focusTrigger} />
        </footer>
      </section>
    </main>
  );
}
