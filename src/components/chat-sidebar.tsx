"use client";

import { useState } from "react";
import type { Conversation } from "@/types/chat";
import { formatConversationTime } from "@/lib/demo-data";
import { toPlainText } from "@/lib/message-text";
import { ScoobyLogo } from "@/components/scooby-logo";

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

function IconPencil({ className }: { className?: string }) {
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
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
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
  onRename: (id: string, title: string) => void;
  /** When true, renders as a mobile panel (no desktop collapse behavior). */
  mobile?: boolean;
};

const ACTION_BUTTON_CLASSES =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";

export function ChatSidebar({
  conversations,
  activeId,
  isOpen,
  onToggle,
  onSelect,
  onNewChat,
  onDelete,
  onRename,
  mobile = false,
}: ChatSidebarProps) {
  const showLabels = mobile ? true : isOpen;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");

  const startRenaming = (conversation: Conversation) => {
    setEditingId(conversation.id);
    setTitleDraft(conversation.title);
  };

  const cancelRenaming = () => {
    setEditingId(null);
    setTitleDraft("");
  };

  const submitRename = () => {
    if (!editingId) return;
    const trimmed = titleDraft.trim();
    if (trimmed) {
      onRename(editingId, trimmed);
    }
    cancelRenaming();
  };

  return (
    <aside
      className={[
        "flex shrink-0 flex-col bg-[var(--surface)]",
        mobile
          ? "h-full w-full"
          : "border-r border-[var(--border)] md:h-full",
        !mobile && (isOpen ? "md:w-72" : "md:w-[4.5rem]"),
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Conversation sidebar"
    >
      <div
        className={
          showLabels
            ? "flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-3"
            : "flex flex-col items-center gap-1.5 border-b border-[var(--border)] px-1 py-3"
        }
      >
        {showLabels ? (
          <div className="min-w-0 flex-1 pl-1">
            <ScoobyLogo size={28} showWordmark className="gap-2.5 [&>span:last-child]:text-xl" />
          </div>
        ) : (
          <span className="sr-only">Chats</span>
        )}
        <button type="button" onClick={onToggle} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" aria-label={mobile ? "Close conversations" : isOpen ? "Collapse sidebar" : "Expand sidebar"} aria-expanded={mobile ? true : isOpen}>
          {mobile || isOpen ? <IconPanelClose className="h-5 w-5" /> : <IconPanelOpen className="h-5 w-5" />}
        </button>
      </div>

      <button type="button" onClick={onNewChat} className={["mx-3 mt-3 inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]", showLabels ? "justify-start px-3" : "mx-auto w-10 px-0"].join(" ")} aria-label="Start a new chat" aria-keyshortcuts="Control+K Meta+K" title="New chat (Ctrl/⌘+K)">
        <IconPlus className="h-5 w-5 shrink-0" />{showLabels ? <span>New chat</span> : null}
      </button>

      <nav
        className={[
          "min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2",
          !mobile && !isOpen ? "hidden md:block" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label="Conversation list"
      >
        {showLabels ? <h2 className="px-3 pb-2 pt-3 text-sm font-medium text-[var(--muted)]">All chats</h2> : null}
        {conversations.length === 0 ? (
          <p className={showLabels ? "px-3 py-4 text-sm text-[var(--muted)]" : "flex justify-center px-1 py-4 text-sm text-[var(--muted)]"}>
            {showLabels ? "No conversations yet." : <span aria-label="No conversations yet" title="No conversations yet">—</span>}
          </p>
        ) : (
          <ul className="space-y-1">
            {conversations.map((conversation) => {
              const isActive = conversation.id === activeId;
              const isEditing = conversation.id === editingId;
              const previewMessage = [...(conversation.messages ?? [])]
                .reverse()
                .find((message) => message.content.trim().length > 0);
              const rawPreview = previewMessage?.content.trim() ?? "No messages yet";
              const preview =
                previewMessage?.role === "assistant" ? toPlainText(rawPreview) : rawPreview;
              const initial = conversation.title.trim().charAt(0).toUpperCase() || "C";

              if (isEditing) {
                return (
                  <li key={conversation.id}>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitRename();
                      }}
                      className="rounded-xl bg-[var(--accent-soft)] p-2 ring-1 ring-[var(--accent)]/20"
                    >
                      <label htmlFor={`rename-${conversation.id}`} className="sr-only">
                        Rename conversation
                      </label>
                      <input
                        id={`rename-${conversation.id}`}
                        autoFocus
                        value={titleDraft}
                        maxLength={80}
                        onChange={(event) => setTitleDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            event.preventDefault();
                            cancelRenaming();
                          }
                        }}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5 py-2 text-sm text-[var(--foreground)] focus:border-[var(--accent)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                      />
                      <div className="mt-2 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={cancelRenaming}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={!titleDraft.trim()}
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  </li>
                );
              }

              return (
                <li key={conversation.id}>
                  <div
                    className={[
                      "group flex items-start gap-0.5 rounded-xl p-1 transition-colors",
                      isActive
                        ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/15"
                        : "hover:bg-[var(--surface-muted)]",
                    ].join(" ")}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(conversation.id)}
                      className={[
                        "min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                        showLabels ? "px-2 py-2" : "px-1 py-1",
                      ].join(" ")}
                      aria-current={isActive ? "true" : undefined}
                      aria-label={showLabels ? undefined : conversation.title}
                      title={conversation.title}
                    >
                      {showLabels ? (
                        <>
                          <div className="flex items-start justify-between gap-2">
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
                      <div className="flex shrink-0 items-center gap-0.5 pt-1 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            startRenaming(conversation);
                          }}
                          className={`${ACTION_BUTTON_CLASSES} hover:bg-[var(--surface)] hover:text-[var(--accent)]`}
                          aria-label={`Rename conversation: ${conversation.title}`}
                          title="Rename conversation"
                        >
                          <IconPencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDelete(conversation.id);
                          }}
                          className={`${ACTION_BUTTON_CLASSES} hover:bg-[var(--surface)] hover:text-red-600`}
                          aria-label={`Delete conversation: ${conversation.title}`}
                          title="Delete conversation"
                        >
                          <IconTrash className="h-4 w-4" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      {/* <div className="border-t border-[var(--border)] px-3 py-3">
        {showLabels ? (
          <p className="text-xs leading-5 text-[var(--muted)]">
            This frontend demo stores chats in local browser state only.
          </p>
        ) : (
          <p className="text-center text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
            Demo
          </p>
        )}
      </div> */}
    </aside>
  );
}
