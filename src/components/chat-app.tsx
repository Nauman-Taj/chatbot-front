"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { ChatMessage } from "@/components/chat-message";
import { ChatSidebar } from "@/components/chat-sidebar";
import { ScoobyLogo } from "@/components/scooby-logo";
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
  "Welcome to Scooby. This is a local mock conversation.";

const DEMO_ERROR =
  "The mock reply failed on purpose so the error state can be reviewed. Use Retry to run it again.";

/** Typing this as a message reproduces the failure state. */
const DEMO_ERROR_TRIGGER = "/error";

const SUGGESTIONS = [
  { label: "Draft a friendly welcome message.", value: "Draft a friendly welcome message." },
  { label: "Summarize what this app can do.", value: "Summarize what this app can do." },
  { label: "Show an error state.", value: DEMO_ERROR_TRIGGER },
  { label: "What will be connected later?", value: "What will be connected later?" },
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

  useEffect(() => {
    if (!mobileNavOpen) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  // Grow the composer with its content, up to the CSS max height.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    const maxHeight = 192;
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [draft]);

  const clearPending = () => {
    if (pendingTimeoutRef.current) {
      window.clearTimeout(pendingTimeoutRef.current);
      pendingTimeoutRef.current = null;
    }
  };

  /** Resolves a pending assistant message into a mock reply or mock failure. */
  const scheduleReply = (conversationId: string, pendingMessageId: string, fail = false) => {
    clearPending();
    setIsResponding(true);
    pendingConversationRef.current = conversationId;

    pendingTimeoutRef.current = window.setTimeout(() => {
      setConversations((prev) =>
        sortConversations(
          prev.map((conversation) => {
            if (conversation.id !== conversationId) return conversation;
            const messages = conversation.messages.map((message) =>
              message.id === pendingMessageId
                ? fail
                  ? {
                      ...message,
                      status: "error" as const,
                      content: DEMO_ERROR,
                      isDemo: true,
                    }
                  : {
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

  const focusComposer = useCallback(() => {
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const handleNewChat = useCallback(() => {
    const conversation = createConversation();
    setConversations((prev) => sortConversations([conversation, ...prev]));
    setActiveId(conversation.id);
    setError(null);
    setMobileNavOpen(false);
    focusComposer();
  }, [focusComposer]);

  // Shortcuts: ⌘/Ctrl+K starts a new chat, ⌘/Ctrl+B toggles the sidebar.
  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "k") {
        event.preventDefault();
        handleNewChat();
      } else if (key === "b") {
        event.preventDefault();
        setSidebarOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [handleNewChat]);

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

  const handleRenameConversation = (id: string, title: string) => {
    setConversations((prev) =>
      prev.map((conversation) =>
        conversation.id === id ? { ...conversation, title } : conversation,
      ),
    );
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

    scheduleReply(conversationId, pendingMessage.id, content === DEMO_ERROR_TRIGGER);
  };

  /**
   * Re-runs the mock reply for a conversation. With no target it replaces the
   * last assistant message; with a target it replaces that specific message
   * (used by the Retry action on failed replies).
   */
  const handleRegenerateReply = (targetMessageId?: string) => {
    if (!activeConversation || isResponding) return;

    const conversationId = activeConversation.id;
    const messages = activeConversation.messages;

    let targetIndex = -1;
    if (targetMessageId) {
      targetIndex = messages.findIndex((message) => message.id === targetMessageId);
    } else {
      for (let index = messages.length - 1; index >= 0; index -= 1) {
        if (messages[index].role === "assistant") {
          targetIndex = index;
          break;
        }
      }
    }

    if (targetIndex < 0) return;

    const before = messages.slice(0, targetIndex);
    const lastUserMessage = [...before].reverse().find((message) => message.role === "user");
    if (!lastUserMessage) return;

    const pendingMessage = createMessage("assistant", "", {
      status: "pending",
      isDemo: true,
    });

    setConversations((prev) =>
      sortConversations(
        prev.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: [...before, pendingMessage],
                updatedAt: new Date().toISOString(),
              }
            : conversation,
        ),
      ),
    );

    scheduleReply(
      conversationId,
      pendingMessage.id,
      lastUserMessage.content.trim() === DEMO_ERROR_TRIGGER,
    );
  };

  /** Moves the latest user message back into the composer so it can be resent. */
  const handleEditUserMessage = (messageId: string) => {
    if (!activeConversation || isResponding) return;

    const conversationId = activeConversation.id;
    const index = activeConversation.messages.findIndex((message) => message.id === messageId);
    if (index < 0) return;

    const target = activeConversation.messages[index];
    if (target.role !== "user") return;

    setConversations((prev) =>
      sortConversations(
        prev.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: conversation.messages.slice(0, index),
                updatedAt: new Date().toISOString(),
              }
            : conversation,
        ),
      ),
    );
    setDraft(target.content);
    setError(null);
    focusComposer();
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

  const lastAssistantMessageId = useMemo(() => {
    const messages = activeConversation?.messages ?? [];
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].role === "assistant") return messages[index].id;
    }
    return null;
  }, [activeConversation]);

  const lastUserMessageId = useMemo(() => {
    const messages = activeConversation?.messages ?? [];
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].role === "user") return messages[index].id;
    }
    return null;
  }, [activeConversation]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      {/* Mobile top bar */}
      <div className="z-20 shrink-0 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur md:hidden">
        <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
          <button
            type="button"
            onClick={() => setMobileNavOpen((open) => !open)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            aria-label={mobileNavOpen ? "Close conversations" : "Open conversations"}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-sidebar"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <div className="flex items-center justify-center gap-2">
              <ScoobyLogo size={24} />
              <p className="truncate text-sm font-semibold text-[var(--foreground)]">Scooby</p>
            </div>
            <p className="truncate text-xs text-[var(--muted)]">
              {activeConversation?.title ?? "Chat"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            aria-label="Start a new chat"
            aria-keyshortcuts="Control+K Meta+K"
          >
            <PlusIcon className="h-4 w-4" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* Mobile conversation drawer (overlay, does not shift the transcript) */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/40"
            aria-label="Close conversations"
            tabIndex={-1}
          />
          <div
            id="mobile-sidebar"
            role="dialog"
            aria-modal="true"
            aria-label="Conversations"
            className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-[var(--surface)] shadow-2xl"
          >
            <ChatSidebar
              conversations={conversations}
              activeId={activeConversation?.id ?? ""}
              isOpen={true}
              mobile={true}
              onToggle={() => setMobileNavOpen(false)}
              onSelect={handleSelectConversation}
              onNewChat={handleNewChat}
              onDelete={handleDeleteConversation}
              onRename={handleRenameConversation}
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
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
            onRename={handleRenameConversation}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="hidden border-b border-[var(--border)] bg-[var(--surface)]/85 px-6 py-4 backdrop-blur md:block">
            <div className="mx-auto flex w-full max-w-4xl items-start justify-between gap-4">
              <div className="min-w-0">
                <ScoobyLogo size={28} showWordmark />
                <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-[var(--foreground)]">
                  {activeConversation?.title ?? "Chat"}
                </h1>
              </div>
            </div>
          </header>

          <main className="flex min-h-0 flex-1 flex-col">
            <div
              ref={transcriptRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-6"
              aria-label="Message transcript"
              aria-live="polite"
            >
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 sm:gap-5">

                {showEmptyState ? (
                  <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center shadow-sm sm:rounded-3xl sm:px-6 sm:py-12">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)]">
                      <ScoobyLogo size={32} />
                    </div>
                    <p className="mt-5 text-lg font-semibold text-[var(--foreground)]">
                      Start a new conversation
                    </p>
                    <p className="mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">
                      Send a message to preview the chat layout. Replies in this phase are local
                      mock placeholders.
                    </p>
                    <div className="mt-6 grid w-full gap-2 text-left sm:grid-cols-2">
                      {SUGGESTIONS.map((suggestion) => (
                        <button
                          key={suggestion.value}
                          type="button"
                          onClick={() => {
                            setDraft(suggestion.value);
                            focusComposer();
                          }}
                          className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--muted)] transition-colors hover:border-[var(--accent)]/30 hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        >
                          {suggestion.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  activeConversation.messages.map((message) => (
                    <ChatMessage
                      key={message.id}
                      message={message}
                      onRetry={
                        message.status === "error"
                          ? () => handleRegenerateReply(message.id)
                          : undefined
                      }
                      onRegenerate={
                        !isResponding &&
                        message.role === "assistant" &&
                        message.status === "ready" &&
                        message.id === lastAssistantMessageId
                          ? () => handleRegenerateReply()
                          : undefined
                      }
                      onEdit={
                        !isResponding &&
                        message.role === "user" &&
                        message.id === lastUserMessageId
                          ? () => handleEditUserMessage(message.id)
                          : undefined
                      }
                    />
                  ))
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)]/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-6 sm:py-4">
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
                      rows={2}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={handleComposerKeyDown}
                      placeholder="Message Scooby"
                      className="max-h-48 min-h-[52px] w-full resize-none overflow-hidden rounded-2xl bg-transparent px-4 py-3 text-base leading-6 text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none"
                      aria-describedby="composer-help"
                    />
                    <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] px-3 py-2.5 sm:py-3">
                      <p
                        id="composer-help"
                        className="mr-auto hidden text-xs leading-5 text-[var(--muted)] sm:block"
                      >
                        <span className="font-medium text-[var(--foreground)]/80">Enter</span> to
                        send,{" "}
                        <span className="font-medium text-[var(--foreground)]/80">
                          Shift+Enter
                        </span>{" "}
                        for a new line.
                      </p>
                      {isResponding ? (
                        <button
                          type="button"
                          onClick={handleStop}
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        >
                          <StopIcon className="h-4 w-4" />
                          Stop
                        </button>
                      ) : null}
                      <button
                        type="submit"
                        disabled={!canSend}
                        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <SendIcon className="h-4 w-4" />
                        Send
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
