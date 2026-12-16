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
} from "@/lib/api";
import { API_BASE_URL, CHAT_MODE } from "@/lib/chat-config";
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
  { label: "What will be connected later?", value: "What will be connected later?" },
] as const;

function sortConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

function upsertConversation(conversations: Conversation[], conversation: Conversation): Conversation[] {
  const existing = conversations.find((item) => item.id === conversation.id);
  if (!existing) return sortConversations([conversation, ...conversations]);
  return sortConversations(
    conversations.map((item) =>
      item.id === conversation.id
        ? { ...existing, ...conversation, messages: conversation.messages ?? existing.messages }
        : item,
    ),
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
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editTargetRef = useRef<{ conversationId: string; messageId: string; index: number } | null>(null);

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

  useEffect(() => {
    return () => {
      clearPendingTimeout();
      activeRequestRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const node = transcriptRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [activeConversation?.id, activeConversation?.messages?.length, isResponding]);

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
    textarea.style.height = "0px";
    const maxHeight = 192;
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [draft]);

  const focusComposer = useCallback(() => {
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const syncConversation = useCallback(async (id: string) => {
    const conversation = await getConversation(id);
    setConversations((prev) => upsertConversation(prev, conversation));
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
        return existing ? { ...item, messages: existing.messages } : item;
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
            const created = await apiCreateConversation({ title: "New chat" });
            setConversations([created]);
            setActiveId(created.id);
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
        const replacement = createDemoConversation();
        setActiveId(replacement.id);
        return [replacement];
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
        setConversations((prev) =>
          prev.map((conversation) => {
            if (conversation.id !== conversationId) return conversation;
            return {
              ...conversation,
              messages: (conversation.messages ?? []).map((message) =>
                message.id === streamMessageId
                  ? { ...message, content: message.content + event.delta, status: "pending" }
                  : message,
              ),
            };
          }),
        );
      },
      onDone: (event: { status: "ready" | "stopped" }) => {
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
      if (isAbortError(err)) {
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
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
      }
      pendingConversationRef.current = null;
      setIsResponding(false);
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
          <p className="text-sm">Loading Scooby…</p>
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
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      <div className="z-20 shrink-0 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur md:hidden">
        <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
          <button type="button" onClick={() => setMobileNavOpen((open) => !open)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" aria-label={mobileNavOpen ? "Close conversations" : "Open conversations"} aria-expanded={mobileNavOpen} aria-controls="mobile-sidebar">
            <MenuIcon className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <div className="flex items-center justify-center gap-2">
              <ScoobyLogo size={24} />
              <p className="truncate text-sm font-semibold text-[var(--foreground)]">Scooby</p>
            </div>
            <p className="truncate text-xs text-[var(--muted)]">{activeConversation?.title ?? "Chat"}</p>
          </div>
          <button type="button" onClick={() => void handleNewChat()} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-sm font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" aria-label="Start a new chat">
            <PlusIcon className="h-4 w-4" />
            <span>New</span>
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
          <header className="hidden border-b border-[var(--border)] bg-[var(--surface)]/85 px-6 py-4 backdrop-blur md:block">
            <div className="mx-auto flex w-full max-w-4xl items-start justify-between gap-4">
              <div className="min-w-0">
                <ScoobyLogo size={28} showWordmark />
                <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-[var(--foreground)]">{activeConversation?.title ?? "Chat"}</h1>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {isLive ? `Connected${user?.name ? ` as ${user.name}` : user?.email ? ` as ${user.email}` : ""}` : "Local mock mode"}
                </p>
              </div>
              {isLive ? (
                <button type="button" onClick={() => void handleLogout()} className="inline-flex h-9 items-center rounded-xl border border-[var(--border)] px-3 text-sm text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
                  Sign out
                </button>
              ) : null}
            </div>
          </header>

          <main className="flex min-h-0 flex-1 flex-col">
            <div ref={transcriptRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-6" aria-label="Message transcript" aria-live="polite">
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 sm:gap-5">
                {isLive && isLoadingActive ? (
                  <p className="text-sm text-[var(--muted)]">Loading conversation…</p>
                ) : null}

                {showEmptyState ? (
                  <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center shadow-sm sm:rounded-3xl sm:px-6 sm:py-12">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)]">
                      <ScoobyLogo size={32} />
                    </div>
                    <p className="mt-5 text-lg font-semibold text-[var(--foreground)]">Start a new conversation</p>
                    <p className="mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">
                      {isLive
                        ? "Send a message to start chatting with Scooby."
                        : "Send a message to preview the chat layout. Replies in this phase are local mock placeholders."}
                    </p>
                    <div className="mt-6 grid w-full gap-2 text-left sm:grid-cols-2">
                      {SUGGESTIONS.filter((s) => (isLive ? s.value !== DEMO_ERROR_TRIGGER : true)).map((suggestion) => (
                        <button key={suggestion.value} type="button" onClick={() => { setDraft(suggestion.value); focusComposer(); }} className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--muted)] transition-colors hover:border-[var(--accent)]/30 hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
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

            <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)]/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-6 sm:py-4">
              <div className="mx-auto w-full max-w-4xl">
                {error ? (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200" role="alert">
                    <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{error}</p>
                  </div>
                ) : null}

                {isLive && user ? (
                  <div className="mb-3 flex items-center justify-between gap-3 md:hidden">
                    <p className="truncate text-xs text-[var(--muted)]">Signed in as {user.name || user.email}</p>
                    <button type="button" onClick={() => void handleLogout()} className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
                      Sign out
                    </button>
                  </div>
                ) : null}

                <form onSubmit={handleComposerSubmit} className="space-y-3">
                  <label htmlFor="message-input" className="sr-only">Message</label>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] shadow-sm transition-shadow focus-within:border-[var(--accent)]/50 focus-within:ring-2 focus-within:ring-[var(--ring)]">
                    <textarea id="message-input" ref={textareaRef} name="message" rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKeyDown} placeholder="Message Scooby" className="max-h-48 min-h-[52px] w-full resize-none overflow-hidden rounded-2xl bg-transparent px-4 py-3 text-base leading-6 text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none" aria-describedby="composer-help" />
                    <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] px-3 py-2.5 sm:py-3">
                      <p id="composer-help" className="mr-auto hidden text-xs leading-5 text-[var(--muted)] sm:block">
                        <span className="font-medium text-[var(--foreground)]/80">Enter</span> to send, <span className="font-medium text-[var(--foreground)]/80">Shift+Enter</span> for a new line.
                      </p>
                      {isResponding ? (
                        <button type="button" onClick={handleStop} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
                          <StopIcon className="h-4 w-4" />
                          Stop
                        </button>
                      ) : null}
                      <button type="submit" disabled={!canSend} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50">
                        <SendIcon className="h-4 w-4" />
                        Send
                      </button>
                    </div>
                  </div>
                </form>
                {isLive ? (
                  <p className="mt-2 text-[11px] text-[var(--muted)]">API: {API_BASE_URL}</p>
                ) : null}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
