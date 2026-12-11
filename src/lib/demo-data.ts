import type { Conversation } from "@/types/chat";

/**
 * Fixed timestamps keep server/client rendering deterministic for the demo.
 * (No live data is used.)
 *
 * Values are stored in UTC; they are displayed in Pakistan Standard Time
 * (Asia/Karachi, UTC+5).
 */
export const DEMO_CONVERSATIONS: Conversation[] = [
  {
    id: "conv-1",
    title: "Product copy draft",
    createdAt: "2026-12-11T04:30:00.000Z",
    updatedAt: "2026-12-11T05:35:00.000Z",
    messages: [
      {
        id: "msg-1",
        role: "user",
        content: "Can you help me draft a short welcome message for a chat app?",
        createdAt: "2026-12-11T05:32:00.000Z",
        status: "ready",
      },
      {
        id: "msg-2",
        role: "assistant",
        content:
          "Welcome to Scooby. This is a local mock conversation.",
        createdAt: "2026-12-11T05:33:00.000Z",
        status: "ready",
        isDemo: true,
      },
    ],
  },
  {
    id: "conv-2",
    title: "Empty conversation",
    createdAt: "2026-12-11T05:00:00.000Z",
    updatedAt: "2026-12-11T05:00:00.000Z",
    messages: [],
  },
  {
    id: "conv-3",
    title: "Design notes",
    createdAt: "2026-12-11T03:00:00.000Z",
    updatedAt: "2026-12-11T04:00:00.000Z",
    messages: [
      {
        id: "msg-3",
        role: "user",
        content: "What should the first frontend review include?",
        createdAt: "2026-12-11T03:58:00.000Z",
        status: "ready",
      },
      {
        id: "msg-4",
        role: "assistant",
        content:
          "A reviewable first pass usually includes the chat shell, conversation navigation, message transcript, composer, and clear empty/loading/error states. This example is local mock content.",
        createdAt: "2026-12-11T03:59:00.000Z",
        status: "ready",
        isDemo: true,
      },
    ],
  },
];

export function createConversation(): Conversation {
  const timestamp = new Date().toISOString();
  return {
    id: `conv-${crypto.randomUUID()}`,
    title: "New chat",
    createdAt: timestamp,
    updatedAt: timestamp,
    messages: [],
  };
}

export function createMessage(
  role: "user" | "assistant",
  content: string,
  options?: { status?: "ready" | "pending" | "error"; isDemo?: boolean },
): import("@/types/chat").ChatMessage {
  return {
    id: `msg-${crypto.randomUUID()}`,
    role,
    content,
    createdAt: new Date().toISOString(),
    status: options?.status ?? "ready",
    isDemo: options?.isDemo,
  };
}

/**
 * Pakistan Standard Time. Fixed explicitly so server and client render the
 * same string (avoids hydration mismatches) and every device shows PKT
 * regardless of its local timezone.
 */
export const DISPLAY_TIME_ZONE = "Asia/Karachi";

export function formatConversationTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: DISPLAY_TIME_ZONE,
  }).format(date);
}

export function deriveConversationTitle(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (!normalized) return "New chat";
  return normalized.length > 36 ? `${normalized.slice(0, 36).trimEnd()}…` : normalized;
}
