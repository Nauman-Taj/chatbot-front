"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage as ChatMessageType } from "@/types/chat";
import { toPlainText } from "@/lib/message-text";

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

const ACTION_BUTTON_CLASSES =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";

export function ChatMessage({ message, onRetry, onRegenerate, onEdit }: ChatMessageProps) {
  const isUser = message.role === "user";
  const isPending = message.status === "pending";
  const isError = message.status === "error";
  const isStopped = message.status === "stopped";
  const displayContent = useMemo(
    () => (isUser ? message.content : toPlainText(message.content)),
    [isUser, message.content],
  );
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
      await navigator.clipboard.writeText(displayContent);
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
      className={["flex w-full", isUser ? "justify-end" : "justify-start"].join(" ")}
      aria-label={isUser ? "Your message" : "Assistant message"}
    >
      <div
        className={[
          "min-w-0",
          isUser ? "max-w-[min(46rem,90%)]" : "w-full max-w-[min(52rem,100%)]",
        ].join(" ")}
      >
        <div
          className={[
            "whitespace-pre-wrap break-words text-[16px] leading-7 sm:text-[17px]",
            isUser
              ? "rounded-3xl bg-[var(--user-bubble)] px-5 py-3 text-[var(--foreground)]"
              : "py-1 text-[var(--foreground)]",
            isError ? "text-red-700 dark:text-red-300" : "",
          ].join(" ")}
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2 text-[var(--muted)]">
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current" />
              </span>
              <span className="sr-only">Scooby is replying</span>
            </span>
          ) : isStopped && !displayContent ? (
            <span className="text-[var(--muted)]">Reply stopped.</span>
          ) : (
            displayContent
          )}
          {isStopped && displayContent ? (
            <span className="mt-2 block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
              Stopped
            </span>
          ) : null}
        </div>

        {!isPending || onRetry || onRegenerate || onEdit ? (
          <div className="mt-1 flex flex-wrap items-center gap-0.5">
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className={ACTION_BUTTON_CLASSES}
                aria-label="Retry reply"
                title="Retry reply"
              >
                <RotateIcon className="h-4 w-4" />
                <span className="sr-only">Retry reply</span>
              </button>
            ) : null}

            {onRegenerate ? (
              <button
                type="button"
                onClick={onRegenerate}
                className={ACTION_BUTTON_CLASSES}
                aria-label="Regenerate reply"
                title="Regenerate reply"
              >
                <RotateIcon className="h-4 w-4" />
                <span className="sr-only">Regenerate reply</span>
              </button>
            ) : null}

            {onEdit ? (
              <button
                type="button"
                onClick={onEdit}
                className={ACTION_BUTTON_CLASSES}
                aria-label="Edit and resend message"
                title="Edit and resend message"
              >
                <EditIcon className="h-4 w-4" />
                <span className="sr-only">Edit and resend message</span>
              </button>
            ) : null}

            {!isPending && displayContent ? (
              <button
                type="button"
                onClick={handleCopy}
                className={ACTION_BUTTON_CLASSES}
                aria-label={copied ? "Message copied" : "Copy message"}
                title="Copy message"
              >
                {copied ? (
                  <CheckIcon className="h-4 w-4" />
                ) : (
                  <CopyIcon className="h-4 w-4" />
                )}
                <span aria-live="polite" className="sr-only">
                  {copied ? "Message copied" : "Copy message"}
                </span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
