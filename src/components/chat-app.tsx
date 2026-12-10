"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { ChatMessage } from "@/components/chat-message";
import { ChatSidebar } from "@/components/chat-sidebar";
import {
  createConversation,
  createMessage,
  DEMO_CONVERSATIONS,
  deriveConversationTitle,
} from "@/lib/demo-data";
import type { Conversation } from "@/types/chat";

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </svg>
  );
}

function SendIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m3 3 3 9-3 9 19-9Z" />
      <path d="M6 12h16" />
    </svg>
  );
}

function StopIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

const DEMO_REPLY =
  "This is a local demo response (no model or backend is connected). Your message was received in the UI so you can review the chat flow, layout, and states.";

const SUGGESTIONS = [
  "Draft a friendly welcome message.",
  "Summarize what this demo can do.",
  "Show an empty/loading/error state.",
  "What will be connected later?",
] as const;

function sortConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export function ChatApp() {
  const [conversations, setConversations] = useState<Conversation[]>(
    sortConversations(DEMO_CONVERSATIONS),
  );
  const [activeId, setActiveId] = useState<string>(DEMO_CONVERSATIONS[0]?.id ?? "");
  const [draft, setDraft] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingTimeoutRef = useRef<number | null>(null);
  const pendingConversationRef = useRef<string | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? conversations[0],
    [activeId, conversations],
  );

  useEffect(() => {
    const node = transcriptRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [activeConversation?.id, activeConversation?.messages.length, isResponding]);

  useEffect(() => {
    return () => {
      if (pendingTimeoutRef.current) {
        window.clearTimeout(pendingTimeoutRef.current);
      }
    };
  }, []);

  const clearPending = () => {
    if (pendingTimeoutRef.current) {
      window.clearTimeout(pendingTimeoutRef.current);
      pendingTimeoutRef.current = null;
    }
  };

  const focusComposer = () => {
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleNewChat = () => {
    const conversation = createConversation();
    setConversations((prev) => sortConversations([conversation, ...prev]));
    setActiveId(conversation.id);
    setError(null);
    setMobileNavOpen(false);
    focusComposer();
  };

  const handleSelectConversation = (id: string) => {
    setActiveId(id);
    setError(null);
    setMobileNavOpen(false);
  };

  const handleDeleteConversation = (id: string) => {
    if (isResponding && pendingConversationRef.current === id) {
      clearPending();
      pendingConversationRef.current = null;
      setIsResponding(false);
    }

    setConversations((prev) => {
      const remaining = prev.filter((conversation) => conversation.id !== id);
      if (remaining.length === 0) {
        const replacement = createConversation();
        setActiveId(replacement.id);
        return [replacement];
      }

      const sorted = sortConversations(remaining);
      if (activeId === id) {
        setActiveId(sorted[0].id);
      }
      return sorted;
    });
    setError(null);
  };

  const handleStop = () => {
    const conversationId = pendingConversationRef.current;
    clearPending();
    if (!conversationId) {
      setIsResponding(false);
      return;
    }

    setConversations((prev) =>
      sortConversations(
        prev.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          const messages = conversation.messages.map((message) =>
            message.status === "pending"
              ? {
                  ...message,
                  status: "ready" as const,
                  content: "Local demo reply stopped before completion.",
                  isDemo: true,
                }
              : message,
          );
          return {
            ...conversation,
            messages,
            updatedAt: new Date().toISOString(),
          };
        }),
      ),
    );
    pendingConversationRef.current = null;
    setIsResponding(false);
  };

  const handleSend = () => {
    const content = draft.trim();
    if (!content || !activeConversation || isResponding) return;

    const conversationId = activeConversation.id;
    const userMessage = createMessage("user", content);
    const pendingMessage = createMessage("assistant", "", {
      status: "pending",
      isDemo: true,
    });
    const updatedAt = new Date().toISOString();

    setConversations((prev) =>
      sortConversations(
        prev.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          const isFirstUserMessage = !conversation.messages.some(
            (message) => message.role === "user",
          );
          return {
            ...conversation,
            title: isFirstUserMessage ? deriveConversationTitle(content) : conversation.title,
            updatedAt,
            messages: [...conversation.messages, userMessage, pendingMessage],
          };
        }),
      ),
    );
    setDraft("");
    setError(null);
    setIsResponding(true);
    pendingConversationRef.current = conversationId;

    clearPending();
    pendingTimeoutRef.current = window.setTimeout(() => {
      setConversations((prev) =>
        sortConversations(
          prev.map((conversation) => {
            if (conversation.id !== conversationId) return conversation;
            const messages = conversation.messages.map((message) =>
              message.id === pendingMessage.id
                ? {
                    ...message,
                    status: "ready" as const,
                    content: DEMO_REPLY,
                    isDemo: true,
                  }
                : message,
            );
            return {
              ...conversation,
              messages,
              updatedAt: new Date().toISOString(),
            };
          }),
        ),
      );
      pendingConversationRef.current = null;
      pendingTimeoutRef.current = null;
      setIsResponding(false);
    }, 900);
  };

  const handleComposerSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSend();
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const showEmptyState = !activeConversation || activeConversation.messages.length === 0;
  const canSend = draft.trim().length > 0 && !isResponding && !!activeConversation;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur md:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            aria-label={mobileNavOpen ? "Close conversations" : "Open conversations"}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-sidebar"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">Scooby</p>
            <p className="truncate text-xs text-[var(--muted)]">
              {activeConversation?.title ?? "Chat"} · Demo
            </p>
          </div>
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-3 text-sm font-medium text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            aria-label="Start a new chat"
          >
            <PlusIcon className="h-4 w-4" />
            <span>New</span>
          </button>
        </div>

        {mobileNavOpen ? (
          <div id="mobile-sidebar" className="border-t border-[var(--border)]">
            <ChatSidebar
              conversations={conversations}
              activeId={activeConversation?.id ?? ""}
              isOpen={true}
              mobile={true}
              onToggle={() => setMobileNavOpen(false)}
              onSelect={handleSelectConversation}
              onNewChat={handleNewChat}
              onDelete={handleDeleteConversation}
            />
          </div>
        ) : null}
      </div>

      <div className="flex min-h-screen md:min-h-screen">
        {/* Desktop sidebar */}
        <div className="hidden md:flex">
          <ChatSidebar
            conversations={conversations}
            activeId={activeConversation?.id ?? ""}
            isOpen={sidebarOpen}
            onToggle={() => setSidebarOpen((open) => !open)}
            onSelect={handleSelectConversation}
            onNewChat={handleNewChat}
            onDelete={handleDeleteConversation}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="hidden border-b border-[var(--border)] bg-[var(--surface)]/85 px-6 py-4 backdrop-blur md:block">
            <div className="mx-auto flex w-full max-w-4xl items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                  Scooby
                </p>
                <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                  {activeConversation?.title ?? "Chat"}
                </h1>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Frontend review demo. Messages are stored locally in this browser session.
                </p>
              </div>
              <div className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                No backend connected
              </div>
            </div>
          </header>

          <main className="flex min-h-0 flex-1 flex-col">
            <div
              ref={transcriptRef}
              className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6"
              aria-label="Message transcript"
              aria-live="polite"
            >
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                      Local demo
                    </span>
                    <p className="text-sm text-[var(--muted)]">
                      No model is connected. Replies are simulated in the browser for UI review.
                    </p>
                  </div>
                </div>

                {showEmptyState ? (
                  <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center shadow-sm">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <SendIcon className="h-6 w-6" />
                    </div>
                    <p className="mt-5 text-lg font-semibold text-[var(--foreground)]">
                      Start a new conversation
                    </p>
                    <p className="mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">
                      Send a message to preview the chat layout. Replies in this phase are local
                      demo placeholders, not responses from an AI model.
                    </p>
                    <div className="mt-6 grid w-full gap-2 text-left sm:grid-cols-2">
                      {SUGGESTIONS.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => {
                            setDraft(suggestion);
                            focusComposer();
                          }}
                          className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--muted)] transition-colors hover:border-[var(--accent)]/30 hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  activeConversation.messages.map((message) => (
                    <ChatMessage key={message.id} message={message} />
                  ))
                )}
              </div>
            </div>

            <div className="border-t border-[var(--border)] bg-[var(--surface)]/95 px-4 py-4 backdrop-blur sm:px-6">
              <div className="mx-auto w-full max-w-4xl">
                {error ? (
                  <div
                    className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
                    role="alert"
                  >
                    <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{error}</p>
                  </div>
                ) : null}

                <form onSubmit={handleComposerSubmit} className="space-y-3">
                  <label htmlFor="message-input" className="sr-only">
                    Message
                  </label>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] shadow-sm transition-shadow focus-within:border-[var(--accent)]/50 focus-within:ring-2 focus-within:ring-[var(--ring)]">
                    <textarea
                      id="message-input"
                      ref={textareaRef}
                      name="message"
                      rows={3}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={handleComposerKeyDown}
                      placeholder="Message Scooby..."
                      className="max-h-48 min-h-[96px] w-full resize-y rounded-2xl bg-transparent px-4 py-3 text-[15px] leading-6 text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none"
                      aria-describedby="composer-help"
                    />
                    <div className="flex flex-col gap-3 border-t border-[var(--border)] px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <p id="composer-help" className="text-xs leading-5 text-[var(--muted)]">
                        <span className="font-medium text-[var(--foreground)]/80">Enter</span> to
                        send, <span className="font-medium text-[var(--foreground)]/80">Shift+Enter</span>{" "}
                        for a new line. Responses are simulated locally.
                      </p>
                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        {isResponding ? (
                          <button
                            type="button"
                            onClick={handleStop}
                            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                          >
                            <StopIcon className="h-4 w-4" />
                            Stop
                          </button>
                        ) : null}
                        <button
                          type="submit"
                          disabled={!canSend}
                          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <SendIcon className="h-4 w-4" />
                          Send
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
                <p className="mt-2 text-center text-[11px] text-[var(--muted)]">
                  Demo UI only. Do not enter secrets or sensitive personal data.
                </p>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
