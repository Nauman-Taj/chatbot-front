"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage as ChatMessageType } from "@/types/chat";
import { formatConversationTime } from "@/lib/demo-data";

function BotIcon({ className }: { className?: string }) {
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
      <path d="M12 8V4H8" />
      <rect width="16" height="12" x="4" y="8" rx="2" />
      <path d="M2 14h2" />
      <path d="M20 14h2" />
      <path d="M15 13v2" />
      <path d="M9 13v2" />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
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
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function CopyIcon({ className }: { className?: string }) {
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
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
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
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function RotateIcon({ className }: { className?: string }) {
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
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
}

function EditIcon({ className }: { className?: string }) {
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

type ChatMessageProps = {
  message: ChatMessageType;
  /** Shown on failed assistant replies. */
  onRetry?: () => void;
  /** Shown on the latest assistant reply so it can be re-run. */
  onRegenerate?: () => void;
  /** Shown on the latest user message so it can be edited and sent again. */
  onEdit?: () => void;
};

export function ChatMessage({ message, onRetry, onRegenerate, onEdit }: ChatMessageProps) {
  const isUser = message.role === "user";
  const isPending = message.status === "pending";
  const isError = message.status === "error";
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      className={["flex gap-3 sm:gap-4", isUser ? "justify-end" : "justify-start"].join(" ")}
      aria-label={isUser ? "Your message" : "Assistant message"}
    >
      {!isUser ? (
        <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/10">
          <BotIcon className="h-4 w-4" />
        </div>
      ) : null}

      <div
        className={[
          "flex min-w-0 max-w-[min(42rem,100%)] flex-col",
          isUser ? "items-end" : "items-start",
        ].join(" ")}
      >
        <div
          className={[
            "w-full rounded-2xl px-4 py-3 sm:px-5",
            isUser
              ? "bg-[var(--accent)] text-[var(--on-accent)] shadow-sm"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-sm",
            isError
              ? "border-red-300 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              : "",
          ].join(" ")}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p
              className={[
                "text-[11px] font-semibold uppercase tracking-[0.14em]",
                isUser ? "text-[var(--on-accent)] opacity-80" : "text-[var(--muted)]",
                isError ? "text-red-700 dark:text-red-300" : "",
              ].join(" ")}
            >
              {isUser ? "You" : "Scooby"}
            </p>
            {/* {message.isDemo && !isUser ? (
              <span
                className={[
                  "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide",
                  isError
                    ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200"
                    : "bg-[var(--surface-muted)] text-[var(--muted)]",
                ].join(" ")}
              >
                Local Mock
              </span>
            ) : null} */}
            <span
              className={[
                "text-[11px]",
                isUser ? "text-[var(--on-accent)] opacity-85" : "text-[var(--muted)]",
                isError ? "text-red-700/80 dark:text-red-300/80" : "",
              ].join(" ")}
            >
              {formatConversationTime(message.createdAt)}
            </span>
          </div>

          <div className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-7">
            {isPending ? (
              <span className="inline-flex items-center gap-2 text-[var(--muted)]">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" />
                </span>
                {/* <span>Preparing a local mock reply…</span> */}
              </span>
            ) : (
              message.content
            )}
          </div>
        </div>

        {!isPending || onRetry || onRegenerate || onEdit ? (
          <div className="mt-1 flex flex-wrap items-center gap-1 px-1">
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--on-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                aria-label="Retry reply"
                title="Retry reply"
              >
                <RotateIcon className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            ) : null}

            {onRegenerate ? (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                aria-label="Regenerate reply"
                title="Regenerate reply"
              >
                <RotateIcon className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            ) : null}

            {onEdit ? (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                aria-label="Edit and resend message"
                title="Edit and resend message"
              >
                <EditIcon className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            ) : null}

            {!isPending && message.content ? (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                aria-label={copied ? "Message copied" : "Copy message"}
                title="Copy message"
              >
                {copied ? (
                  <CheckIcon className="h-3.5 w-3.5" />
                ) : (
                  <CopyIcon className="h-3.5 w-3.5" />
                )}
                <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {isUser ? (
        <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)] ring-1 ring-[var(--border)]">
          <UserIcon className="h-4 w-4" />
        </div>
      ) : null}
    </article>
  );
}
