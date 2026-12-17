import { API_BASE_URL } from "@/lib/chat-config";
import type { Conversation, User } from "@/types/chat";

export type ApiError = {
  code: string;
  message: string;
};

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}


function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asApiError(status: number, payload: unknown): ApiRequestError {
  if (isObject(payload) && isObject(payload.error)) {
    const code = typeof payload.error.code === "string" ? payload.error.code : "internal_error";
    const message =
      typeof payload.error.message === "string"
        ? payload.error.message
        : "The request could not be completed.";
    return new ApiRequestError(status, code, message);
  }
  return new ApiRequestError(status, "internal_error", "The request could not be completed.");
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError(
      0,
      "network_error",
      "Could not reach the Scooby server. Check the API URL, backend status, and CORS settings.",
    );
  }

  if (response.status === 204) {
    await response.text();
    return undefined as T;
  }

  const payload = await parseJson(response);
  if (!response.ok) {
    throw asApiError(response.status, payload);
  }
  return payload as T;
}

export type ConversationListResponse = {
  conversations: Conversation[];
  nextCursor: string | null;
};

export async function getCurrentUser(): Promise<User | null> {
  try {
    return await apiFetch<User>("/auth/me");
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function logout(): Promise<void> {
  await apiFetch<void>("/auth/logout", { method: "POST" });
}

export async function listConversations(input?: {
  cursor?: string;
  limit?: number;
}): Promise<ConversationListResponse> {
  const params = new URLSearchParams();
  if (input?.cursor) params.set("cursor", input.cursor);
  if (typeof input?.limit === "number") params.set("limit", String(input.limit));
  const query = params.size > 0 ? `?${params.toString()}` : "";
  return apiFetch<ConversationListResponse>(`/conversations${query}`);
}

export async function createConversation(input?: { title?: string }): Promise<Conversation> {
  return apiFetch<Conversation>("/conversations", {
    method: "POST",
    body: JSON.stringify(input ?? {}),
  });
}

export async function getConversation(id: string): Promise<Conversation> {
  return apiFetch<Conversation>(`/conversations/${encodeURIComponent(id)}`);
}

export async function renameConversation(
  id: string,
  input: { title: string },
): Promise<Conversation> {
  return apiFetch<Conversation>(`/conversations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function deleteConversation(id: string): Promise<void> {
  await apiFetch<void>(`/conversations/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function stopConversation(id: string): Promise<void> {
  await apiFetch<void>(`/conversations/${encodeURIComponent(id)}/stop`, {
    method: "POST",
  });
}

export type SseStartEvent = { conversationId: string; messageId: string };
export type SseDeltaEvent = { delta: string };
export type SseDoneEvent = {
  conversationId: string;
  messageId: string;
  status: "ready" | "stopped";
};
export type SseErrorEvent = { error: ApiError };

export type MessageStreamHandlers = {
  onStart?: (event: SseStartEvent) => void;
  onDelta?: (event: SseDeltaEvent) => void;
  onDone?: (event: SseDoneEvent) => void;
  onError?: (event: SseErrorEvent) => void;
};

function parseSseBlock(block: string): { event: string; data: string } | null {
  const lines = block.split(/\r?\n/);
  let event = "message";
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0 && event === "message") return null;
  return { event, data: dataLines.join("\n") };
}

async function consumeSseStream(
  response: Response,
  handlers: MessageStreamHandlers,
): Promise<void> {
  if (!response.body) {
    throw new ApiRequestError(502, "provider_error", "The server returned an empty response.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const handleBlock = (block: string) => {
    const parsed = parseSseBlock(block);
    if (!parsed) return;
    let payload: unknown = null;
    try {
      payload = parsed.data ? (JSON.parse(parsed.data) as unknown) : null;
    } catch {
      return;
    }
    if (!isObject(payload)) return;

    if (parsed.event === "start") {
      const conversationId =
        typeof payload.conversationId === "string" ? payload.conversationId : "";
      const messageId = typeof payload.messageId === "string" ? payload.messageId : "";
      if (conversationId && messageId) handlers.onStart?.({ conversationId, messageId });
      return;
    }

    if (parsed.event === "delta") {
      if (typeof payload.delta === "string") {
        handlers.onDelta?.({ delta: payload.delta });
      }
      return;
    }

    if (parsed.event === "done") {
      const conversationId =
        typeof payload.conversationId === "string" ? payload.conversationId : "";
      const messageId = typeof payload.messageId === "string" ? payload.messageId : "";
      const status = payload.status === "stopped" ? "stopped" : "ready";
      if (conversationId && messageId) {
        handlers.onDone?.({ conversationId, messageId, status });
      }
      return;
    }

    if (parsed.event === "error") {
      const error = isObject(payload.error) ? payload.error : null;
      handlers.onError?.({
        error: {
          code: typeof error?.code === "string" ? error.code : "provider_error",
          message:
            typeof error?.message === "string"
              ? error.message
              : "The model provider could not complete the reply.",
        },
      });
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    buffer = buffer.replace(/\r\n/g, "\n");

    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      if (block.trim()) handleBlock(block);
      boundary = buffer.indexOf("\n\n");
    }

    if (done) {
      const tail = buffer.trim();
      if (tail) handleBlock(tail);
      break;
    }
  }
}

async function postSse(
  path: string,
  body: unknown,
  handlers: MessageStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      cache: "no-store",
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiRequestError(0, "network_error", "Could not reach the Scooby server.");
  }

  if (!response.ok) {
    const payload = await parseJson(response);
    throw asApiError(response.status, payload);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/event-stream")) {
    throw new ApiRequestError(502, "provider_error", "The server returned an unexpected response.");
  }

  await consumeSseStream(response, handlers);
}

export async function sendMessageStream(
  conversationId: string,
  input: { content: string },
  handlers: MessageStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  await postSse(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    input,
    handlers,
    signal,
  );
}

export async function regenerateMessageStream(
  messageId: string,
  handlers: MessageStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  await postSse(`/messages/${encodeURIComponent(messageId)}/regenerate`, {}, handlers, signal);
}

export async function resendMessageStream(
  conversationId: string,
  messageId: string,
  input: { content: string },
  handlers: MessageStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  await postSse(
    `/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/resend`,
    input,
    handlers,
    signal,
  );
}
