"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { AuthPanel } from "@/components/auth-panel";
import { ChatMessage } from "@/components/chat-message";
import { ChatSidebar } from "@/components/chat-sidebar";
import { ScoobyLogo } from "@/components/scooby-logo";
import {
  ApiRequestError,
  createConversation as apiCreateConversation,
  deleteConversation as apiDeleteConversation,
  getConversation,
  getCurrentUser,
  listConversations,
  logout as apiLogout,
  regenerateMessageStream,
  renameConversation as apiRenameConversation,
  resendMessageStream,
  sendMessageStream,
  stopConversation,
} from "@/lib/api";
import { CHAT_MODE } from "@/lib/chat-config";
import { useAppViewport } from "@/lib/use-app-viewport";
import {
  createConversation as createDemoConversation,
  createMessage as createDemoMessage,
  DEMO_CONVERSATIONS,
  deriveConversationTitle,
} from "@/lib/demo-data";
import type { ChatMessage as ChatMessageType, Conversation, User } from "@/types/chat";

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </svg>
  );
}

function SendIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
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
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

const DEMO_REPLY = "Welcome to Scooby. This is a local mock conversation.";
const DEMO_ERROR =
  "The mock reply failed on purpose so the error state can be reviewed. Use Retry to run it again.";
const DEMO_ERROR_TRIGGER = "/error";

const SUGGESTIONS = [
  { label: "Draft a friendly welcome message.", value: "Draft a friendly welcome message." },
  { label: "Summarize what this app can do.", value: "Summarize what this app can do." },
  { label: "Show an error state.", value: DEMO_ERROR_TRIGGER },
  { label: "What are the signs of dehydration?", value: "What are the signs of dehydration?" },
] as const;

function sortConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

function upsertConversation(conversations: Conversation[], conversation: Conversation): Conversation[] {
  const existing = conversations.find((item) => item.id === conversation.id);
  if (!existing) return sortConversations([conversation, ...conversations]);
  return sortConversations(
    conversations.map((item) => {
      if (item.id !== conversation.id) return item;
      const keepLocalTitle =
        conversation.title.toLowerCase() === "new chat" && existing.title.toLowerCase() !== "new chat";
      return {
        ...existing,
        ...conversation,
        title: keepLocalTitle ? existing.title : conversation.title,
        messages: conversation.messages ?? existing.messages,
      };
    }),
  );
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function toErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function lastIndexOfRole(messages: ChatMessageType[], role: ChatMessageType["role"]): number {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === role) return index;
  }
  return -1;
}

function makeLocalId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function ChatApp() {
  const isLive = CHAT_MODE === "live";

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(isLive);
  const [conversations, setConversations] = useState<Conversation[]>(
    isLive ? [] : sortConversations(DEMO_CONVERSATIONS),
  );
  const [activeId, setActiveId] = useState<string>(isLive ? "" : DEMO_CONVERSATIONS[0]?.id ?? "");
  const [draft, setDraft] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [loadingConversationId, setLoadingConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pendingTimeoutRef = useRef<number | null>(null);
  const pendingConversationRef = useRef<string | null>(null);
  const activeRequestRef = useRef<AbortController | null>(null);
  const reconcileTimeoutRef = useRef<number | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const touchSendAtRef = useRef(0);
  const editTargetRef = useRef<{ conversationId: string; messageId: string; index: number } | null>(null);

  useAppViewport(!isLive || !!user);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? conversations[0],
    [activeId, conversations],
  );

  const clearPendingTimeout = () => {
    if (pendingTimeoutRef.current) {
      window.clearTimeout(pendingTimeoutRef.current);
      pendingTimeoutRef.current = null;
    }
  };

  const clearReconcileTimeout = () => {
    if (reconcileTimeoutRef.current) {
      window.clearTimeout(reconcileTimeoutRef.current);
      reconcileTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPendingTimeout();
      clearReconcileTimeout();
      activeRequestRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const node = transcriptRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [activeConversation?.id, activeConversation?.messages?.length]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const maxHeight = 192;
    const contentHeight = textarea.scrollHeight;
    textarea.style.height = `${Math.min(contentHeight, maxHeight)}px`;
    textarea.style.overflowY = contentHeight > maxHeight ? "auto" : "hidden";
  }, [draft]);

  const focusComposer = useCallback(() => {
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const syncConversation = useCallback(async (id: string) => {
    const conversation = await getConversation(id);
    setConversations((prev) => upsertConversation(prev, conversation));
  }, []);

  const reconcileStoppedConversation = useCallback((id: string) => {
    let attempts = 0;

    const poll = () => {
      if (activeRequestRef.current) return;
      void (async () => {
        let retry = false;
        try {
          const conversation = await getConversation(id);
          const messages = conversation.messages ?? [];
          const hasPendingAssistant = messages.some(
            (message) => message.role === "assistant" && message.status === "pending",
          );
          const hasFinalAssistant = messages.some(
            (message) => message.role === "assistant" && message.status !== "pending",
          );
          if (hasFinalAssistant && !hasPendingAssistant) {
            setConversations((prev) => upsertConversation(prev, conversation));
            return;
          }
          retry = attempts < 30;
        } catch {
          retry = attempts < 3;
        }

        attempts += 1;
        if (!retry || activeRequestRef.current) return;
        reconcileTimeoutRef.current = window.setTimeout(() => {
          reconcileTimeoutRef.current = null;
          poll();
        }, 1000);
      })();
    };

    reconcileTimeoutRef.current = window.setTimeout(() => {
      reconcileTimeoutRef.current = null;
      poll();
    }, 1000);
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    setLoadingConversationId(id);
    try {
      await syncConversation(id);
      setActiveId(id);
      setError(null);
    } catch (err) {
      setError(toErrorMessage(err));
    } finally {
      setLoadingConversationId((current) => (current === id ? null : current));
    }
  }, [syncConversation]);

  const refreshConversations = useCallback(async (preferredId?: string) => {
    const page = await listConversations({ limit: 50 });
    const items = sortConversations(page.conversations);
    setConversations((prev) => {
      const byId = new Map(prev.map((conversation) => [conversation.id, conversation]));
      return items.map((item) => {
        const existing = byId.get(item.id);
        const keepLocalTitle = existing && item.title.toLowerCase() === "new chat" && existing.title.toLowerCase() !== "new chat";
        return existing ? { ...item, title: keepLocalTitle ? existing.title : item.title, messages: existing.messages } : item;
      });
    });

    const nextId =
      preferredId && items.some((conversation) => conversation.id === preferredId)
        ? preferredId
        : items[0]?.id ?? "";

    setActiveId(nextId);
    if (nextId) {
      await loadConversation(nextId);
    } else {
      setError(null);
    }
  }, [loadConversation]);

  useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    (async () => {
      try {
        const currentUser = await getCurrentUser();
        if (cancelled) return;
        setUser(currentUser);
        if (currentUser) {
          await refreshConversations();
        }
      } catch (err) {
        if (!cancelled) setError(toErrorMessage(err));
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLive, refreshConversations]);

  const scheduleDemoReply = (conversationId: string, pendingMessageId: string, fail = false) => {
    clearPendingTimeout();
    setIsResponding(true);
    pendingConversationRef.current = conversationId;

    pendingTimeoutRef.current = window.setTimeout(() => {
      setConversations((prev) =>
        sortConversations(
          prev.map((conversation) => {
            if (conversation.id !== conversationId) return conversation;
            return {
              ...conversation,
              updatedAt: new Date().toISOString(),
              messages: conversation.messages.map((message) =>
                message.id === pendingMessageId
                  ? fail
                    ? { ...message, status: "error" as const, content: DEMO_ERROR, isDemo: true }
                    : { ...message, status: "ready" as const, content: DEMO_REPLY, isDemo: true }
                  : message,
              ),
            };
          }),
        ),
      );
      pendingConversationRef.current = null;
      pendingTimeoutRef.current = null;
      setIsResponding(false);
    }, 900);
  };

  const handleNewChat = useCallback(async () => {
    editTargetRef.current = null;
    if (isLive) {
      try {
        const conversation = await apiCreateConversation({ title: "New chat" });
        setConversations((prev) => upsertConversation(prev, conversation));
        setActiveId(conversation.id);
        setError(null);
        setMobileNavOpen(false);
        focusComposer();
      } catch (err) {
        setError(toErrorMessage(err));
      }
      return;
    }

    const conversation = createDemoConversation();
    setConversations((prev) => sortConversations([conversation, ...prev]));
    setActiveId(conversation.id);
    setError(null);
    setMobileNavOpen(false);
    focusComposer();
  }, [focusComposer, isLive]);

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "k") {
        event.preventDefault();
        void handleNewChat();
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
    editTargetRef.current = null;
    if (isLive) {
      const conversation = conversations.find((item) => item.id === id);
      if (!conversation || !conversation.messages) {
        void loadConversation(id);
      }
    }
  };

  const handleDeleteConversation = async (id: string) => {
    if (isResponding && pendingConversationRef.current === id) {
      if (isLive) {
        activeRequestRef.current?.abort();
      } else {
        clearPendingTimeout();
        pendingConversationRef.current = null;
        setIsResponding(false);
      }
    }

    if (isLive) {
      try {
        await apiDeleteConversation(id);
        const remaining = conversations.filter((conversation) => conversation.id !== id);
        setConversations(sortConversations(remaining));
        if (activeId === id) {
          const next = sortConversations(remaining)[0];
          if (next) {
            setActiveId(next.id);
            if (!next.messages) await loadConversation(next.id);
          } else {
            setActiveId("");
          }
        }
        setError(null);
      } catch (err) {
        setError(toErrorMessage(err));
      }
      return;
    }

    setConversations((prev) => {
      const remaining = prev.filter((conversation) => conversation.id !== id);
      if (remaining.length === 0) {
        setActiveId("");
        return [];
      }
      const sorted = sortConversations(remaining);
      if (activeId === id) setActiveId(sorted[0].id);
      return sorted;
    });
    setError(null);
  };

  const handleRenameConversation = async (id: string, title: string) => {
    if (isLive) {
      try {
        const updated = await apiRenameConversation(id, { title });
        setConversations((prev) =>
          upsertConversation(prev, { ...updated, messages: prev.find((c) => c.id === id)?.messages ?? [] }),
        );
      } catch (err) {
        setError(toErrorMessage(err));
      }
      return;
    }
    setConversations((prev) =>
      prev.map((conversation) => (conversation.id === id ? { ...conversation, title } : conversation)),
    );
  };

  const startLiveStream = async (options: {
    conversationId: string;
    userMessage: ChatMessageType;
    pendingMessage: ChatMessageType;
    mode: "send" | "regenerate" | "resend";
    content: string;
    targetMessageId?: string;
    replaceFromIndex?: number;
  }) => {
    const { conversationId, userMessage, pendingMessage, mode, content, targetMessageId, replaceFromIndex } = options;
    clearReconcileTimeout();
    const controller = new AbortController();
    activeRequestRef.current = controller;
    pendingConversationRef.current = conversationId;
    setIsResponding(true);
    setError(null);

    setConversations((prev) =>
      sortConversations(
        prev.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          const baseMessages = conversation.messages ?? [];
          let nextMessages: ChatMessageType[];
          if (mode === "send") {
            nextMessages = [...baseMessages, userMessage, pendingMessage];
          } else if (mode === "resend") {
            const index = typeof replaceFromIndex === "number" ? replaceFromIndex : baseMessages.length;
            nextMessages = [...baseMessages.slice(0, index), userMessage, pendingMessage];
          } else {
            const index = typeof replaceFromIndex === "number" ? replaceFromIndex : baseMessages.length;
            nextMessages = [...baseMessages.slice(0, index), pendingMessage];
          }

          const shouldRetitle =
            mode !== "regenerate" &&
            !baseMessages.some((message) => message.role === "user") &&
            conversation.title.toLowerCase() === "new chat";

          return {
            ...conversation,
            title: shouldRetitle ? deriveConversationTitle(content) : conversation.title,
            updatedAt: new Date().toISOString(),
            messages: nextMessages,
          };
        }),
      ),
    );

    let streamMessageId = pendingMessage.id;
    let resolvedStatus: ChatMessageType["status"] | null = null;
    let streamError: ApiRequestError | null = null;
    let queuedDelta = "";
    let deltaTimer: number | null = null;

    const flushDelta = (all = false) => {
      if (!queuedDelta) return;
      let count = queuedDelta.length;
      if (!all && count > 24) {
        const space = queuedDelta.lastIndexOf(" ", 24);
        const lineBreak = queuedDelta.lastIndexOf("\n", 24);
        const boundary = Math.max(space, lineBreak);
        count = boundary >= 8 ? boundary + 1 : 24;
      }
      const chunk = queuedDelta.slice(0, count);
      queuedDelta = queuedDelta.slice(count);
      setConversations((prev) =>
        prev.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          return {
            ...conversation,
            messages: (conversation.messages ?? []).map((message) =>
              message.id === streamMessageId
                ? { ...message, content: message.content + chunk, status: "pending" }
                : message,
            ),
          };
        }),
      );
    };

    const handlers = {
      onStart: (event: { messageId: string }) => {
        streamMessageId = event.messageId;
        setConversations((prev) =>
          prev.map((conversation) => {
            if (conversation.id !== conversationId) return conversation;
            return {
              ...conversation,
              messages: (conversation.messages ?? []).map((message) =>
                message.id === pendingMessage.id ? { ...message, id: event.messageId } : message,
              ),
            };
          }),
        );
      },
      onDelta: (event: { delta: string }) => {
        queuedDelta += event.delta;
        if (deltaTimer === null) {
          deltaTimer = window.setInterval(() => flushDelta(), 100);
        }
      },
      onDone: (event: { status: "ready" | "stopped" }) => {
        if (deltaTimer !== null) window.clearInterval(deltaTimer);
        deltaTimer = null;
        flushDelta(true);
        resolvedStatus = event.status;
        setConversations((prev) =>
          sortConversations(
            prev.map((conversation) => {
              if (conversation.id !== conversationId) return conversation;
              return {
                ...conversation,
                updatedAt: new Date().toISOString(),
                messages: (conversation.messages ?? []).map((message) =>
                  message.id === streamMessageId ? { ...message, status: event.status } : message,
                ),
              };
            }),
          ),
        );
      },
      onError: (event: { error: { code: string; message: string } }) => {
        if (deltaTimer !== null) window.clearInterval(deltaTimer);
        deltaTimer = null;
        flushDelta(true);
        resolvedStatus = "error";
        streamError = new ApiRequestError(502, event.error.code, event.error.message);
        setConversations((prev) =>
          sortConversations(
            prev.map((conversation) => {
              if (conversation.id !== conversationId) return conversation;
              return {
                ...conversation,
                updatedAt: new Date().toISOString(),
                messages: (conversation.messages ?? []).map((message) =>
                  message.id === streamMessageId
                    ? {
                        ...message,
                        status: "error",
                        errorCode: event.error.code,
                        content:
                          message.content ||
                          event.error.message ||
                          "The model could not complete this reply.",
                      }
                    : message,
                ),
              };
            }),
          ),
        );
        setError(event.error.message);
      },
    };

    try {
      if (mode === "send") {
        await sendMessageStream(conversationId, { content }, handlers, controller.signal);
      } else if (mode === "regenerate") {
        await regenerateMessageStream(targetMessageId as string, handlers, controller.signal);
      } else {
        await resendMessageStream(
          conversationId,
          targetMessageId as string,
          { content },
          handlers,
          controller.signal,
        );
      }

      if (!resolvedStatus && !controller.signal.aborted) {
        await loadConversation(conversationId);
      }
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        if (!resolvedStatus) {
          setConversations((prev) =>
            sortConversations(
              prev.map((conversation) => {
                if (conversation.id !== conversationId) return conversation;
                return {
                  ...conversation,
                  updatedAt: new Date().toISOString(),
                  messages: (conversation.messages ?? []).map((message) =>
                    message.id === streamMessageId && message.status === "pending"
                      ? { ...message, status: "stopped" }
                      : message,
                  ),
                };
              }),
            ),
          );
        }
      } else {
        const message = toErrorMessage(err);
        setError(message);
        setConversations((prev) =>
          sortConversations(
            prev.map((conversation) => {
              if (conversation.id !== conversationId) return conversation;
              return {
                ...conversation,
                updatedAt: new Date().toISOString(),
                messages: (conversation.messages ?? []).map((item) =>
                  item.id === streamMessageId
                    ? {
                        ...item,
                        status: "error",
                        errorCode: err instanceof ApiRequestError ? err.code : item.errorCode ?? "internal_error",
                        content: item.content || message,
                      }
                    : item,
                ),
              };
            }),
          ),
        );
      }
    } finally {
      if (deltaTimer !== null) window.clearInterval(deltaTimer);
      deltaTimer = null;
      flushDelta(true);
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
      }
      pendingConversationRef.current = null;
      setIsResponding(false);
      if (controller.signal.aborted) {
        // The server persists the partial reply after disconnect. Poll until it
        // is no longer pending so a stale read cannot hide the stopped reply.
        reconcileStoppedConversation(conversationId);
      } else {
        void (async () => {
          try {
            await syncConversation(conversationId);
            const page = await listConversations({ limit: 50 });
            setConversations((prev) => {
              const byId = new Map(prev.map((conversation) => [conversation.id, conversation]));
              return sortConversations(
                page.conversations.map((item) => {
                  const existing = byId.get(item.id);
                  return existing ? { ...item, messages: existing.messages } : item;
                }),
              );
            });
          } catch {
            // Non-fatal: local state already reflects the stream outcome.
          }
        })();
      }
      if (streamError) {
        // Error already shown inline.
      }
    }
  };

  const handleSend = async () => {
    const content = draft.trim();
    if (!content || isResponding) return;
    if (!activeConversation && !isLive) return;

    if (isLive) {
      let conversationId = activeConversation?.id;
      if (!conversationId) {
        try {
          const created = await apiCreateConversation({ title: deriveConversationTitle(content) });
          conversationId = created.id;
          setConversations((prev) => upsertConversation(prev, created));
          setActiveId(created.id);
        } catch (err) {
          setError(toErrorMessage(err));
          return;
        }
      }

      const now = new Date().toISOString();
      const userMessage: ChatMessageType = {
        id: makeLocalId("local-user"),
        role: "user",
        content,
        createdAt: now,
        status: "ready",
      };
      const pendingMessage: ChatMessageType = {
        id: makeLocalId("local-assistant"),
        role: "assistant",
        content: "",
        createdAt: now,
        status: "pending",
      };
      setDraft("");
      await startLiveStream({
        conversationId,
        userMessage,
        pendingMessage,
        mode: "send",
        content,
      });
      return;
    }

    const conversationId = activeConversation.id;
    const userMessage = createDemoMessage("user", content);
    const pendingMessage = createDemoMessage("assistant", "", { status: "pending", isDemo: true });
    const updatedAt = new Date().toISOString();

    setConversations((prev) =>
      sortConversations(
        prev.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          const isFirstUserMessage = !conversation.messages.some((message) => message.role === "user");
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
    scheduleDemoReply(conversationId, pendingMessage.id, content === DEMO_ERROR_TRIGGER);
  };

  const handleRegenerateReply = async (targetMessageId?: string) => {
    if (!activeConversation || isResponding) return;
    const conversationId = activeConversation.id;
    const messages = activeConversation.messages ?? [];

    let targetIndex = -1;
    if (targetMessageId) {
      targetIndex = messages.findIndex((message) => message.id === targetMessageId);
    } else {
      targetIndex = lastIndexOfRole(messages, "assistant");
    }
    if (targetIndex < 0) return;

    const before = messages.slice(0, targetIndex);
    const lastUserMessage = [...before].reverse().find((message) => message.role === "user");
    if (!lastUserMessage) return;

    if (isLive) {
      const pendingMessage: ChatMessageType = {
        id: makeLocalId("local-assistant"),
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
        status: "pending",
      };
      await startLiveStream({
        conversationId,
        userMessage: lastUserMessage,
        pendingMessage,
        mode: "regenerate",
        content: lastUserMessage.content,
        targetMessageId: messages[targetIndex].id,
        replaceFromIndex: targetIndex,
      });
      return;
    }

    const pendingMessage = createDemoMessage("assistant", "", { status: "pending", isDemo: true });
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
    scheduleDemoReply(conversationId, pendingMessage.id, lastUserMessage.content.trim() === DEMO_ERROR_TRIGGER);
  };

  const handleEditUserMessage = async (messageId: string) => {
    if (!activeConversation || isResponding) return;
    const messages = activeConversation.messages ?? [];
    const index = messages.findIndex((message) => message.id === messageId);
    if (index < 0) return;
    const target = messages[index];
    if (target.role !== "user") return;

    setDraft(target.content);
    setError(null);
    focusComposer();
    editTargetRef.current = { conversationId: activeConversation.id, messageId, index };
  };

  const handleSendOrResend = async () => {
    const content = draft.trim();
    if (!content || isResponding) return;
    if (!activeConversation && !isLive) return;

    const editTarget = editTargetRef.current;
    if (isLive && editTarget && activeConversation && editTarget.conversationId === activeConversation.id) {
      const messages = activeConversation.messages ?? [];
      const targetStillExists = messages[editTarget.index]?.id === editTarget.messageId;
      if (targetStillExists) {
        const now = new Date().toISOString();
        const userMessage: ChatMessageType = {
          id: editTarget.messageId,
          role: "user",
          content,
          createdAt: messages[editTarget.index]?.createdAt ?? now,
          status: "ready",
        };
        const pendingMessage: ChatMessageType = {
          id: makeLocalId("local-assistant"),
          role: "assistant",
          content: "",
          createdAt: now,
          status: "pending",
        };
        setDraft("");
        editTargetRef.current = null;
        await startLiveStream({
          conversationId: activeConversation.id,
          userMessage,
          pendingMessage,
          mode: "resend",
          content,
          targetMessageId: editTarget.messageId,
          replaceFromIndex: editTarget.index,
        });
        return;
      }
      editTargetRef.current = null;
    }

    if (!isLive && editTarget && editTarget.conversationId === activeConversation.id) {
      const messages = activeConversation.messages ?? [];
      if (messages[editTarget.index]?.id === editTarget.messageId) {
        const conversationId = activeConversation.id;
        const now = new Date().toISOString();
        const userMessage = createDemoMessage("user", content);
        const pendingMessage = createDemoMessage("assistant", "", { status: "pending", isDemo: true });
        setConversations((prev) =>
          sortConversations(
            prev.map((conversation) =>
              conversation.id === conversationId
                ? {
                    ...conversation,
                    title:
                      !messages.slice(0, editTarget.index).some((message) => message.role === "user") &&
                      conversation.title.toLowerCase() === "new chat"
                        ? deriveConversationTitle(content)
                        : conversation.title,
                    updatedAt: now,
                    messages: [...messages.slice(0, editTarget.index), userMessage, pendingMessage],
                  }
                : conversation,
            ),
          ),
        );
        setDraft("");
        editTargetRef.current = null;
        scheduleDemoReply(conversationId, pendingMessage.id, content === DEMO_ERROR_TRIGGER);
        return;
      }
      editTargetRef.current = null;
    }

    await handleSend();
  };

  const handleComposerSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSendOrResend();
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSendOrResend();
    }
  };

  const handleStop = () => {
    if (isLive) {
      const conversationId = pendingConversationRef.current;
      if (conversationId) {
        void stopConversation(conversationId).catch(() => {
          // Aborting the stream still stops generation on direct connections.
        });
      }
      activeRequestRef.current?.abort();
      return;
    }
    const conversationId = pendingConversationRef.current;
    clearPendingTimeout();
    if (!conversationId) {
      setIsResponding(false);
      return;
    }
    setConversations((prev) =>
      sortConversations(
        prev.map((conversation) => {
          if (conversation.id !== conversationId) return conversation;
          return {
            ...conversation,
            updatedAt: new Date().toISOString(),
            messages: conversation.messages.map((message) =>
              message.status === "pending"
                ? { ...message, status: "stopped" as const, content: "Local demo reply stopped before completion.", isDemo: true }
                : message,
            ),
          };
        }),
      ),
    );
    pendingConversationRef.current = null;
    setIsResponding(false);
  };

  const handleLogout = async () => {
    try {
      await apiLogout();
    } catch {
      // Clear local state even if the server session is already gone.
    } finally {
      activeRequestRef.current?.abort();
      setUser(null);
      setConversations([]);
      setActiveId("");
      setDraft("");
      setError(null);
    }
  };

  if (isLive && authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--background)] text-[var(--muted)]">
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 shadow-sm">
          <ScoobyLogo size={28} />
          <p className="text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (isLive && !user) {
    return <AuthPanel onAuthenticated={(nextUser) => { setUser(nextUser); void refreshConversations(); }} />;
  }

  const messages = activeConversation?.messages ?? [];
  const showEmptyState = !activeConversation || messages.length === 0;
  const canSend = draft.trim().length > 0 && !isResponding && (isLive || !!activeConversation);
  const lastAssistantMessageId = (() => {
    const index = lastIndexOfRole(messages, "assistant");
    return index >= 0 ? messages[index].id : null;
  })();
  const lastUserMessageId = (() => {
    const index = lastIndexOfRole(messages, "user");
    return index >= 0 ? messages[index].id : null;
  })();
  const isLoadingActive = isLive && !!activeConversation && loadingConversationId === activeConversation.id;

  return (
    <div
      className="fixed inset-x-0 top-0 flex flex-col overflow-hidden bg-[var(--background)] text-[var(--foreground)]"
      style={{ height: "var(--app-viewport-height, 100dvh)" }}
    >
      <div className="z-20 shrink-0 border-b border-[var(--border)]/60 bg-[var(--background)]/85 backdrop-blur md:hidden">
        <div className="flex items-center gap-1 px-2 py-2 sm:px-3">
          <button type="button" onClick={() => setMobileNavOpen((open) => !open)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" aria-label={mobileNavOpen ? "Close conversations" : "Open conversations"} aria-expanded={mobileNavOpen} aria-controls="mobile-sidebar">
            <MenuIcon className="h-5 w-5" />
          </button>
          <p className="min-w-0 flex-1 truncate px-1 text-center text-sm font-medium text-[var(--foreground)]">
            {activeConversation?.title ?? "Scooby"}
          </p>
          <button type="button" onClick={() => void handleNewChat()} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" aria-label="Start a new chat" title="New chat">
            <PlusIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" onClick={() => setMobileNavOpen(false)} className="absolute inset-0 h-full w-full cursor-default bg-black/40" aria-label="Close conversations" tabIndex={-1} />
          <div id="mobile-sidebar" role="dialog" aria-modal="true" aria-label="Conversations" className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-[var(--surface)] shadow-2xl">
            <ChatSidebar conversations={conversations} activeId={activeConversation?.id ?? ""} isOpen={true} mobile={true} onToggle={() => setMobileNavOpen(false)} onSelect={handleSelectConversation} onNewChat={() => void handleNewChat()} onDelete={(id) => void handleDeleteConversation(id)} onRename={(id, title) => void handleRenameConversation(id, title)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
        <div className="hidden md:flex">
          <ChatSidebar conversations={conversations} activeId={activeConversation?.id ?? ""} isOpen={sidebarOpen} onToggle={() => setSidebarOpen((open) => !open)} onSelect={handleSelectConversation} onNewChat={() => void handleNewChat()} onDelete={(id) => void handleDeleteConversation(id)} onRename={(id, title) => void handleRenameConversation(id, title)} />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="hidden shrink-0 border-b border-[var(--border)]/60 bg-[var(--background)]/85 px-6 py-3 backdrop-blur md:block">
            <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
              <h1 className="min-w-0 truncate text-sm font-medium text-[var(--muted)]">
                {activeConversation?.title ?? "Scooby"}
              </h1>
              {isLive && user ? (
                <div className="flex shrink-0 items-center gap-3">
                  <span className="max-w-[12rem] truncate text-xs text-[var(--muted)]">
                    {user.name || user.email}
                  </span>
                  <button type="button" onClick={() => void handleLogout()} className="rounded-lg px-2 py-1 text-xs font-medium text-[#dc2626] hover:bg-[#ff0000]/70 hover:text-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </header>

          <main className="flex min-h-0 flex-1 flex-col">
            <div ref={transcriptRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-10 sm:py-8 lg:px-14" aria-label="Message transcript" aria-live="polite">
              <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 sm:gap-7">
                {isLive && isLoadingActive ? (
                  <p className="text-sm text-[var(--muted)]">Loading conversation…</p>
                ) : null}

                {showEmptyState ? (
                  <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-2 py-10 text-center sm:py-16">
                    <p className="text-2xl font-medium tracking-tight text-[var(--foreground)] sm:text-3xl">
                      What can I help with?
                    </p>
                    <p className="mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">
                      {isLive
                        ? "Ask Scooby anything to start a conversation."
                        : "This is local mock mode. Replies are placeholders."}
                    </p>
                    <div className="mt-8 flex w-full flex-wrap justify-center gap-2">
                      {SUGGESTIONS.filter((s) => (isLive ? s.value !== DEMO_ERROR_TRIGGER : true)).map((suggestion) => (
                        <button key={suggestion.value} type="button" onClick={() => { setDraft(suggestion.value); focusComposer(); }} className="rounded-full bg-[var(--surface-muted)] px-4 py-2 text-sm text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
                          {suggestion.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((message) => (
                    <ChatMessage
                      key={message.id}
                      message={message}
                      onRetry={message.status === "error" ? () => void handleRegenerateReply(message.id) : undefined}
                      onRegenerate={!isResponding && message.role === "assistant" && (message.status === "ready" || message.status === "stopped") && message.id === lastAssistantMessageId ? () => void handleRegenerateReply() : undefined}
                      onEdit={!isResponding && message.role === "user" && message.id === lastUserMessageId ? () => void handleEditUserMessage(message.id) : undefined}
                    />
                  ))
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-[var(--border)]/60 bg-[var(--background)]/85 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-10 sm:pt-4 lg:px-14">
              <div className="mx-auto w-full max-w-5xl">
                {error ? (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200" role="alert">
                    <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{error}</p>
                  </div>
                ) : null}

                {isLive && user ? (
                  <div className="mb-2 flex items-center justify-between gap-3 md:hidden">
                    <p className="truncate text-xs text-[var(--muted)]">{user.name || user.email}</p>
                    <button type="button" onClick={() => void handleLogout()} className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-[#dc2626] hover:bg-[#ff0000]/70 hover:text-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
                      Sign out
                    </button>
                  </div>
                ) : null}

                <form onSubmit={handleComposerSubmit}>
                  <label htmlFor="message-input" className="sr-only">Message</label>
                  <div className="relative rounded-4xl border border-[var(--border)] bg-[var(--surface)] shadow-sm transition-shadow focus-within:border-[var(--accent)]/40 focus-within:ring-2 focus-within:ring-[var(--ring)]">
                    <div className="overflow-hidden rounded-4xl">
                      <textarea id="message-input" ref={textareaRef} name="message" rows={1} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder="Ask Scooby" className="[scrollbar-gutter:stable] max-h-48 min-h-12 w-full resize-none overflow-hidden rounded-4xl bg-transparent px-5 py-3 pr-24 text-base leading-6 text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none sm:px-6 sm:pr-24" />
                    </div>
                    <div className="absolute bottom-2 right-2.5 flex items-center gap-1.5">
                      {isResponding ? (
                        <button type="button" onClick={handleStop} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" aria-label="Stop reply" title="Stop reply">
                          <StopIcon className="h-4 w-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={!canSend}
                        onPointerDown={(event) => {
                          if (event.pointerType !== "touch" || !event.isPrimary || !canSend) return;
                          touchSendAtRef.current = Date.now();
                          void handleSendOrResend();
                        }}
                        onClick={() => {
                          if (Date.now() - touchSendAtRef.current < 800) return;
                          void handleSendOrResend();
                        }}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Send message"
                        title="Send message"
                      >
                        <SendIcon className="h-4 w-4" />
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
