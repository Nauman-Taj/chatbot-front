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

type ChatMessageProps = {
  message: ChatMessageType;
};

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const isPending = message.status === "pending";
  const isError = message.status === "error";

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
          "max-w-[min(42rem,100%)] rounded-2xl px-4 py-3 sm:px-5",
          isUser
            ? "bg-[var(--accent)] text-white shadow-sm"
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
              isUser ? "text-white/80" : "text-[var(--muted)]",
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
              isUser ? "text-white/70" : "text-[var(--muted)]",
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

      {isUser ? (
        <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--muted)] ring-1 ring-[var(--border)]">
          <UserIcon className="h-4 w-4" />
        </div>
      ) : null}
    </article>
  );
}
