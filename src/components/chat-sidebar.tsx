"use client";

import type { Conversation } from "@/types/chat";
import { formatConversationTime } from "@/lib/demo-data";

function IconPlus({ className }: { className?: string }) {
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

function IconPanelClose({ className }: { className?: string }) {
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
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
      <path d="m15 10-2 2 2 2" />
    </svg>
  );
}

function IconPanelOpen({ className }: { className?: string }) {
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
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
      <path d="m14 10 2 2-2 2" />
    </svg>
  );
}

type ChatSidebarProps = {
  conversations: Conversation[];
  activeId: string;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  /** When true, renders as a mobile panel (no desktop collapse behavior). */
  mobile?: boolean;
};

function IconTrash({ className }: { className?: string }) {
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
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export function ChatSidebar({
  conversations,
  activeId,
  isOpen,
  onToggle,
  onSelect,
  onNewChat,
  onDelete,
  mobile = false,
}: ChatSidebarProps) {
  const showLabels = mobile ? true : isOpen;

  return (
    <aside
      className={[
        "flex shrink-0 flex-col bg-[var(--surface)]",
        mobile
          ? "w-full border-b border-[var(--border)]"
          : "border-r border-[var(--border)] md:min-h-screen",
        !mobile && (isOpen ? "md:w-72" : "md:w-[4.5rem]"),
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Conversation sidebar"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-3">
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          aria-label={
            mobile
              ? "Close conversations"
              : isOpen
                ? "Collapse sidebar"
                : "Expand sidebar"
          }
          aria-expanded={mobile ? true : isOpen}
        >
          {mobile || isOpen ? (
            <IconPanelClose className="h-5 w-5" />
          ) : (
            <IconPanelOpen className="h-5 w-5" />
          )}
        </button>

        {showLabels ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">
              Conversations
            </p>
            <p className="truncate text-xs text-[var(--muted)]">Local demo only</p>
          </div>
        ) : (
          <span className="sr-only">Conversations</span>
        )}

        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[var(--accent)] px-3 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
          aria-label="Start a new chat"
          title="New chat"
        >
          <IconPlus className="h-4 w-4" />
          {showLabels ? <span>New chat</span> : null}
        </button>
      </div>

      <nav
        className={[
          "overflow-y-auto px-2 py-2",
          mobile ? "max-h-[50vh]" : "flex-1",
          !mobile && !isOpen ? "hidden md:block" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label="Conversation list"
      >
        {conversations.length === 0 ? (
          <p className="px-3 py-4 text-sm text-[var(--muted)]">No conversations yet.</p>
        ) : (
          <ul className="space-y-1">
            {conversations.map((conversation) => {
              const isActive = conversation.id === activeId;
              const lastMessage = conversation.messages[conversation.messages.length - 1];
              const preview = lastMessage?.content?.trim() || "No messages yet";
              const initial = conversation.title.trim().charAt(0).toUpperCase() || "C";
              return (
                <li key={conversation.id}>
                  <div
                    className={[
                      "group relative rounded-xl transition-colors",
                      isActive
                        ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/15"
                        : "hover:bg-[var(--surface-muted)]",
                    ].join(" ")}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(conversation.id)}
                      className={[
                        "w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                        showLabels ? "px-3 py-3 pr-10" : "px-2 py-2",
                      ].join(" ")}
                      aria-current={isActive ? "true" : undefined}
                      aria-label={`Open conversation: ${conversation.title}`}
                      title={conversation.title}
                    >
                      {showLabels ? (
                        <>
                          <div className="flex items-start justify-between gap-3 pr-1">
                            <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--foreground)]">
                              {conversation.title}
                            </span>
                            <span className="shrink-0 pt-0.5 text-[11px] text-[var(--muted)]">
                              {formatConversationTime(conversation.updatedAt)}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs leading-5 text-[var(--muted)]">
                            {preview}
                          </p>
                        </>
                      ) : (
                        <span
                          className={[
                            "mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold",
                            isActive
                              ? "bg-[var(--surface)] text-[var(--accent)]"
                              : "bg-[var(--surface-muted)] text-[var(--muted)] group-hover:text-[var(--foreground)]",
                          ].join(" ")}
                          aria-hidden="true"
                        >
                          {initial}
                        </span>
                      )}
                    </button>

                    {showLabels ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDelete(conversation.id);
                        }}
                        className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] opacity-100 transition-colors hover:bg-[var(--surface)] hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                        aria-label={`Delete conversation: ${conversation.title}`}
                        title="Delete conversation"
                      >
                        <IconTrash className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <div className="border-t border-[var(--border)] px-3 py-3">
        {showLabels ? (
          <p className="text-xs leading-5 text-[var(--muted)]">
            This frontend demo stores chats in local browser state only.
          </p>
        ) : (
          <p className="text-center text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
            Demo
          </p>
        )}
      </div>
    </aside>
  );
}
